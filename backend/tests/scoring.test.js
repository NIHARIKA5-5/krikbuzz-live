import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestContext } from './setup.js';
import { simulateNextBall } from '../src/services/simulator.js';
import { computeInningsStats, formatOvers, calculateRunRate } from '../src/services/scoring.js';
import { env } from '../src/config/env.js';

let ctx;
let adminToken;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  await ctx.resetData();
  const login = await request(ctx.app).post('/api/auth/login').send({
    email: env.adminEmail,
    password: env.adminPassword,
  });
  adminToken = login.body.token;
});

describe('Scoreboard Calculations & Ball Sequences', () => {
  it('formats overs and run rate strictly from legal deliveries', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(1)).toBe('0.1');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(11)).toBe('1.5');
    expect(calculateRunRate(12, 6)).toBe(12);
    expect(calculateRunRate(9, 12)).toBe(4.5);
    expect(calculateRunRate(5, 0)).toBe(0);
  });

  it('excludes wides and no-balls from legal ball count while counting all runs & wickets accurately', () => {
    const balls = [
      { seq: 1, innings: 1, over: 1, overLabel: '0.1', legalBall: true, batterRuns: 4, extras: { type: 'none', runs: 0 }, totalRuns: 4, isFour: true, isSix: false, wicket: { fell: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', outcome: '4' },
      { seq: 2, innings: 1, over: 1, overLabel: '0.2', legalBall: false, batterRuns: 0, extras: { type: 'wide', runs: 1 }, totalRuns: 1, isFour: false, isSix: false, wicket: { fell: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', outcome: 'WD' },
      { seq: 3, innings: 1, over: 1, overLabel: '0.2', legalBall: false, batterRuns: 2, extras: { type: 'no_ball', runs: 1 }, totalRuns: 3, isFour: false, isSix: false, wicket: { fell: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', outcome: 'NB+2' },
      { seq: 4, innings: 1, over: 1, overLabel: '0.2', legalBall: true, batterRuns: 0, extras: { type: 'none', runs: 0 }, totalRuns: 0, isFour: false, isSix: false, wicket: { fell: true, type: 'bowled', playerOut: 'Rohit', bowlerCredited: true }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', outcome: 'W' },
      { seq: 5, innings: 1, over: 1, overLabel: '0.3', legalBall: true, batterRuns: 0, extras: { type: 'leg_bye', runs: 1 }, totalRuns: 1, isFour: false, isSix: false, wicket: { fell: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'SKY', nonStriker: 'Virat', bowler: 'Starc', outcome: 'LB1' },
      { seq: 6, innings: 1, over: 1, overLabel: '0.4', legalBall: true, batterRuns: 0, extras: { type: 'none', runs: 0 }, totalRuns: 0, isFour: false, isSix: false, wicket: { fell: true, type: 'run_out', playerOut: 'SKY', bowlerCredited: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'SKY', nonStriker: 'Virat', bowler: 'Starc', outcome: 'W' },
      { seq: 7, innings: 1, over: 1, overLabel: '0.5', legalBall: true, batterRuns: 6, extras: { type: 'none', runs: 0 }, totalRuns: 6, isFour: false, isSix: true, wicket: { fell: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'Pant', nonStriker: 'Virat', bowler: 'Starc', outcome: '6' },
      { seq: 8, innings: 1, over: 1, overLabel: '0.6', legalBall: true, batterRuns: 1, extras: { type: 'none', runs: 0 }, totalRuns: 1, isFour: false, isSix: false, wicket: { fell: false }, battingTeam: 'India', bowlingTeam: 'Australia', batter: 'Pant', nonStriker: 'Virat', bowler: 'Starc', outcome: '1' },
    ];

    const stats = computeInningsStats(balls, 20);
    expect(stats.runs).toBe(16);
    expect(stats.wickets).toBe(2);
    expect(stats.legalBalls).toBe(6);
    expect(stats.overs).toBe('1.0');
    expect(stats.runRate).toBe(16);
    expect(stats.extras).toEqual({ total: 3, wides: 1, noBalls: 1, byes: 0, legByes: 1 });
    expect(stats.bowlers[0].wickets).toBe(1); // run-out not credited to bowler
    expect(stats.bowlers[0].runs).toBe(15); // leg bye not charged to bowler
    expect(stats.overSummaries[0].completed).toBe(true);
    expect(stats.overSummaries[0].bucket).toBe('11+');
  });

  it('assigns unique strictly increasing sequence numbers even under concurrent simulation', async () => {
    await Promise.all([
      simulateNextBall('demo', { forcedOutcome: '1', syncCommentary: true }),
      simulateNextBall('demo', { forcedOutcome: '4', syncCommentary: true }),
      simulateNextBall('demo', { forcedOutcome: 'WD', syncCommentary: true }),
      simulateNextBall('demo', { forcedOutcome: '6', syncCommentary: true }),
      simulateNextBall('demo', { forcedOutcome: '0', syncCommentary: true }),
    ]);

    const res = await request(ctx.app).get('/api/matches/demo/balls?since=0');
    expect(res.status).toBe(200);
    const seqs = res.body.balls.map((b) => b.seq);
    expect(seqs).toEqual([1, 2, 3, 4, 5]);

    const partial = await request(ctx.app).get('/api/matches/demo/balls?since=3');
    expect(partial.status).toBe(200);
    expect(partial.body.balls.map((b) => b.seq)).toEqual([4, 5]);
  });

  it('GET /api/matches returns demo match with live computed scoreboard', async () => {
    await request(ctx.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ count: 2, outcome: '4', syncCommentary: true });

    const res = await request(ctx.app).get('/api/matches');
    expect(res.status).toBe(200);
    const demo = res.body.matches.find((m) => m.matchId === 'demo');
    expect(demo).toBeTruthy();
    expect(demo.scoreboard.runs).toBe(8);
    expect(demo.scoreboard.overs).toBe('0.2');
    expect(demo.scoreboard.runRate).toBe(24);
  });
});
