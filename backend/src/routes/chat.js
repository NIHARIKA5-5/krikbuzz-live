import { Router } from 'express';
import { z } from 'zod';
import { Match } from '../models/Match.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { requireAuth } from '../middleware/auth.js';
import { checkChatRateLimit } from '../services/chatRateLimit.js';
import { moderateChatMessage } from '../services/ai.js';
import { broadcastChatMessage } from '../realtime/socket.js';

const router = Router({ mergeParams: true });

const chatTextSchema = z
  .string()
  .trim()
  .min(1, 'Message text cannot be empty.')
  .max(500, 'Message cannot exceed 500 characters.');

// GET /api/matches/:id/chat
router.get('/chat', async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const docs = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const messages = docs.reverse().map((d) => ({
      ...d,
      id: String(d._id),
      userId: String(d.userId),
      text: d.message,
    }));

    res.json({ matchId, messages });
  } catch (err) {
    next(err);
  }
});

// POST /api/matches/:id/chat — accepts { text } (contract) or { message }
router.post('/chat', requireAuth, async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const rawText = req.body?.text ?? req.body?.message;
    const parsed = chatTextSchema.safeParse(rawText);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid chat message.',
      });
    }

    // 1. Enforce max 5 messages per user every 10 seconds
    const rate = checkChatRateLimit(matchId, req.user.id);
    if (!rate.allowed) {
      res.set('Retry-After', String(rate.retryAfterSeconds));
      return res.status(429).json({
        error: `Rate limit exceeded. Maximum 5 messages per 10 seconds. Try again in ${rate.retryAfterSeconds}s.`,
        retryAfterSeconds: rate.retryAfterSeconds,
      });
    }

    // 2. Gemini-powered moderation (with local abuse guardrail)
    const moderation = await moderateChatMessage(parsed.data);
    if (!moderation.allowed) {
      return res.status(422).json({
        error: moderation.reason || 'Message rejected by moderation policy.',
        code: 'MODERATION_REJECTED',
      });
    }

    // 3. Persist approved message
    const doc = await ChatMessage.create({
      matchId,
      userId: req.user.id,
      userName: req.user.name,
      role: req.user.role,
      message: parsed.data,
      moderationStatus: 'approved',
      moderationSource: moderation.source,
    });

    const saved = doc.toJSON();
    broadcastChatMessage(matchId, saved);

    return res.status(201).json({
      message: saved,
      text: saved.message,
      rateLimit: {
        remaining: rate.remaining,
        limit: rate.limit,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
