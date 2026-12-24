import { Router } from 'express';
import { z } from 'zod';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { buildMatchSnapshot } from '../services/scoring.js';
import { answerMatchQuestion } from '../services/ai.js';

const router = Router({ mergeParams: true });

const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Please ask a question about the match.')
    .max(400, 'Question must be under 400 characters.'),
});

// POST /api/matches/:id/ask
router.post('/ask', async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid question payload.',
      });
    }

    // Calculate verified statistics straight from MongoDB before calling AI
    const cycleBalls = await Ball.find({
      matchId,
      cycle: match.currentCycle,
    })
      .sort({ seq: 1 })
      .lean();

    const verifiedFacts = buildMatchSnapshot(match, cycleBalls);
    const result = await answerMatchQuestion(parsed.data.question, verifiedFacts);

    res.json({
      matchId,
      question: parsed.data.question,
      answer: result.answer,
      refused: Boolean(result.refused),
      source: result.source,
      facts: result.factsUsed,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
