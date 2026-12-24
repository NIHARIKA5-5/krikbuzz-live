import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import WebSocket from 'ws';
import { io as ioClient } from 'socket.io-client';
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

function connectRawWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const events = [];
    ws.on('message', (data) => {
      events.push(JSON.parse(String(data)));
    });
    ws.on('open', () => resolve({ ws, events }));
    ws.on('error', reject);
  });
}

function waitForBallCount(events, count, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      const balls = events.filter((e) => e.type === 'ball');
      if (balls.length >= count) {
        clearInterval(timer);
        resolve(balls);
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(timer);
        reject(new Error(`Timed out waiting for ${count} balls, received ${balls.length}`));
      }
    }, 30);
  });
}

describe('WebSocket Broadcasting, Reconnect & Replay', () => {
  it('broadcasts live balls with type="ball" to multiple /ws clients', async () => {
    const c1 = await connectRawWs(`${ctx.wsBaseUrl}/ws?matchId=demo&since=0`);
    const c2 = await connectRawWs(`${ctx.wsBaseUrl}/ws?matchId=demo&since=0`);

    try {
      await simulateNextBall('demo', { forcedOutcome: '4', syncCommentary: true });
      await simulateNextBall('demo', { forcedOutcome: '6', syncCommentary: true });

      const balls1 = await waitForBallCount(c1.events, 2);
      const balls2 = await waitForBallCount(c2.events, 2);

      expect(balls1.map((b) => b.seq)).toEqual([1, 2]);
      expect(balls2.map((b) => b.seq)).toEqual([1, 2]);
      expect(balls1[0].type).toBe('ball');
      expect(balls1[1].outcome).toBe('6');
    } finally {
      c1.ws.close();
      c2.ws.close();
    }
  });

  it('replays missed balls in strict ascending order without duplicates during replay-to-live transition', async () => {
    // Seed 4 balls before client reconnects
    for (let i = 0; i < 4; i += 1) {
      await simulateNextBall('demo', { forcedOutcome: '1', syncCommentary: true });
    }

    // Reconnect asking for balls since seq 1 (should replay 2, 3, 4)
    const client = await connectRawWs(`${ctx.wsBaseUrl}/ws?matchId=demo&since=1`);

    try {
      // Immediately fire two more live balls during replay-to-live transition
      await simulateNextBall('demo', { forcedOutcome: '2', syncCommentary: true });
      await simulateNextBall('demo', { forcedOutcome: '4', syncCommentary: true });

      const received = await waitForBallCount(client.events, 5);
      // Small grace wait to ensure no duplicate arrives afterwards
      await new Promise((r) => setTimeout(r, 120));
      const allBalls = client.events.filter((e) => e.type === 'ball');

      expect(allBalls.map((b) => b.seq)).toEqual([2, 3, 4, 5, 6]);
      expect(received.length).toBe(5);
    } finally {
      client.ws.close();
    }
  });

  it('supports Socket.IO clients receiving ball events and replay', async () => {
    await simulateNextBall('demo', { forcedOutcome: '1', syncCommentary: true });

    const socket = ioClient(ctx.baseUrl, {
      path: '/socket.io',
      query: { matchId: 'demo', since: '0' },
      transports: ['websocket'],
    });

    const received = [];
    socket.on('ball', (payload) => received.push(payload));

    try {
      await new Promise((resolve) => socket.on('connect', resolve));
      await simulateNextBall('demo', { forcedOutcome: '6', syncCommentary: true });

      await waitForBallCount(received, 2);
      expect(received.map((b) => b.seq)).toEqual([1, 2]);
      expect(received[0].type).toBe('ball');
    } finally {
      socket.disconnect();
    }
  });

  it('fans out every ball to 50 concurrent WebSocket clients within 1 second', async () => {
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => connectRawWs(`${ctx.wsBaseUrl}/ws?matchId=demo&since=0`))
    );

    try {
      const start = Date.now();
      await simulateNextBall('demo', { forcedOutcome: '4', syncCommentary: false });

      await Promise.all(clients.map((c) => waitForBallCount(c.events, 1, 1000)));
      const elapsedMs = Date.now() - start;

      expect(elapsedMs).toBeLessThan(1000);
      for (const c of clients) {
        const balls = c.events.filter((e) => e.type === 'ball');
        expect(balls[0].seq).toBe(1);
        expect(balls[0].type).toBe('ball');
      }
    } finally {
      for (const c of clients) {
        c.ws.close();
      }
    }
  });
});
