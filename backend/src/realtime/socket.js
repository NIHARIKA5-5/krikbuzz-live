import { Server as SocketIOServer } from 'socket.io';
import { WebSocketServer, WebSocket } from 'ws';
import { Ball } from '../models/Ball.js';
import { env } from '../config/env.js';

let ioInstance = null;
let wssInstance = null;

// matchId -> Set<StreamClient>
const clientsByMatch = new Map();

function getClientSet(matchId) {
  if (!clientsByMatch.has(matchId)) {
    clientsByMatch.set(matchId, new Set());
  }
  return clientsByMatch.get(matchId);
}

export function formatBallEvent(ball, scoreboard = null) {
  const plainBall =
    typeof ball?.toJSON === 'function'
      ? ball.toJSON()
      : {
          ...ball,
          ...(ball?._id ? { id: String(ball._id) } : {}),
        };

  return {
    type: 'ball',
    matchId: plainBall.matchId,
    seq: plainBall.seq,
    innings: plainBall.innings,
    over: plainBall.over,
    ballInOver: plainBall.ballInOver,
    overLabel: plainBall.overLabel,
    legalBall: plainBall.legalBall,
    outcome: plainBall.outcome,
    totalRuns: plainBall.totalRuns,
    batterRuns: plainBall.batterRuns,
    extras: plainBall.extras,
    wicket: plainBall.wicket,
    batter: plainBall.batter,
    bowler: plainBall.bowler,
    commentary: plainBall.commentary,
    ball: plainBall,
    ...(scoreboard ? { scoreboard } : {}),
    timestamp: plainBall.timestamp || new Date().toISOString(),
  };
}

