import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  createPrediction,
  getLeaderboard,
  getUserPredictions,
} from '../services/predictions.js';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { computeInningsStats } from '../services/scoring.js';

const router = Router({ mergeParams: true });

const createPredictionSchema = z.object({
  over: z.number().int().min(1),
  bucket: z.enum(['0-5', '6-10', '11+']),
  innings: z.number().int().min(1).max(2).optional(),
});

// POST /api/matches/:id/predictions
router.post('/predictions', requireAuth, async (req, res, next) => {
  try {
    const parsed = createPredictionSchema.safeParse({
      ...req.body,
      over: Number(req.body?.over),
      ...(req.body?.innings !== undefined ? { innings: Number(req.body.innings) } : {}),
    });

    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid prediction payload.',
      });
    }

    const prediction = await createPrediction({
      matchId: req.params.id,
      user: req.user,
      over: parsed.data.over,
      bucket: parsed.data.bucket,
      innings: parsed.data.innings,
    });

    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/predictions (logged-in user's predictions + open over info)
router.get('/predictions', requireAuth, async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const inningsBalls = await Ball.find({
      matchId,
      cycle: match.currentCycle,
      innings: match.currentInnings,
    })
      .sort({ seq: 1 })
      .lean();

    const stats = computeInningsStats(inningsBalls, match.totalOvers);
    const predictions = await getUserPredictions(matchId, req.user.id);

    res.json({
      matchId,
      currentCycle: match.currentCycle,
      currentInnings: match.currentInnings,
      currentOver: stats.currentOver,
      openPredictionOver: stats.openPredictionOver,
      startedOvers: stats.startedOvers,
      predictions,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/leaderboard
router.get('/leaderboard', async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const leaderboard = await getLeaderboard(matchId, limit);
    res.json({
      matchId,
      leaderboard,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
