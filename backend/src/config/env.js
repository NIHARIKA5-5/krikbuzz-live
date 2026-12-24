import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

export const env = {
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test' || Boolean(process.env.VITEST),
  instanceId: process.env.INSTANCE_ID || crypto.randomUUID(),
  port: Number(process.env.PORT) || 4000,
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (isProduction
      ? (() => {
          throw new Error('JWT_SECRET environment variable is required in production');
        })()
      : 'dev-only-krikbuzz-live-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase(),
  // In production, never fall back to a hardcoded default admin password
  adminPassword:
    process.env.ADMIN_PASSWORD || (isProduction ? '' : 'Admin@12345'),
  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  // Cricket Data API
  cricketApiKey: process.env.CRICKET_API_KEY || '',
  
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS) || 3000,
  simulatorAutoStart:
    process.env.SIMULATOR_AUTO_START !== 'false' &&
    nodeEnv !== 'test' &&
    !process.env.VITEST,
};
