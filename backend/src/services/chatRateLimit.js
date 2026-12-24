const WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 5;

const buckets = new Map();

export function checkChatRateLimit(matchId, userId, now = Date.now()) {
  const key = `${matchId}:${userId}`;
  const existing = buckets.get(key) || [];

  // Keep only timestamps within the last 10 seconds
  const recent = existing.filter((ts) => now - ts < WINDOW_MS);

  if (recent.length >= MAX_MESSAGES_PER_WINDOW) {
    buckets.set(key, recent);
    const oldest = recent[0];
    const retryAfterMs = Math.max(100, WINDOW_MS - (now - oldest));
    return {
      allowed: false,
      remaining: 0,
      limit: MAX_MESSAGES_PER_WINDOW,
      windowMs: WINDOW_MS,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  buckets.set(key, recent);

  return {
    allowed: true,
    remaining: MAX_MESSAGES_PER_WINDOW - recent.length,
    limit: MAX_MESSAGES_PER_WINDOW,
    windowMs: WINDOW_MS,
    retryAfterSeconds: 0,
  };
}

export function resetChatRateLimits() {
  buckets.clear();
}
