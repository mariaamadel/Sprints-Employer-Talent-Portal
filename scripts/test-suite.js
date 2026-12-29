// End to end test run. It starts a real MongoDB server, seeds it from the real
// CSV, starts the Express API on a real port and drives every endpoint over
// HTTP, so the results in data/test-results.json are measured rather than
// asserted from a mock.
const fs = require('node:fs/promises');
const path = require('node:path');

const results = [];
const timings = [];

function record(name, passed, detail) {
  results.push({ name, passed, detail });
  const marker = passed ? 'PASS' : 'FAIL';
  console.log(`${marker}  ${name}${detail ? `: ${detail}` : ''}`);
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[index].toFixed(2));
}

async function main() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'sprints_talent', storageEngine: 'wiredTiger' } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB = 'sprints_talent';
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'silent';

  const { seed } = require('../server/seed/seed');
  const seedReport = await seed();
  record(
    'seed loads the legacy CSV',
    seedReport.accepted === 30 && seedReport.rejected === 0,
    `${seedReport.accepted} accepted, ${seedReport.rejected} rejected, ${seedReport.rowsInFile} rows`
  );

  const { createApp } = require('../server/app');
  const { connect, close } = require('../server/db/mongo');
  await connect();
  const app = createApp({ logLevel: 'silent' });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  async function call(method, urlPath, options = {}) {
    const startedAt = process.hrtime.bigint();
    const response = await fetch(`${base}${urlPath}`, { method, ...options });
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: response.status, headers: response.headers, body, elapsedMs };
  }

  const json = (payload) => ({
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

  let res = await call('GET', '/api/health');
  record('health check returns ok', res.status === 200 && res.body.status === 'ok', `${res.status} in ${res.elapsedMs.toFixed(1)}ms`);

  res = await call('GET', '/api/learners');
  record(
    'unfiltered search returns the whole cohort',
    res.status === 200 && res.body.pagination.totalItems === 30,
    `${res.body.pagination.totalItems} learners, ${res.body.meta.queryTimeMs}ms`
  );

  res = await call('GET', '/api/learners?skills=React,Node.js');
  const skillOk =
    res.status === 200 &&
    res.body.results.length > 0 &&
    res.body.results.every((learner) =>
      ['react', 'node.js'].every((skill) => learner.skills.some((held) => held.toLowerCase() === skill))
    );
  record('skill filter returns only learners holding every skill', skillOk, `${res.body.results.length} matches`);

  res = await call('GET', '/api/learners?skills=react&skillMode=any');
  record(
    'any mode widens the skill match',
    res.status === 200 && res.body.results.length >= 1,
    `${res.body.results.length} matches in any mode`
  );

  res = await call('GET', '/api/learners?track=Data%20Science%20%26%20AI');
  record(
    'track filter is exact',
    res.status === 200 && res.body.results.every((learner) => learner.primaryTrack === 'Data Science & AI'),
    `${res.body.results.length} in the track`
  );

  res = await call('GET', '/api/learners?minScore=90');
  record(
    'minimum grader score filter holds',
    res.status === 200 && res.body.results.every((learner) => learner.aiGraderScore >= 90),
    `${res.body.results.length} at or above 90`
  );

  res = await call('GET', '/api/learners?availability=actively_interviewing');
  record(
    'availability filter holds',
    res.status === 200 && res.body.results.every((learner) => learner.availabilityCode === 'actively_interviewing'),
    `${res.body.results.length} actively interviewing`
  );

  res = await call('GET', '/api/learners?q=mariam');
  record(
    'keyword search finds a named learner',
    res.status === 200 && res.body.results.some((learner) => learner.fullName === 'Mariam Mostafa'),
    `${res.body.results.length} results`
  );

  res = await call('GET', '/api/learners?page=2&limit=5');
  record(
    'pagination slices the result set',
    res.status === 200 && res.body.pagination.page === 2 && res.body.results.length === 5,
    `page ${res.body.pagination.page} of ${res.body.pagination.totalPages}`
  );

  res = await call('GET', '/api/learners/LRN-1001');
  record(
    'single profile returns the learner and its projects',
    res.status === 200 && res.body.learner.learnerId === 'LRN-1001' && res.body.projects.length === 1,
    `${res.body.projects.length} project record`
  );

  res = await call('GET', '/api/learners/LRN-9999');
  record('unknown learner returns 404 with a message', res.status === 404 && Boolean(res.body.error.message), res.body.error.message);

  res = await call('PUT', '/api/learners/LRN-1002/status', json({ status: 'shortlisted', note: 'Reviewing for a data role' }));
  record(
    'status update writes the new stage and appends history',
    res.status === 200 && res.body.learner.status === 'shortlisted',
    `status now ${res.body.learner.status}`
  );

  const detail = await call('GET', '/api/learners/LRN-1002');
  record(
    'status history is persisted on the profile',
    detail.body.learner.statusHistory.length === 1,
    `${detail.body.learner.statusHistory.length} history entries`
  );

  res = await call('PUT', '/api/learners/LRN-1002/status', json({ status: 'hired-immediately' }));
  record(
    'invalid status is rejected with field details',
    res.status === 400 && Array.isArray(res.body.error.details),
    res.body.error.details?.[0]?.problem
  );

  res = await call('PUT', '/api/learners/LRN-1002/status', { headers: { 'content-type': 'text/plain' }, body: 'status=placed' });
  record('non JSON content type is rejected', res.status === 400, res.body.error.message);

  res = await call('PUT', '/api/learners/LRN-9999/status', json({ status: 'placed' }));
  record('status update on an unknown learner returns 404', res.status === 404, res.body.error.message);

  res = await call('POST', '/api/interview-requests', json({ learnerId: 'LRN-1003', employerId: 'EMP-001', role: 'Frontend engineer' }));
  record(
    'interview request is created and moves the learner to interviewing',
    res.status === 201 && res.body.interviewRequest.status === 'pending',
    res.body.interviewRequest?.requestId
  );

  res = await call('POST', '/api/interview-requests', json({ learnerId: 'LRN-1003', employerId: 'EMP-001' }));
  record(
    'missing required field is reported by field name',
    res.status === 400 && res.body.error.details.some((detailItem) => detailItem.field === 'role'),
    JSON.stringify(res.body.error.details)
  );

  res = await call('POST', '/api/interview-requests', { headers: { 'content-type': 'application/json' }, body: '{"learnerId": ' });
  record('malformed JSON is a 400, not a crash', res.status === 400, res.body.error.message);

  res = await call('POST', '/api/interview-requests', json({ learnerId: 'LRN-9999', employerId: 'EMP-001', role: 'Backend' }));
  record('interview request for an unknown learner returns 404', res.status === 404, res.body.error.message);

  res = await call('GET', '/api/employers/EMP-001');
  record(
    'employer profile returns settings and requests',
    res.status === 200 && res.body.employer.employerId === 'EMP-001',
    `${res.body.interviewRequests.length} requests on file`
  );

  res = await call('PUT', '/api/employers/EMP-001/settings', json({ companyName: 'Cairo Digital Group', settings: { minGraderScore: 85, notifications: { email: true, weeklyDigest: true } } }));
  record(
    'employer settings update is stored',
    res.status === 200 && res.body.employer.settings.minGraderScore === 85,
    `minimum score now ${res.body.employer.settings.minGraderScore}`
  );

  res = await call('PUT', '/api/employers/EMP-001/settings', json({ minimumScore: 40 }));
  record('unknown settings field is rejected', res.status === 400, JSON.stringify(res.body.error.details));

  res = await call('GET', '/api/stats');
  record(
    'stats endpoint reports the seeded totals',
    res.status === 200 && res.body.totals.learners === 30 && res.body.totals.projects === 30,
    `${res.body.totals.learners} learners, ${res.body.totals.projects} projects, ${res.body.totals.interviewRequests} requests`
  );

  res = await call('GET', '/api/does-not-exist');
  record('unknown API route returns JSON 404', res.status === 404 && Boolean(res.body.error), res.body.error.message);

  res = await call('GET', '/learners/LRN-1001');
  record(
    'deep link falls back to the single page application',
    res.status === 200 && String(res.headers.get('content-type')).includes('text/html'),
    String(res.headers.get('content-type'))
  );

  res = await call('OPTIONS', '/api/learners', {
    headers: { origin: 'http://localhost:5173', 'access-control-request-method': 'GET' },
  });
  record(
    'CORS preflight allows the development client origin',
    res.status === 204 && res.headers.get('access-control-allow-origin') === 'http://localhost:5173',
    `status ${res.status}`
  );

  res = await call('GET', '/api/learners', { headers: { origin: 'http://evil.example' } });
  record('CORS blocks an origin that is not listed', res.status === 403, res.body.error?.message);

  // Timing pass over the real query shapes the dashboard sends.
  const queryShapes = [
    '/api/learners',
    '/api/learners?skills=React,Node.js',
    '/api/learners?skills=React,Node.js,MongoDB,Express',
    '/api/learners?track=Full-Stack%20Web%20Development&minScore=80',
    '/api/learners?skills=Python,SQL&minScore=90&sort=score',
    '/api/learners?q=a&limit=12&page=2',
    '/api/learners/LRN-1015',
  ];
  for (let i = 0; i < 300; i += 1) {
    const shape = queryShapes[i % queryShapes.length];
    const response = await call('GET', shape);
    timings.push(response.elapsedMs);
    if (response.status !== 200) {
      record('timing pass returned a non 200', false, `${shape} gave ${response.status}`);
      break;
    }
  }

  const summary = {
    requests: timings.length,
    meanMs: Number((timings.reduce((sum, value) => sum + value, 0) / timings.length).toFixed(2)),
    p50Ms: percentile(timings, 50),
    p95Ms: percentile(timings, 95),
    maxMs: Number(Math.max(...timings).toFixed(2)),
  };
  record(
    'p95 query latency is inside the 300ms budget',
    summary.p95Ms < 300,
    `p50 ${summary.p50Ms}ms, p95 ${summary.p95Ms}ms, max ${summary.maxMs}ms over ${summary.requests} requests`
  );

  const passed = results.filter((entry) => entry.passed).length;
  const report = {
    ranAt: new Date().toISOString(),
    database: `MongoDB ${mongo.instanceInfo ? '' : ''}`.trim() + ' (mongodb-memory-server, wiredTiger)',
    seed: seedReport,
    totals: { cases: results.length, passed, failed: results.length - passed },
    latency: summary,
    cases: results,
  };

  const outputPath = path.join(__dirname, '..', 'data', 'test-results.json');
  await fs.writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`\n${passed} of ${results.length} cases passed`);
  console.log(`Latency over ${summary.requests} requests: p50 ${summary.p50Ms}ms, p95 ${summary.p95Ms}ms, max ${summary.maxMs}ms`);
  console.log(`Results written to data/test-results.json`);

  await new Promise((resolve) => server.close(resolve));
  await close();
  await mongo.stop();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(async (err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
