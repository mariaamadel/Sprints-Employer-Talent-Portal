// Drives the built application in real Chrome, captures the three employer views
// and counts the API requests each view makes, which is how the re-render check
// is evidenced rather than assumed.
const fs = require('node:fs/promises');
const path = require('node:path');

async function main() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const puppeteer = require('puppeteer-core');

  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'sprints_talent_ui', storageEngine: 'wiredTiger' } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB = 'sprints_talent_ui';
  process.env.LOG_LEVEL = 'silent';
  process.env.NODE_ENV = 'production';

  const { seed } = require('../server/seed/seed');
  const seedReport = await seed();

  const { createApp } = require('../server/app');
  const { connect, close } = require('../server/db/mongo');
  await connect();

  const requestLog = [];
  const app = createApp({ logLevel: 'silent' });
  app.use((req, res, next) => next());
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const screenshotDir = path.join(__dirname, '..', 'docs', 'screenshots');
  await fs.mkdir(screenshotDir, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('/api/')) requestLog.push({ url, at: Date.now() });
  });

  const steps = [];

  await page.goto(baseUrl, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.card');
  const dashboardRequests = requestLog.length;
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const dashboardRequestsAfterIdle = requestLog.length;
  await page.screenshot({ path: path.join(screenshotDir, '01-dashboard.png'), fullPage: true });
  steps.push({
    step: 'dashboard initial load',
    apiRequests: dashboardRequests,
    apiRequestsAfterThreeSecondsIdle: dashboardRequestsAfterIdle,
    cards: await page.$$eval('.card', (nodes) => nodes.length),
  });

  await page.type('#skills', 'React, Node.js');
  await page.select('#sort', 'score');
  await Promise.all([
    page.waitForResponse((response) => response.url().includes('/api/learners') && response.status() === 200),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForSelector('.card');
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const filteredRequests = requestLog.length - dashboardRequestsAfterIdle;
  await page.screenshot({ path: path.join(screenshotDir, '02-filtered-search.png'), fullPage: true });
  steps.push({
    step: 'filtered search for React and Node.js',
    apiRequestsForTheSearch: filteredRequests,
    cards: await page.$$eval('.card', (nodes) => nodes.length),
    firstCard: await page.$eval('.card__name', (node) => node.textContent.trim()),
  });

  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('.card__link')]);
  await page.waitForSelector('.profile-head');
  const detailRequests = requestLog.length;
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const detailRequestsAfterIdle = requestLog.length;
  await page.screenshot({ path: path.join(screenshotDir, '03-learner-profile.png'), fullPage: true });
  steps.push({
    step: 'learner profile view',
    url: page.url(),
    apiRequests: detailRequestsAfterIdle - filteredRequests - dashboardRequestsAfterIdle,
    stableWhileIdle: detailRequests === detailRequestsAfterIdle,
  });

  await page.select('#status', 'shortlisted');
  await page.type('#note', 'Shortlisted after the dashboard review');
  await Promise.all([
    page.waitForResponse((response) => response.url().includes('/status') && response.status() === 200),
    page.click('form button[type="submit"]'),
  ]);
  await page.waitForSelector('.form-message');
  const statusMessage = await page.$eval('.form-message', (node) => node.textContent.trim());
  await page.screenshot({ path: path.join(screenshotDir, '04-status-update.png'), fullPage: true });
  steps.push({ step: 'status update', message: statusMessage });

  await page.goto(`${baseUrl}/settings`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.settings-form');
  await page.$eval('#minScore', (input) => {
    input.value = '';
  });
  await page.type('#minScore', '85');
  await Promise.all([
    page.waitForResponse((response) => response.url().includes('/settings') && response.status() === 200),
    page.click('.settings-form button[type="submit"]'),
  ]);
  await page.waitForSelector('.form-message');
  const settingsMessage = await page.$eval('.form-message', (node) => node.textContent.trim());
  await page.screenshot({ path: path.join(screenshotDir, '05-employer-settings.png'), fullPage: true });
  steps.push({ step: 'employer settings save', message: settingsMessage });

  const report = {
    ranAt: new Date().toISOString(),
    browser: await browser.version(),
    seed: { accepted: seedReport.accepted, rowsInFile: seedReport.rowsInFile },
    steps,
    consoleErrors,
    totalApiRequests: requestLog.length,
    noRepeatedPolling: dashboardRequestsAfterIdle === dashboardRequests,
  };

  await fs.writeFile(path.join(__dirname, '..', 'data', 'ui-check.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  console.log(`Browser ${report.browser}`);
  for (const step of steps) console.log(`  ${step.step}: ${JSON.stringify(step)}`);
  console.log(`Console errors: ${consoleErrors.length}`);
  console.log(`No polling while idle: ${report.noRepeatedPolling}`);

  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  await close();
  await mongo.stop();
}

main().catch((err) => {
  console.error('UI capture failed:', err);
  process.exit(1);
});
