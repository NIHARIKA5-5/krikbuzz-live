# Krikbuzz Live — Full Stack Cricket Match Centre with AI

A production-quality, real-time cricket match centre featuring an automated live match simulator, WebSocket replay-to-live streaming, over-by-over predictions with automatic leaderboard settlement, AI-moderated fan chat, asynchronous AI ball commentary, and a strictly grounded **Ask the Match** assistant powered by Google Gemini and MongoDB.

---

## Architecture Overview

```
krikbuzz-live/
├── backend/                     # Node.js + Express + Socket.IO + ws + Mongoose + Gemini
│   ├── src/
│   │   ├── config/env.js        # Validated environment configuration
│   │   ├── db/                  # MongoDB connection + idempotent demo/admin seeding
│   │   ├── models/              # User, Match, Ball, Prediction, ChatMessage
│   │   ├── middleware/          # JWT auth, RBAC role guards, error handler
│   │   ├── realtime/socket.js   # Socket.IO + raw WebSocket (/ws?matchId=demo&since=<seq>)
│   │   ├── routes/              # REST API routes
│   │   ├── services/            # Scoring engine, live simulator, predictions, rate limiter, AI
│   │   ├── app.js               # Express app factory
│   │   └── server.js            # HTTP server bootstrap
│   └── tests/                   # Vitest + Supertest automated test suite
├── frontend/                    # React + Vite + Tailwind CSS dark sports dashboard
│   ├── src/
│   │   ├── api/client.js        # REST API & WebSocket URL client
│   │   ├── context/AuthContext.jsx
│   │   ├── hooks/useMatchStream.js
│   │   ├── components/          # Scoreboard, Layout, BallBadge, StateFeedback
│   │   └── pages/               # Live, Commentary, Predictions, Leaderboard, Chat, Ask AI, Admin, Login, Signup
│   └── vercel.json              # SPA rewrites for Vercel deployment
└── render.yaml                  # Render Blueprint for backend deployment
```

---

## Key Features

- **Real-Time Live Match Simulator (`demo`)**: Generates realistic cricket outcomes (0, 1, 2, 3, 4, 6, W, WD, NB, LB1) every 3 seconds indefinitely, persists every ball in MongoDB with an atomic, strictly increasing `seq`, handles innings breaks and continuous cycles, and computes runs, wickets, legal-ball overs, run rate, partnerships, and player figures strictly from stored deliveries.
- **Zero-Gap WebSocket Replay (`/ws?matchId=demo&since=<seq>` & Socket.IO)**: Dual support for native WebSocket clients at `/ws` and Socket.IO clients at `/socket.io`. Clients register in the live subscriber set **before** replaying missed balls from MongoDB, buffering incoming live deliveries to prevent missed or duplicate balls during replay-to-live transitions.
- **Over Predictions & Automatic Leaderboard**: Predict `0-5`, `6-10`, or `11+` runs before an over starts. Unique DB index prevents duplicates per user/innings/over; predictions lock immediately once the over starts. Settled automatically when the over ends: **10 pts exact**, **3 pts adjacent**, **0 pts miss**.
- **AI-Moderated Fan Chat**: Match-specific real-time chat with sliding-window rate limiting (**max 5 messages / 10 seconds → HTTP 429**), Gemini-powered moderation with local abuse guardrail (**abusive messages → HTTP 422**), and MongoDB persistence.
- **Grounded AI Features (Google Gemini API)**:
  - **Async AI Commentary**: One-line delivery-only commentary generated asynchronously *after* live ball broadcast so score updates are never delayed.
  - **Ask the Match**: Calculates exact statistics directly from MongoDB first, passes verified facts to Gemini, refuses unsupported questions (weather, salaries, ticket prices, etc.), and never fabricates statistics. Graceful deterministic fallback activates automatically if `GEMINI_API_KEY` is omitted.
- **Secure Authentication & RBAC**: Password hashing via `bcryptjs`, JWT sessions, public signups strictly forced to `role: "fan"` (client-supplied roles ignored), and admin endpoints protected server-side.

