// Sprint 2 and 3: the ingestion job. It reads the legacy CSV with fs/promises,
// parses it tolerantly, builds the learner and project documents, and loads them
// into MongoDB with an idempotent bulk upsert.
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const { config } = require('../config/env');
const { connect, ensureIndexes, close } = require('../db/mongo');
const { parseCsv, parseLearnerRow } = require('../lib/legacyParser');

const PROJECT_TEMPLATES = {
  'Full-Stack Web Development': [
    { title: 'Multi tenant booking platform', stack: ['Node.js', 'Express', 'MongoDB', 'React'], summary: 'REST API and React front end for a booking platform with role based access and a seeded test suite.' },
    { title: 'Real time collaboration board', stack: ['Socket.io', 'React', 'Redis', 'Node.js'], summary: 'Shared task board with live cursors, optimistic updates and reconnect handling.' },
  ],
  'Data Science & AI': [
    { title: 'Churn prediction pipeline', stack: ['Python', 'Pandas', 'Scikit-learn', 'SQL'], summary: 'Feature pipeline and model comparison on a retail churn dataset, with a written evaluation.' },
    { title: 'Arabic text classification service', stack: ['Python', 'PyTorch', 'FastAPI'], summary: 'Fine tuned classifier exposed as an API with a small evaluation dashboard.' },
  ],
  'Frontend Development': [
    { title: 'Design system component library', stack: ['React', 'TypeScript', 'Storybook'], summary: 'Accessible component library with tokens, tests and published documentation.' },
    { title: 'Analytics dashboard', stack: ['React', 'JavaScript', 'CSS3', 'Charting'], summary: 'Responsive dashboard over a mocked reporting API with filter state in the URL.' },
  ],
  'Mobile Development': [
    { title: 'Field service mobile app', stack: ['Flutter', 'Dart', 'REST APIs'], summary: 'Offline first mobile client with a sync queue and conflict handling.' },
    { title: 'Fitness tracking app', stack: ['React Native', 'Redux', 'Firebase'], summary: 'Cross platform tracker with push reminders and cloud sync.' },
  ],
  'Backend Development': [
    { title: 'Payments service', stack: ['Node.js', 'Express', 'PostgreSQL', 'Redis'], summary: 'Idempotent payments API with retries, audit logging and integration tests.' },
    { title: 'Inventory management API', stack: ['Java', 'Spring Boot', 'MySQL'], summary: 'Stock movements API with transactional consistency and reporting endpoints.' },
  ],
  'DevOps Engineering': [
    { title: 'Infrastructure as code pipeline', stack: ['Terraform', 'AWS', 'CI/CD'], summary: 'Reproducible environment definitions with a build and deploy pipeline.' },
    { title: 'Container platform rollout', stack: ['Docker', 'Kubernetes', 'Linux'], summary: 'Containerised service deployment with health probes and rolling updates.' },
  ],
  Unassigned: [
    { title: 'Skills portfolio', stack: ['JavaScript'], summary: 'Portfolio site built from the learner record while track data is completed.' },
  ],
};

function pickProjectTemplate(track, learnerId) {
  const templates = PROJECT_TEMPLATES[track] || PROJECT_TEMPLATES.Unassigned;
  const numeric = Number(String(learnerId).replace(/\D/g, '')) || 0;
  return templates[numeric % templates.length];
}

function buildProject(learner) {
  const template = pickProjectTemplate(learner.primaryTrack, learner.learnerId);
  return {
    projectId: `PRJ-${learner.learnerId.replace('LRN-', '')}`,
    learnerId: learner.learnerId,
    title: template.title,
    track: learner.primaryTrack,
    stack: template.stack,
    summary: template.summary,
    source: 'derived-template',
    createdAt: new Date(),
  };
}

