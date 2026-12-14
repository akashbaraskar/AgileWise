const app = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

let serverInstance;

async function startServer() {
  validateEnv();
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB');

  serverInstance = app.listen(env.port, () => {
    console.log(`AgileWise API server listening on port ${env.port} (${env.nodeEnv})`);
  });
}

async function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  if (serverInstance) {
    await new Promise((resolve) => serverInstance.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((err) => {
  console.error('Failed to start AgileWise server:', err.message);
  process.exit(1);
});