---

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server, DB, simulator, AI & WebSocket health check |
| `POST` | `/api/auth/signup` | Public | Register a new fan account (forces `role: "fan"`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Current authenticated user |
| `GET` | `/api/matches` | Public | List matches with computed live scoreboards |
| `GET` | `/api/matches/:id` | Public | Single match snapshot & telemetry |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Fetch ordered deliveries with `seq > since` |
| `POST` | `/api/matches/:id/predictions` | Bearer JWT | Submit next-over prediction (`{ over, bucket }`) |
| `GET` | `/api/matches/:id/predictions` | Bearer JWT | Authenticated user's predictions & open over |
| `GET` | `/api/matches/:id/leaderboard` | Public | Match prediction leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Recent persisted fan chat messages |
| `POST` | `/api/matches/:id/chat` | Bearer JWT | Post moderated chat message (5/10s limit, 422 on abuse) |
| `POST` | `/api/matches/:id/ask` | Public | Grounded Ask the Match Q&A |
| `POST` | `/api/matches/:id/simulate` | Admin JWT | Trigger 1–12 manual deliveries (optional `outcome`) |
| `POST` | `/api/matches/:id/simulator/control` | Admin JWT | Pause or resume auto-simulator (`{ action: "start" \| "pause" }`) |

**WebSocket**: Connect via native WebSocket to `ws://<host>/ws?matchId=demo&since=<seq>` or via Socket.IO (`path: '/socket.io'`, `query: { matchId: 'demo', since: 0 }`). Every ball message includes `{ "type": "ball", "seq": <number>, ... }`.

---

## Local Development

### Prerequisites
- Node.js >= 20
- MongoDB Atlas URI (or leave `MONGODB_URI` blank in local dev to use the built-in in-memory MongoDB fallback)
- Optional: Google Gemini API key (`GEMINI_API_KEY`)

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
The API & WebSocket server starts on `http://localhost:4000`, seeds the `demo` match and admin account (`ADMIN_EMAIL` / `ADMIN_PASSWORD`), and begins streaming deliveries every 3 seconds.

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api`, `/ws`, and `/socket.io` straight to `http://localhost:4000`.

### 3. Run Automated Tests
```bash
cd backend
npm test
```

---

## Deployment

### Database — MongoDB Atlas
1. Create a free M0 cluster in MongoDB Atlas.
2. Add your database user and allow network access (`0.0.0.0/0` for Render free tier or Render egress IPs).
3. Copy the connection string into `MONGODB_URI`.

### Backend — Render
1. Push this repository to GitHub.
2. On Render, click **New → Blueprint** and select this repo (uses `render.yaml`), OR create a Web Service with Root Directory `backend`, Build Command `npm install --omit=dev`, Start Command `npm start`.
3. Configure environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<atlas-connection-string>`
   - `JWT_SECRET=<long-random-secret>`
   - `ADMIN_EMAIL=<your-admin-email>`
   - `ADMIN_PASSWORD=<strong-admin-password>`
   - `CORS_ORIGINS=https://<your-frontend>.vercel.app`
   - `GEMINI_API_KEY=<your-gemini-key>`
   - `GEMINI_MODEL=gemini-2.0-flash`
   - `SIMULATOR_INTERVAL_MS=3000`
   - `SIMULATOR_AUTO_START=true`

### Frontend — Vercel
1. Import the repo on Vercel and set **Root Directory** to `frontend`.
2. Framework preset: **Vite** (`frontend/vercel.json` handles SPA routing).
3. Set environment variables:
   - `VITE_API_URL=https://<your-backend>.onrender.com`
   - `VITE_WS_URL=wss://<your-backend>.onrender.com`
4. Deploy, then add the deployed Vercel domain to `CORS_ORIGINS` on Render.

---

## Security Notes
- Never commit `.env` files or expose `GEMINI_API_KEY`, `JWT_SECRET`, or `MONGODB_URI` to the frontend.
- Public signups always receive the `fan` role regardless of request payload.
- Admin accounts are seeded exclusively server-side via environment variables.