function parseSince(raw) {
  if (raw === undefined || raw === null || raw === '') return 0;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

function attachStreamClient({ matchId, sinceSeq, sendFn }) {
  const set = getClientSet(matchId);
  const client = {
    matchId,
    lastSentSeq: sinceSeq,
    replaying: true,
    buffer: [],
    closed: false,
    send(payload) {
      if (this.closed) return;
      if (payload.type === 'ball') {
        const seq = Number(payload.seq ?? payload.ball?.seq ?? 0);
        if (this.replaying) {
          this.buffer.push({ seq, payload });
          return;
        }
        if (seq <= this.lastSentSeq) return;
        this.lastSentSeq = seq;
      }
      sendFn(payload);
    },
    close() {
      this.closed = true;
      set.delete(this);
      if (set.size === 0) {
        clientsByMatch.delete(matchId);
      }
    },
  };

  // Register BEFORE querying DB so no live balls are missed during replay
  set.add(client);

  (async () => {
    try {
      const missed = await Ball.find({
        matchId,
        seq: { $gt: client.lastSentSeq },
      })
        .sort({ seq: 1 })
        .lean();

      for (const ball of missed) {
        if (client.closed) return;
        if (ball.seq > client.lastSentSeq) {
          client.lastSentSeq = ball.seq;
          sendFn(formatBallEvent(ball));
        }
      }

      // Drain buffered live events in ascending sequence order, skipping any duplicates
      client.buffer.sort((a, b) => a.seq - b.seq);
      for (const item of client.buffer) {
        if (client.closed) return;
        if (item.seq > client.lastSentSeq) {
          client.lastSentSeq = item.seq;
          sendFn(item.payload);
        }
      }
    } catch (err) {
      console.error(`[WS] Replay failed for match=${matchId}:`, err?.message);
    } finally {
      client.buffer = [];
      client.replaying = false;
    }
  })();

  return client;
}

export function broadcastToMatch(matchId, payload) {
  const set = clientsByMatch.get(matchId);
  if (!set || set.size === 0) return;

  for (const client of set) {
    try {
      client.send(payload);
    } catch {
      // Ignore individual broken socket sends
    }
  }
}

export function broadcastBall(matchId, ball, scoreboard = null) {
  const event = formatBallEvent(ball, scoreboard);
  broadcastToMatch(matchId, event);
  return event;
}

export function broadcastCommentaryUpdate(matchId, seq, commentary, source) {
  broadcastToMatch(matchId, {
    type: 'commentary_update',
    matchId,
    seq,
    commentary,
    commentarySource: source,
  });
}

export function broadcastChatMessage(matchId, chatMessage) {
  broadcastToMatch(matchId, {
    type: 'chat',
    matchId,
    message: chatMessage,
  });
}

export function broadcastLeaderboardUpdate(matchId, settledInfo, leaderboard) {
  broadcastToMatch(matchId, {
    type: 'leaderboard_update',
    matchId,
    settled: settledInfo,
    leaderboard,
  });
}

export function broadcastMatchStatus(matchId, status, extra = {}) {
  broadcastToMatch(matchId, {
    type: 'match_status',
    matchId,
    status,
    ...extra,
  });
}

export function broadcastInningsSummary(matchId, summary) {
  broadcastToMatch(matchId, {
    type: 'innings_summary',
    matchId,
    summary,
  });
}

export function getConnectedClientCount(matchId = null) {
  if (matchId) {
    return clientsByMatch.get(matchId)?.size || 0;
  }
  let total = 0;
  for (const set of clientsByMatch.values()) {
    total += set.size;
  }
  return total;
}

export function attachRealtimeServers(httpServer) {
  // 1. Socket.IO server (supports Socket.IO clients at /socket.io)
  ioInstance = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: env.corsOrigins.includes('*') ? true : env.corsOrigins,
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    const query = socket.handshake.query || {};
    const auth = socket.handshake.auth || {};
    const matchId = String(query.matchId || auth.matchId || 'demo').trim();
    const sinceSeq = parseSince(query.since ?? auth.since);

    const streamClient = attachStreamClient({
      matchId,
      sinceSeq,
      sendFn: (payload) => {
        if (payload.type === 'ball') {
          socket.emit('ball', payload);
        }
        socket.emit('message', payload);
      },
    });

    socket.on('disconnect', () => {
      streamClient.close();
    });
  });

  // 2. Native WebSocket server mounted at /ws?matchId=demo&since=<seq>
  wssInstance = new WebSocketServer({ noServer: true });

  // Heartbeat keeps WebSocket connections alive through cloud reverse proxies (Render, Cloudflare, etc.)
  const heartbeatTimer = setInterval(() => {
    if (!wssInstance) return;
    for (const ws of wssInstance.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        // ignore
      }
    }
  }, 25000);
  if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref();

  wssInstance.on('close', () => {
    clearInterval(heartbeatTimer);
  });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers['x-forwarded-host'] || request.headers.host || 'localhost';
      const url = new URL(request.url, `http://${host}`);
      const pathname = url.pathname.replace(/\/+$/, '') || '/';
      if (pathname === '/ws') {
        wssInstance.handleUpgrade(request, socket, head, (ws) => {
          wssInstance.emit('connection', ws, request, url);
        });
      }
      // Requests to /socket.io are handled automatically by Socket.IO's own upgrade listener
    } catch {
      socket.destroy();
    }
  });

  wssInstance.on('connection', (ws, _request, url) => {
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const matchId = (url.searchParams.get('matchId') || 'demo').trim();
    const sinceSeq = parseSince(url.searchParams.get('since'));

    const streamClient = attachStreamClient({
      matchId,
      sinceSeq,
      sendFn: (payload) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      },
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg?.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        }
      } catch {
        // Ignore non-JSON client frames
      }
    });

    ws.on('close', () => {
      streamClient.close();
    });

    ws.on('error', () => {
      streamClient.close();
    });
  });

  return { io: ioInstance, wss: wssInstance };
}

export async function closeRealtimeServers() {
  clientsByMatch.clear();
  if (wssInstance) {
    await new Promise((resolve) => wssInstance.close(() => resolve()));
    wssInstance = null;
  }
  if (ioInstance) {
    await new Promise((resolve) => ioInstance.close(() => resolve()));
    ioInstance = null;
  }
}
