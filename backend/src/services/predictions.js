import mongoose from 'mongoose';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { HttpError } from '../middleware/errorHandler.js';
import {
  PREDICTION_BUCKETS,
  getBucketForRuns,
  scorePredictionBucket,
} from './scoring.js';

export async function createPrediction({ matchId, user, over, bucket, innings: requestedInnings }) {
  if (!PREDICTION_BUCKETS.includes(bucket)) {
    throw new HttpError(400, `Invalid bucket. Must be one of: ${PREDICTION_BUCKETS.join(', ')}.`);
  }

  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new HttpError(404, `Match '${matchId}' not found.`);
  }

  if (match.status === 'completed') {
    throw new HttpError(409, 'Match is completed. Predictions are closed.');
  }

  const cycle = match.currentCycle;
  const innings = requestedInnings ? Number(requestedInnings) : match.currentInnings;

  if (innings !== match.currentInnings) {
    throw new HttpError(
      409,
      `Predictions are only accepted for the current innings (${match.currentInnings}).`
    );
  }

  const overNum = Number(over);
  if (!Number.isInteger(overNum) || overNum < 1 || overNum > match.totalOvers) {
    throw new HttpError(400, `Over must be an integer between 1 and ${match.totalOvers}.`);
  }

  // Lock predictions as soon as the over starts (any ball recorded in that over or later)
  const latestBall = await Ball.findOne({ matchId, cycle, innings })
    .sort({ over: -1, seq: -1 })
    .lean();

  if (latestBall) {
    const startedOrPast = overNum <= latestBall.over;
    if (startedOrPast) {
      throw new HttpError(
        409,
        `Predictions for over ${overNum} are locked because the over has already started.`
      );
    }
  }

  // Ensure duplicate check also works clearly before inserting
  const existing = await Prediction.findOne({
    matchId,
    userId: user.id,
    cycle,
    innings,
    over: overNum,
  }).lean();

  if (existing) {
    throw new HttpError(
      409,
      `You have already submitted a prediction for innings ${innings}, over ${overNum}.`
    );
  }

  try {
    const prediction = await Prediction.create({
      matchId,
      userId: user.id,
      userName: user.name,
      cycle,
      innings,
      over: overNum,
      bucket,
    });
    return prediction.toJSON();
  } catch (err) {
    if (err?.code === 11000) {
      throw new HttpError(
        409,
        `You have already submitted a prediction for innings ${innings}, over ${overNum}.`
      );
    }
    throw err;
  }
}

export async function settleOverPredictions({ matchId, cycle, innings, over }) {
  const pending = await Prediction.find({
    matchId,
    cycle,
    innings,
    over,
    settled: false,
  });

  if (pending.length === 0) {
    return { settledCount: 0, actualRuns: null, actualBucket: null };
  }

  const overBalls = await Ball.find({ matchId, cycle, innings, over }).lean();
  const actualRuns = overBalls.reduce((sum, b) => sum + (Number(b.totalRuns) || 0), 0);
  const actualBucket = getBucketForRuns(actualRuns);
  const now = new Date();

  const bulkOps = pending.map((pred) => {
    const points = scorePredictionBucket(pred.bucket, actualBucket);
    return {
      updateOne: {
        filter: { _id: pred._id, settled: false },
        update: {
          $set: {
            actualRuns,
            actualBucket,
            points,
            settled: true,
            settledAt: now,
          },
        },
      },
    };
  });

  await Prediction.bulkWrite(bulkOps);

  return {
    settledCount: bulkOps.length,
    actualRuns,
    actualBucket,
    cycle,
    innings,
    over,
  };
}

export async function getLeaderboard(matchId, limit = 50) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new HttpError(404, `Match '${matchId}' not found.`);
  }

  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        totalPoints: { $sum: { $cond: ['$settled', '$points', 0] } },
        predictionsCount: { $sum: 1 },
        settledCount: { $sum: { $cond: ['$settled', 1, 0] } },
        exactHits: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
        adjacentHits: { $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] } },
      },
    },
    { $sort: { totalPoints: -1, exactHits: -1, adjacentHits: -1, userName: 1 } },
    { $limit: limit },
  ]);

  return rows.map((row, idx) => ({
    rank: idx + 1,
    userId: String(row._id),
    userName: row.userName,
    points: row.totalPoints,
    totalPoints: row.totalPoints,
    predictionsCount: row.predictionsCount,
    settledCount: row.settledCount,
    exactHits: row.exactHits,
    adjacentHits: row.adjacentHits,
    accuracy:
      row.settledCount > 0
        ? Number(((row.exactHits / row.settledCount) * 100).toFixed(1))
        : 0,
  }));
}

export async function getUserPredictions(matchId, userId) {
  return Prediction.find({
    matchId,
    userId: new mongoose.Types.ObjectId(userId),
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
    .then((docs) =>
      docs.map((d) => ({
        ...d,
        id: String(d._id),
        userId: String(d.userId),
      }))
    );
}
