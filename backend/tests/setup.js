import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getBundledMongodOptions } from '../src/db/connect.js';
import { createApp } from '../src/app.js';
import { attachRealtimeServers, closeRealtimeServers } from '../src/realtime/socket.js';
import { ensureDemoMatch, ensureAdminUser } from '../src/db/seed.js';
import { Match } from '../src/models/Match.js';
import { Ball } from '../src/models/Ball.js';
import { Prediction } from '../src/models/Prediction.js';
import { ChatMessage } from '../src/models/ChatMessage.js';
import { User } from '../src/models/User.js';
import { resetChatRateLimits } from '../src/services/chatRateLimit.js';

export async function createTestContext() {
  const mongod = await MongoMemoryServer.create({
    ...getBundledMongodOptions(),
  });
  await mongoose.connect(mongod.getUri());

  const app = createApp();
  const server = http.createServer(app);
  attachRealtimeServers(server);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const wsBaseUrl = `ws://127.0.0.1:${address.port}`;

  await ensureDemoMatch();
  await ensureAdminUser();

  async function resetData() {
    resetChatRateLimits();
    await Promise.all([
      Ball.deleteMany({}),
      Prediction.deleteMany({}),
      ChatMessage.deleteMany({}),
      Match.deleteMany({}),
      User.deleteMany({}),
    ]);
    await ensureDemoMatch();
    await ensureAdminUser();
  }

  async function close() {
    await closeRealtimeServers();
    await new Promise((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  }

  return { app, server, baseUrl, wsBaseUrl, resetData, close };
}
