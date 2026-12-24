import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import matchesRouter from './routes/matches.js';
import predictionsRouter from './routes/predictions.js';
import chatRouter from './routes/chat.js';
import askRouter from './routes/ask.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, '');
  for (const allowed of env.corsOrigins) {
    if (allowed === '*' || allowed === normalized) return true;
    if (allowed.includes('*')) {
      const regex = new RegExp(
        `^${allowed.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^.]+')}$`
      );
      if (regex.test(normalized)) return true;
    }
  }
  if (!env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalized)) {
    return true;
  }
  return false;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked origin: ${origin}`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.json({
      name: 'Krikbuzz Live API',
      status: 'running',
      health: '/api/health',
      ws: '/ws?matchId=demo&since=0',
    });
  });

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches/:id', predictionsRouter);
  app.use('/api/matches/:id', chatRouter);
  app.use('/api/matches/:id', askRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
