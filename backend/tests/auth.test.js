import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestContext } from './setup.js';
import { User } from '../src/models/User.js';
import { env } from '../src/config/env.js';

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

describe('Authentication & Role Enforcement', () => {
  it('GET /api/health returns ok status', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('signs up a user with hashed password and ignores client-supplied admin role', async () => {
    const res = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Sneaky Fan',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'admin', // Must be ignored!
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('fan');
    expect(res.body.user.passwordHash).toBeUndefined();

    // Verify stored hash is bcrypt, not plaintext
    const stored = await User.findOne({ email: 'sneaky@example.com' }).select('+passwordHash');
    expect(stored.role).toBe('fan');
    expect(stored.passwordHash).not.toBe('Password123!');
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate signup emails with 409', async () => {
    await request(ctx.app).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const res = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Fan Two',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
  });

  it('logs in valid user and rejects wrong password', async () => {
    await request(ctx.app).post('/api/auth/signup').send({
      name: 'Virat Fan',
      email: 'virat@example.com',
      password: 'Password123!',
    });

    const bad = await request(ctx.app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'WrongPassword',
    });
    expect(bad.status).toBe(401);

    const good = await request(ctx.app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'Password123!',
    });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeTruthy();
    expect(good.body.user.email).toBe('virat@example.com');
  });

  it('blocks unauthenticated and fan users from POST /api/matches/demo/simulate, allows admin', async () => {
    const noAuth = await request(ctx.app).post('/api/matches/demo/simulate').send({});
    expect(noAuth.status).toBe(401);

    const signupRes = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Normal Fan',
      email: 'normal@example.com',
      password: 'Password123!',
    });
    const fanToken = signupRes.body.token;

    const fanRes = await request(ctx.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({});
    expect(fanRes.status).toBe(403);

    const adminLogin = await request(ctx.app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: env.adminPassword,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const adminRes = await request(ctx.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ outcome: '4' });
    expect(adminRes.status).toBe(201);
    expect(adminRes.body.ball.seq).toBe(1);
    expect(adminRes.body.ball.totalRuns).toBe(4);
  });
});
