// Starts a real MongoDB server on a fixed local port for development, using the
// mongodb-memory-server binary download. The process stays in the foreground so
// the seed script and the API can connect to it like any other MongoDB instance.
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const port = Number(process.env.MONGO_PORT || 27017);
  const server = await MongoMemoryServer.create({
    instance: { port, dbName: 'sprints_talent', storageEngine: 'wiredTiger' },
  });

  console.log(`MongoDB version ${server.instanceInfo.version || 'unknown'}`);
  console.log(`MongoDB listening at ${server.getUri('sprints_talent')}`);
  console.log(`Database directory ${server.instanceInfo.dbPath}`);

  const shutdown = async () => {
    await server.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start local MongoDB:', err.message);
  process.exit(1);
});
