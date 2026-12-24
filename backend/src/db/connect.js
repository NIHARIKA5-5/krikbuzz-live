import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

let memoryServer = null;

export function getBundledMongodOptions() {
  const binDir = path.resolve(
    process.cwd(),
    'node_modules',
    'mongodb-memory-server',
    'mongodb-binaries'
  );
  if (fs.existsSync(binDir)) {
    const exe = fs
      .readdirSync(binDir)
      .find((f) => f.startsWith('mongod-') && (f.endsWith('.exe') || !f.includes('.zip')));
    if (exe) {
      return { binary: { systemBinary: path.join(binDir, exe) } };
    }
  }
  return {};
}

export async function connectDatabase(overrideUri = null) {
  let uri = overrideUri || env.mongodbUri;

  if (!uri && !env.isProduction) {
    // Development convenience fallback when MONGODB_URI is not set locally
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      ...getBundledMongodOptions(),
      instance: { dbName: 'krikbuzz-live' },
    });
    uri = memoryServer.getUri();
    console.log('[DB] No MONGODB_URI set — started local in-memory MongoDB');
  }

  if (!uri) {
    throw new Error('MONGODB_URI is required when running in production');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  const conn = mongoose.connection;
  console.log(`[DB] Connected to MongoDB database: ${conn.name}`);
  return conn;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

export async function ensureAllIndexes() {
  const [
    { User },
    { Match },
    { Ball },
    { Prediction },
    { ChatMessage },
    { SimulatorLease },
  ] = await Promise.all([
    import('../models/User.js'),
    import('../models/Match.js'),
    import('../models/Ball.js'),
    import('../models/Prediction.js'),
    import('../models/ChatMessage.js'),
    import('../models/SimulatorLease.js'),
  ]);

  await Promise.all([
    User.createIndexes(),
    Match.createIndexes(),
    Ball.createIndexes(),
    Prediction.createIndexes(),
    ChatMessage.createIndexes(),
    SimulatorLease.createIndexes(),
  ]);
}
