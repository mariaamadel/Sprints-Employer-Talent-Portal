// Sprint 1 (web foundations): configuration is read from a file at startup using
// the core fs and path modules rather than a third party dotenv package.
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..', '..');

function loadEnvFile(fileName) {
  const envPath = path.join(projectRoot, fileName);
  if (!fs.existsSync(envPath)) {
    return { loaded: false, path: envPath, keys: [] };
  }
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const keys = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) process.env[key] = value;
    if (key) keys.push(key);
  }
  return { loaded: true, path: envPath, keys };
}

const envFile = loadEnvFile(process.env.ENV_FILE || '.env');

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sprints_talent',
  dbName: process.env.MONGODB_DB || 'sprints_talent',
  corsOrigins: (process.env.CORS_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4000,http://127.0.0.1:4000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  clientDist: path.join(projectRoot, 'client', 'dist'),
  dataDir: path.join(projectRoot, 'data'),
  legacyCsv: process.env.LEGACY_CSV || path.join(projectRoot, 'data', 'legacy_learners_data.csv'),
  envFile,
  queryBudgetMs: Number(process.env.QUERY_BUDGET_MS || 300),
};

module.exports = { config, projectRoot, loadEnvFile };
