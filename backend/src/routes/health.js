import { Router } from 'express';
import { getDatabaseStatus } from '../db/connect.js';
import { getConnectedClientCount, } from '../realtime/socket.js';
import { isSimulatorRunning } from '../services/simulator.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'krikbuzz-live-backend',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: getDatabaseStatus(),
    simulator: {
      demoRunning: isSimulatorRunning('demo'),
      intervalMs: env.simulatorIntervalMs,
    },
    ai: {
      geminiConfigured: Boolean(env.geminiApiKey),
      model: env.geminiModel,
    },
    realtime: {
      connectedClients: getConnectedClientCount(),
    },
  });
});

export default router;
