// Index behaviour at volume. The real cohort is 30 records, which is too small to
// say anything about query cost, so this script inserts a synthetic collection of
// 5,000 records built from the cohort's own tracks and skills and measures the
// same query shapes against it. The synthetic rows are labelled synthetic.
const fs = require('node:fs/promises');
const path = require('node:path');

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))].toFixed(2));
}

function summarise(values) {
  return {
    requests: values.length,
    meanMs: Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)),
    p50Ms: percentile(values, 50),
    p95Ms: percentile(values, 95),
    maxMs: Number(Math.max(...values).toFixed(2)),
  };
}

async function main() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'sprints_talent_bench', storageEngine: 'wiredTiger' } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB = 'sprints_talent_bench';
  process.env.LOG_LEVEL = 'silent';

  const { connect, close, ensureIndexes } = require('../server/db/mongo');
  const { seed } = require('../server/seed/seed');
  const { createApp } = require('../server/app');

  const seedReport = await seed();
  const db = await connect();
  await ensureIndexes(db);

  const base = await db.collection('learners').find({}).toArray();
  const synthetic = [];
  const tracks = [...new Set(base.map((learner) => learner.primaryTrack))];
  const skillPool = [...new Set(base.flatMap((learner) => learner.skills))];
  const availabilityCodes = ['actively_interviewing', 'open_to_offers', 'employed', 'not_available'];
  const statuses = ['new', 'shortlisted', 'interviewing', 'placed'];

  for (let i = 0; i < 5000; i += 1) {
    const template = base[i % base.length];
    const skillCount = 3 + (i % 3);
    const skills = [];
    for (let k = 0; k < skillCount; k += 1) {
      skills.push(skillPool[(i * 7 + k * 13) % skillPool.length]);
    }
    const uniqueSkills = [...new Set(skills)];
    synthetic.push({
      learnerId: `SYN-${String(i + 1).padStart(5, '0')}`,
      fullName: `${template.fullName.split(' ')[0]} Synthetic ${i + 1}`,
      primaryTrack: tracks[i % tracks.length],
      sprintCompletionRate: 60 + ((i * 3) % 41),
      aiGraderScore: Number((60 + ((i * 11) % 400) / 10).toFixed(1)),
      skills: uniqueSkills,
      skillsNormalized: uniqueSkills.map((skill) => skill.toLowerCase()),
      availabilityStatus: 'Synthetic record',
      availabilityCode: availabilityCodes[i % availabilityCodes.length],
      status: statuses[i % statuses.length],
      statusUpdatedAt: null,
      statusHistory: [],
      verified: true,
      synthetic: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  await db.collection('learners').insertMany(synthetic, { ordered: false });
  const total = await db.collection('learners').countDocuments();

  const app = createApp({ logLevel: 'silent' });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const port = server.address().port;

  const shapes = [
    { label: 'unfiltered first page', path: '/api/learners?limit=12' },
    { label: 'two skill match', path: '/api/learners?skills=React,Node.js' },
    { label: 'four skill match', path: '/api/learners?skills=React,Node.js,MongoDB,Express' },
    { label: 'track plus minimum score', path: '/api/learners?track=Full-Stack%20Web%20Development&minScore=80' },
    { label: 'availability plus sort by score', path: '/api/learners?availability=actively_interviewing&sort=score' },
    { label: 'keyword search', path: '/api/learners?q=a&limit=12&page=3' },
    { label: 'single profile read', path: '/api/learners/SYN-00042' },
  ];

  const timingsByShape = {};
  for (const shape of shapes) {
    const samples = [];
    for (let i = 0; i < 60; i += 1) {
      const startedAt = process.hrtime.bigint();
      const response = await fetch(`http://127.0.0.1:${port}${shape.path}`);
      await response.json();
      samples.push(Number(process.hrtime.bigint() - startedAt) / 1e6);
    }
    timingsByShape[shape.label] = { path: shape.path, ...summarise(samples) };
  }

  const explain = await db
    .collection('learners')
    .find({ skillsNormalized: { $all: ['react', 'node.js'] } })
    .explain('executionStats');
  const winningStage = explain.queryPlanner.winningPlan.stage || explain.queryPlanner.winningPlan.queryPlan?.stage;
  const executionStats = explain.executionStats;

  const report = {
    ranAt: new Date().toISOString(),
    realCohortRecords: seedReport.accepted,
    syntheticRecords: synthetic.length,
    totalRecords: total,
    note: 'Synthetic records are generated from the cohort tracks and skills to exercise indexes at volume. They are not real learners.',
    shapes: timingsByShape,
    explain: {
      query: 'skillsNormalized contains all of react and node.js',
      winningStage,
      docsExamined: executionStats.totalDocsExamined,
      keysExamined: executionStats.totalKeysExamined,
      returned: executionStats.nReturned,
      executionTimeMs: executionStats.executionTimeMillis,
    },
  };

  await fs.writeFile(path.join(__dirname, '..', 'data', 'benchmark-results.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  console.log(`Collection size during the run: ${total} records (${seedReport.accepted} real, ${synthetic.length} synthetic)`);
  for (const [label, stats] of Object.entries(timingsByShape)) {
    console.log(`  ${label}: p50 ${stats.p50Ms}ms, p95 ${stats.p95Ms}ms, max ${stats.maxMs}ms`);
  }
  console.log(`  explain: stage ${winningStage}, docs examined ${executionStats.totalDocsExamined}, keys examined ${executionStats.totalKeysExamined}, returned ${executionStats.nReturned}`);

  await new Promise((resolve) => server.close(resolve));
  await close();
  await mongo.stop();
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
