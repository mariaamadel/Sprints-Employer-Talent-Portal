// Proves the ingestion path survives a messy export. It runs the real parser over
// a fixture with the failure modes a legacy CSV actually has, and writes what
// happened to each row.
const fs = require('node:fs/promises');
const path = require('node:path');
const { parseCsv, parseLearnerRow } = require('../server/lib/legacyParser');

async function main() {
  const fixturePath = path.join(__dirname, '..', 'data', 'legacy_learners_malformed_fixture.csv');
  const text = await fs.readFile(fixturePath, 'utf8');
  const { header, rows } = parseCsv(text);

  const accepted = [];
  const rejected = [];
  const notes = [];
  const seen = new Set();

  for (const row of rows) {
    const parsed = parseLearnerRow(row, header);
    if (!parsed.record) {
      rejected.push({ row: row.rowNumber, reason: parsed.issues.join('; ') });
      continue;
    }
    if (seen.has(parsed.record.learnerId)) {
      rejected.push({ row: row.rowNumber, reason: `duplicate learner_id ${parsed.record.learnerId}, row skipped` });
      continue;
    }
    seen.add(parsed.record.learnerId);
    accepted.push({
      learnerId: parsed.record.learnerId,
      fullName: parsed.record.fullName,
      track: parsed.record.primaryTrack,
      completion: parsed.record.sprintCompletionRate,
      score: parsed.record.aiGraderScore,
      skills: parsed.record.skills,
      availability: parsed.record.availabilityCode,
      issues: parsed.issues,
    });
    for (const issue of parsed.issues) notes.push({ row: row.rowNumber, learnerId: parsed.record.learnerId, issue });
  }

  const output = {
    ranAt: new Date().toISOString(),
    fixture: 'data/legacy_learners_malformed_fixture.csv',
    rowsInFile: rows.length,
    accepted: accepted.length,
    rejected: rejected.length,
    notesRecorded: notes.length,
    acceptedRows: accepted,
    rejectedRows: rejected,
    notes,
    crashed: false,
  };

  await fs.writeFile(path.join(__dirname, '..', 'data', 'ingestion-test-results.json'), `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  console.log(`Rows in fixture: ${rows.length}`);
  console.log(`Accepted: ${accepted.length}, rejected: ${rejected.length}, notes: ${notes.length}`);
  for (const row of accepted) {
    console.log(`  ${row.learnerId} ${row.fullName}: track=${row.track} completion=${row.completion} score=${row.score} skills=${row.skills.length} availability=${row.availability}${row.issues.length ? ` notes=${row.issues.length}` : ''}`);
  }
  for (const row of rejected) {
    console.log(`  rejected row ${row.row}: ${row.reason}`);
  }
}

main().catch((err) => {
  console.error('Ingestion test crashed:', err.message);
  process.exit(1);
});