const DEMO_EMPLOYER = {
  employerId: 'EMP-001',
  companyName: 'Cairo Digital Group',
  contactName: 'Dalia Mostafa',
  contactEmail: 'dalia.mostafa@cairodigital.example',
  industry: 'Software and digital services',
  hiringTracks: ['Full-Stack Web Development', 'Backend Development', 'Frontend Development'],
  settings: {
    minGraderScore: 80,
    preferredTracks: ['Full-Stack Web Development', 'Backend Development'],
    defaultAvailability: 'actively_interviewing',
    notifications: { email: true, weeklyDigest: false },
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

async function seed(options = {}) {
  const csvPath = options.csvPath || config.legacyCsv;
  const startedAt = process.hrtime.bigint();

  const text = await fs.readFile(csvPath, 'utf8');
  const { header, rows } = parseCsv(text);

  const issues = [];
  const records = [];
  const seenIds = new Set();

  for (const row of rows) {
    const parsed = parseLearnerRow(row, header);
    if (!parsed.record) {
      issues.push({ row: row.rowNumber, message: parsed.issues.join('; ') });
      continue;
    }
    if (seenIds.has(parsed.record.learnerId)) {
      issues.push({ row: row.rowNumber, message: `duplicate learner_id ${parsed.record.learnerId}, row skipped` });
      continue;
    }
    seenIds.add(parsed.record.learnerId);
    for (const issue of parsed.issues) {
      issues.push({ row: row.rowNumber, learnerId: parsed.record.learnerId, message: issue });
    }
    records.push(parsed.record);
  }

  const now = new Date();
  const learners = records.map((record) => ({
    ...record,
    status: 'new',
    statusUpdatedAt: null,
    statusHistory: [],
    verified: true,
    sourceFile: path.basename(csvPath),
    createdAt: now,
    updatedAt: now,
  }));

  const projects = learners.map(buildProject);

  const db = await connect();
  await ensureIndexes(db);

  const learnerCollection = db.collection('learners');
  const operations = learners.map((learner) => ({
    updateOne: {
      filter: { learnerId: learner.learnerId },
      update: { $set: learner },
      upsert: true,
    },
  }));

  const learnerResult =
    operations.length > 0 ? await learnerCollection.bulkWrite(operations, { ordered: false }) : { upsertedCount: 0, modifiedCount: 0, matchedCount: 0 };

  const projectCollection = db.collection('projects');
  const projectOperations = projects.map((project) => ({
    updateOne: {
      filter: { projectId: project.projectId },
      update: { $set: project },
      upsert: true,
    },
  }));
  const projectResult =
    projectOperations.length > 0
      ? await projectCollection.bulkWrite(projectOperations, { ordered: false })
      : { upsertedCount: 0, modifiedCount: 0, matchedCount: 0 };

  await db.collection('employers').updateOne(
    { employerId: DEMO_EMPLOYER.employerId },
    { $setOnInsert: DEMO_EMPLOYER },
    { upsert: true }
  );

  const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
  const storedCount = await learnerCollection.countDocuments();

  const report = {
    ranAt: new Date().toISOString(),
    csvPath: path.relative(path.resolve(__dirname, '..', '..'), csvPath),
    csvBytes: Buffer.byteLength(text, 'utf8'),
    rowsInFile: rows.length,
    accepted: learners.length,
    rejected: rows.length - learners.length,
    issues,
    learnersUpserted: learnerResult.upsertedCount || 0,
    learnersUpdated: learnerResult.modifiedCount || 0,
    projectsUpserted: projectResult.upsertedCount || 0,
    projectsUpdated: projectResult.modifiedCount || 0,
    documentsInCollection: storedCount,
    durationMs: Number(elapsedMs.toFixed(1)),
    derivedProjects: projects.length,
  };

  const reportPath = path.join(config.dataDir, 'seed-report.json');
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  return report;
}

if (require.main === module) {
  seed()
    .then((report) => {
      console.log(`Rows in file: ${report.rowsInFile}`);
      console.log(`Accepted: ${report.accepted}, rejected: ${report.rejected}`);
      console.log(`Learners upserted: ${report.learnersUpserted}, updated: ${report.learnersUpdated}`);
      console.log(`Projects upserted: ${report.projectsUpserted}`);
      console.log(`Documents in learners collection: ${report.documentsInCollection}`);
      console.log(`Duration: ${report.durationMs}ms`);
      if (report.issues.length > 0) {
        console.log(`Ingestion notes: ${report.issues.length}`);
        for (const issue of report.issues.slice(0, 10)) {
          console.log(`  row ${issue.row}: ${issue.message}`);
        }
      }
      console.log(`Report written to data/seed-report.json`);
      return close();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err.message);
      await close();
      process.exit(1);
    });
}

module.exports = { seed, PROJECT_TEMPLATES };
