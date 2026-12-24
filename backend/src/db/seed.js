import bcrypt from 'bcryptjs';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';

export const DEMO_MATCH_DEFINITION = {
  matchId: 'demo',
  title: 'India vs Australia — 1st T20I',
  shortTitle: 'IND vs AUS',
  series: 'Border-Gavaskar T20 Challenge',
  venue: 'Wankhede Stadium, Mumbai',
  format: 'T20',
  totalOvers: 20,
  status: 'live',
  toss: 'India won the toss and elected to bat first',
  simulatorEnabled: true,
  teams: {
    home: {
      name: 'India',
      code: 'IND',
      color: '#3b82f6',
      players: [
        'Rohit Sharma',
        'Yashasvi Jaiswal',
        'Virat Kohli',
        'Suryakumar Yadav',
        'Rishabh Pant',
        'Hardik Pandya',
        'Ravindra Jadeja',
        'Axar Patel',
        'Jasprit Bumrah',
        'Mohammed Siraj',
        'Arshdeep Singh',
      ],
    },
    away: {
      name: 'Australia',
      code: 'AUS',
      color: '#f59e0b',
      players: [
        'Travis Head',
        'Mitchell Marsh',
        'Glenn Maxwell',
        'Josh Inglis',
        'Marcus Stoinis',
        'Tim David',
        'Matthew Wade',
        'Pat Cummins',
        'Mitchell Starc',
        'Josh Hazlewood',
        'Adam Zampa',
      ],
    },
  },
};

export async function ensureDemoMatch() {
  let match = await Match.findOne({ matchId: 'demo' });
  if (!match) {
    match = await Match.create(DEMO_MATCH_DEFINITION);
    console.log('[Seed] Created demo match (id: demo)');
  }
  return match;
}

export async function ensureAdminUser() {
  if (!env.adminPassword) {
    console.warn(
      '[Seed] ADMIN_PASSWORD not set in production — skipping automatic admin user creation.'
    );
    return;
  }
  const existing = await User.findOne({ email: env.adminEmail });
  if (!existing) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await User.create({
      name: env.adminName,
      email: env.adminEmail,
      passwordHash,
      role: 'admin',
    });
    console.log(`[Seed] Created admin user (${env.adminEmail})`);
  }
}

export async function seedAll() {
  await ensureDemoMatch();
  await ensureAdminUser();
}
