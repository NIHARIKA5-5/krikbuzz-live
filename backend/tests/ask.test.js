import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestContext } from './setup.js';
import { simulateNextBall } from '../src/services/simulator.js';

let ctx;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  await ctx.resetData();
});

describe('Ask the Match AI Grounding', () => {
  it('refuses cleanly before any deliveries are bowled', async () => {
    const res = await request(ctx.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is the top scorer?' });

    expect(res.status).toBe(200);
    expect(res.body.refused).toBe(true);
  });

  it('answers top scorer, run rate, wickets, and extras using exact MongoDB calculations', async () => {
    // 4 (legal 1) + 6 (legal 2) + W (legal 3) + WD (illegal) + 1 (legal 4) => 0.4 overs
    const r1 = await simulateNextBall('demo', { forcedOutcome: '4', syncCommentary: true });
    const r2 = await simulateNextBall('demo', { forcedOutcome: '6', syncCommentary: true });
    const r3 = await simulateNextBall('demo', { forcedOutcome: 'W', syncCommentary: true });
    const r4 = await simulateNextBall('demo', { forcedOutcome: 'WD', syncCommentary: true });
    const r5 = await simulateNextBall('demo', { forcedOutcome: '1', syncCommentary: true });

    const totalRuns =
      r1.ball.totalRuns +
      r2.ball.totalRuns +
      r3.ball.totalRuns +
      r4.ball.totalRuns +
      r5.ball.totalRuns;
    const expectedRr = Number(((totalRuns * 6) / 4).toFixed(2));

    const scorerRes = await request(ctx.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is the top scorer?' });
    expect(scorerRes.status).toBe(200);
    expect(scorerRes.body.refused).toBe(false);
    expect(scorerRes.body.answer).toContain('Rohit Sharma');
    expect(scorerRes.body.answer).toContain('10 runs');

    const rrRes = await request(ctx.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current run rate?' });
    expect(rrRes.status).toBe(200);
    expect(rrRes.body.refused).toBe(false);
    expect(rrRes.body.facts.overs).toBe('0.4');
    expect(rrRes.body.facts.runRate).toBe(expectedRr);
    expect(rrRes.body.answer).toContain(String(expectedRr));

    const wicketsRes = await request(ctx.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'How many wickets have fallen?' });
    expect(wicketsRes.status).toBe(200);
    expect(wicketsRes.body.refused).toBe(false);
    expect(wicketsRes.body.answer).toContain('1 wicket');
  });

  it('refuses questions not answerable from stored match data', async () => {
    await simulateNextBall('demo', { forcedOutcome: '1', syncCommentary: true });

    const weatherRes = await request(ctx.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the weather forecast tomorrow?' });
    expect(weatherRes.status).toBe(200);
    expect(weatherRes.body.refused).toBe(true);

    const salaryRes = await request(ctx.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is Virat Kohli salary?' });
    expect(salaryRes.status).toBe(200);
    expect(salaryRes.body.refused).toBe(true);
  });
});
