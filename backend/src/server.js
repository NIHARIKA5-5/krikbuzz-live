import http from 'node:http';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase, ensureAllIndexes } from './db/connect.js';
import { seedAll } from './db/seed.js';
import { createApp } from './app.js';
import { attachRealtimeServers, closeRealtimeServers } from './realtime/socket.js';
import { startSimulator, stopAllSimulators } from './services/simulator.js';

async function bootstrap() {
  await connectDatabase();
  await ensureAllIndexes();
  await seedAll();

  const app = createApp();
  const server = http.createServer(app);

  attachRealtimeServers(server);

  await new Promise((resolve) => {
    server.listen(env.port, () => resolve());
  });

  console.log(`[Server] Krikbuzz Live backend listening on http://localhost:${env.port}`);
  console.log(`[Server] WebSocket stream ready at ws://localhost:${env.port}/ws?matchId=demo&since=0`);

  if (env.simulatorAutoStart) {
    startSimulator('demo', env.simulatorIntervalMs);
  }

  const shutdown = async (signal) => {
    console.log(`\n[Server] Received ${signal}, shutting down gracefully...`);
    await stopAllSimulators();
    await closeRealtimeServers();
    await new Promise((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
