const { createApp } = require('./app');
const { config } = require('./config/env');
const { connect, ensureIndexes, close } = require('./db/mongo');

async function start() {
  const db = await connect();
  await ensureIndexes(db);

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`API listening on http://127.0.0.1:${config.port}`);
    console.log(`Database ${config.dbName} at ${config.mongoUri}`);
    console.log(`Env file ${config.envFile.loaded ? config.envFile.path : 'not present, defaults in use'}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { start };
