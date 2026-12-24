import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestContext } from './setup.js';
import { ChatMessage } from '../src/models/ChatMessage.js';

let ctx;
let fanToken;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  await ctx.resetData();
  const res = await request(ctx.app).post('/api/auth/signup').send({
    name: 'Chat Fan',
    email: 'chat@example.com',
    password: 'Password123!',
  });
  fanToken = res.body.token;
});

describe('Fan Chat Rate Limiting & Moderation', () => {
  it('stores valid chat messages persistently (supports { text } contract)', async () => {
    const res = await request(ctx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'What a cover drive by Rohit!' });

    expect(res.status).toBe(201);
    expect(res.body.text).toBe('What a cover drive by Rohit!');
    expect(res.body.message.text).toBe('What a cover drive by Rohit!');

    const list = await request(ctx.app).get('/api/matches/demo/chat');
    expect(list.status).toBe(200);
    expect(list.body.messages.length).toBe(1);
    expect(list.body.messages[0].text).toBe('What a cover drive by Rohit!');
  });

  it('rejects abusive messages with HTTP 422 and does not store them', async () => {
    const res = await request(ctx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ message: 'You are such an idiot, go die!' });

    expect(res.status).toBe(422);
    expect(res.body.code).toBe('MODERATION_REJECTED');

    const count = await ChatMessage.countDocuments({});
    expect(count).toBe(0);
  });

  it('enforces max 5 messages per user every 10 seconds with HTTP 429', async () => {
    for (let i = 1; i <= 5; i += 1) {
      const ok = await request(ctx.app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ message: `Cheer message #${i}` });
      expect(ok.status).toBe(201);
    }

    const sixth = await request(ctx.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ message: 'One message too fast!' });

    expect(sixth.status).toBe(429);
    expect(sixth.headers['retry-after']).toBeTruthy();
  });
});
