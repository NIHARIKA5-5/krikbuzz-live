import { Router } from 'express';
import { z } from 'zod';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { buildMatchSnapshot } from '../services/scoring.js';
import {
  simulateNextBall,
  startSimulator,
  stopSimulator,
  isSimulatorRunning,
} from '../services/simulator.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getConnectedClientCount } from '../realtime/socket.js';
import {
  getRealCricketMatches,
  getUpcomingCricketMatches,
} from '../services/cricketData.js';

const router = Router();

// GET /api/matches
router.get('/', async (_req, res, next) => {
  try {
    const matches = await Match.find({}).sort({ createdAt: 1 }).lean();
    const summaries = await Promise.all(
      matches.map(async (match) => {
        const cycleBalls = await Ball.find({
          matchId: match.matchId,
          cycle: match.currentCycle,
        })
          .sort({ seq: 1 })
          .lean();
        return buildMatchSnapshot(match, cycleBalls);
      })
    );
    res.json({ matches: summaries });
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/real
// Fetch real current cricket matches from Cricket Data API
router.get('/real', async (_req, res, next) => {
  try {
    const result = await getRealCricketMatches();

    res.json({
      source: result.source,
      count: result.matches.length,
      matches: result.matches,
    });
  } catch (err) {
    next(err);
  }
});
// GET /api/matches/upcoming
router.get('/upcoming', async (_req, res, next) => {
  try {
    const matches = await getUpcomingCricketMatches();

    res.json({
      source: 'cricketdata',
      count: matches.length,
      matches,
    });
  } catch (err) {
    next(err);
  }
});
// GET /api/matches/:id
router.get('/:id', async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const cycleBalls = await Ball.find({
      matchId,
      cycle: match.currentCycle,
    })
      .sort({ seq: 1 })
      .lean();

    const snapshot = buildMatchSnapshot(match, cycleBalls);
    res.json({
      match: {
        ...snapshot,
        simulatorRunning: isSimulatorRunning(matchId),
        connectedFans: getConnectedClientCount(matchId),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/balls?since=<seq>
router.get('/:id/balls', async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const rawSince = req.query.since;
    const since =
      rawSince !== undefined && rawSince !== '' ? Number(rawSince) : 0;

    if (!Number.isFinite(since) || since < 0) {
      return res.status(400).json({ error: 'Query parameter "since" must be a non-negative number.' });
    }

    const balls = await Ball.find({
      matchId,
      seq: { $gt: Math.floor(since) },
    })
      .sort({ seq: 1 })
      .lean();

    const formatted = balls.map((b) => ({
      ...b,
      id: String(b._id),
    }));

    res.json({
      matchId,
      since: Math.floor(since),
      lastSeq: match.lastSeq,
      count: formatted.length,
      balls: formatted,
    });
  } catch (err) {
    next(err);
  }
});

const simulateSchema = z
  .object({
    count: z.number().int().min(1).max(12).optional().default(1),
    outcome: z
      .enum(['0', '1', '2', '3', '4', '6', 'W', 'WD', 'NB', 'LB1'])
      .optional(),
    syncCommentary: z.boolean().optional().default(false),
    autoTransition: z.boolean().optional().default(true),
  })
  .optional()
  .default({});

// POST /api/matches/:id/simulate (admin only)
router.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const matchId = req.params.id;
      const match = await Match.findOne({ matchId }).lean();
      if (!match) {
        return res.status(404).json({ error: `Match '${matchId}' not found.` });
      }

      const parsed = simulateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid simulation parameters.',
        });
      }

      const { count, outcome, syncCommentary, autoTransition } = parsed.data;
      const balls = [];
      let lastSnapshot = null;

      for (let i = 0; i < count; i += 1) {
        const result = await simulateNextBall(matchId, {
          forcedOutcome: outcome || null,
          syncCommentary,
          autoTransition,
        });
        balls.push(result.ball);
        lastSnapshot = result.snapshot;
      }

      res.status(201).json({
        matchId,
        simulatedCount: balls.length,
        ball: balls[balls.length - 1],
        balls,
        scoreboard: lastSnapshot?.scoreboard || null,
      });
    } catch (err) {
      next(err);
    }
  }
);

const controlSchema = z.object({
  action: z.enum(['start', 'pause']),
});

// POST /api/matches/:id/simulator/control (admin only)
router.post(
  '/:id/simulator/control',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const matchId = req.params.id;
      const parsed = controlSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Action must be "start" or "pause".' });
      }

      const enabled = parsed.data.action === 'start';
      const match = await Match.findOneAndUpdate(
        { matchId },
        { $set: { simulatorEnabled: enabled } },
        { new: true }
      ).lean();

      if (!match) {
        return res.status(404).json({ error: `Match '${matchId}' not found.` });
      }

      if (enabled) {
        startSimulator(matchId);
      } else {
        stopSimulator(matchId);
      }

      res.json({
        matchId,
        simulatorEnabled: enabled,
        simulatorRunning: isSimulatorRunning(matchId),
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
