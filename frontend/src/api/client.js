const RAW_API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const RAW_WS_URL = (import.meta.env.VITE_WS_URL || '').replace(/\/+$/, '');

export const API_BASE = RAW_API_URL ? `${RAW_API_URL}/api` : '/api';

export function buildWsUrl(matchId = 'demo', since = 0) {
  if (RAW_WS_URL) {
    return `${RAW_WS_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
  }
  if (RAW_API_URL) {
    const wsProto = RAW_API_URL.startsWith('https') ? 'wss' : 'ws';
    const host = RAW_API_URL.replace(/^https?:\/\//, '');
    return `${wsProto}://${host}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
}

const TOKEN_KEY = 'krikbuzz_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || 'Unexpected response format.' };
  }

  if (!res.ok) {
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`, data);
  }
  return data;
}

export const api = {
  health: () => request('/health'),

  signup: (payload) =>
    request('/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),

  getMatches: () => request('/matches'),
  getRealMatches: () => request('/matches/real'),
  getUpcomingMatches: () => request('/matches/upcoming'),
  getMatch: (id = 'demo') => request(`/matches/${encodeURIComponent(id)}`),
  getBalls: (id = 'demo', since = 0) =>
    request(`/matches/${encodeURIComponent(id)}/balls?since=${encodeURIComponent(since)}`),

  getPredictions: (id = 'demo') =>
    request(`/matches/${encodeURIComponent(id)}/predictions`),
  submitPrediction: (id = 'demo', payload) =>
    request(`/matches/${encodeURIComponent(id)}/predictions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getLeaderboard: (id = 'demo') =>
    request(`/matches/${encodeURIComponent(id)}/leaderboard`),

  getChat: (id = 'demo') => request(`/matches/${encodeURIComponent(id)}/chat`),
  sendChat: (id = 'demo', text) =>
    request(`/matches/${encodeURIComponent(id)}/chat`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  askMatch: (id = 'demo', question) =>
    request(`/matches/${encodeURIComponent(id)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  simulateBall: (id = 'demo', payload = {}) =>
    request(`/matches/${encodeURIComponent(id)}/simulate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  controlSimulator: (id = 'demo', action) =>
    request(`/matches/${encodeURIComponent(id)}/simulator/control`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
};
