import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestContext } from './setup.js';
import { simulateNextBall } from '../src/services/simulator.js';
import { scorePredictionBucket, getBucketForRuns } from '../src/services/scoring.js';

let ctx;

async function signupUser(name, email) {
  const res = await request(ctx.app).post('/api/auth/signup').send({
    name,
    email,
    password: 'Password123!',
  });
  return { token: res.body.token, user: res.body.user };
}

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  await ctx.resetData();
});

describe('Predictions, Locking & Leaderboard Scoring', () => {
  it('computes exact (10), adjacent (3), and non-adjacent (0) scores correctly', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');

    expect(scorePredictionBucket('6-10', '6-10')).toBe(10);
    expect(scorePredictionBucket('0-5', '6-10')).toBe(3);
    expect(scorePredictionBucket('11+', '6-10')).toBe(3);
    expect(scorePredictionBucket('0-5', '11+')).toBe(0);
    expect(scorePredictionBucket('11+', '0-5')).toBe(0);
  });

  it('prevents duplicate predictions for the same user, innings, and over', async () => {
    const fan = await signupUser('Fan A', 'a@example.com');

    const first = await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ over: 1, bucket: '6-10' });
    expect(first.status).toBe(201);

    const dup = await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ over: 1, bucket: '11+' });
    expect(dup.status).toBe(409);
  });

  it('locks predictions as soon as the over starts', async () => {
    const fan = await signupUser('Late Fan', 'late@example.com');

    // Bowl first ball of Over 1
    await simulateNextBall('demo', { forcedOutcome: '1', syncCommentary: true });

    const lockedRes = await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ over: 1, bucket: '6-10' });
    expect(lockedRes.status).toBe(409);

    // Over 2 has not started yet, so it must still be accepted
    const openRes = await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ over: 2, bucket: '11+' });
    expect(openRes.status).toBe(201);
  });

  it('settles over predictions automatically and updates leaderboard accurately', async () => {
    const exactUser = await signupUser('Exact Fan', 'exact@example.com');
    const adjUser = await signupUser('Close Fan', 'close@example.com');
    const missUser = await signupUser('Miss Fan', 'miss@example.com');

    // Predict Over 1
    await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${exactUser.token}`)
      .send({ over: 1, bucket: '11+' });

    await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${adjUser.token}`)
      .send({ over: 1, bucket: '6-10' });

    await request(ctx.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${missUser.token}`)
      .send({ over: 1, bucket: '0-5' });

    // Bowl 6 legal deliveries totalling 12 runs (bucket '11+')
    for (let i = 0; i < 6; i += 1) {
      await simulateNextBall('demo', { forcedOutcome: '2', syncCommentary: true });
    }

    // Wait briefly for async settlement hook to complete
    await new Promise((r) => setTimeout(r, 250));

    const lbRes = await request(ctx.app).get('/api/matches/demo/leaderboard');
    expect(lbRes.status).toBe(200);
    const lb = lbRes.body.leaderboard;

    expect(lb.length).toBe(3);
    expect(lb[0].userName).toBe('Exact Fan');
    expect(lb[0].totalPoints).toBe(10);
    expect(lb[1].userName).toBe('Close Fan');
    expect(lb[1].totalPoints).toBe(3);
    expect(lb[2].userName).toBe('Miss Fan');
    expect(lb[2].totalPoints).toBe(0);
  });
});
