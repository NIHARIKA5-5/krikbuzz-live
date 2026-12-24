import { useState, useEffect, useRef, useCallback } from 'react';
import { api, buildWsUrl } from '../api/client.js';

const OFFLINE_CACHE_KEY = 'krikbuzz_offline_snapshot_v1';

function saveOfflineSnapshot(matchId, match, balls) {
  try {
    localStorage.setItem(
      `${OFFLINE_CACHE_KEY}:${matchId}`,
      JSON.stringify({
        savedAt: new Date().toISOString(),
        match,
        balls: (balls || []).slice(-120),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

function loadOfflineSnapshot(matchId) {
  try {
    const raw = localStorage.getItem(`${OFFLINE_CACHE_KEY}:${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useMatchStream(matchId = 'demo') {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offlineCached, setOfflineCached] = useState(false);
  const [connectionState, setConnectionState] = useState('connecting'); // connecting | live | reconnecting | offline
  const [lastBallEvent, setLastBallEvent] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [wicketAlertsEnabled, setWicketAlertsEnabled] = useState(() => {
    try {
      return localStorage.getItem('krikbuzz_wicket_alerts') === 'true';
    } catch {
      return false;
    }
  });

  const lastSeqRef = useRef(0);
  const seenSeqRef = useRef(new Set());
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const unmountedRef = useRef(false);
  const wicketAlertsRef = useRef(wicketAlertsEnabled);
  const matchRef = useRef(match);
  const ballsRef = useRef(balls);

  useEffect(() => {
    wicketAlertsRef.current = wicketAlertsEnabled;
  }, [wicketAlertsEnabled]);

  useEffect(() => {
    matchRef.current = match;
    ballsRef.current = balls;
    if (match) {
      saveOfflineSnapshot(matchId, match, balls);
    }
  }, [matchId, match, balls]);

  const toggleWicketAlerts = useCallback(async () => {
    if (wicketAlertsEnabled) {
      setWicketAlertsEnabled(false);
      try {
        localStorage.setItem('krikbuzz_wicket_alerts', 'false');
      } catch {}
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    setWicketAlertsEnabled(true);
    try {
      localStorage.setItem('krikbuzz_wicket_alerts', 'true');
    } catch {}
  }, [wicketAlertsEnabled]);

  const notifyWicket = useCallback((ball) => {
    const label = `WICKET! ${ball.wicket?.playerOut || ball.batter} out (${ball.bowler}, ${ball.overLabel})`;
    setStatusBanner(label);
    setTimeout(() => {
      if (!unmountedRef.current) setStatusBanner((prev) => (prev === label ? '' : prev));
    }, 6500);

    if (
      wicketAlertsRef.current &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification('Krikbuzz Live — Wicket!', {
          body: label,
          icon: '/icon.svg',
          tag: `wicket-${ball.seq}`,
        });
      } catch {}
    }
  }, []);

  const refreshMatch = useCallback(async () => {
    try {
      const data = await api.getMatch(matchId);
      if (!unmountedRef.current) {
        setMatch(data.match);
        setOfflineCached(false);
        setError('');
      }
      return data.match;
    } catch (err) {
      if (!unmountedRef.current) {
        const cached = loadOfflineSnapshot(matchId);
        if (cached?.match) {
          setMatch(cached.match);
          setBalls(cached.balls || []);
          setOfflineCached(true);
          setConnectionState('offline');
        } else {
          setError(err.message || 'Failed to load match data.');
        }
      }
      return null;
    }
  }, [matchId]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const data = await api.getLeaderboard(matchId);
      if (!unmountedRef.current) {
        setLeaderboard(data.leaderboard || []);
      }
    } catch {}
  }, [matchId]);

  const refreshChat = useCallback(async () => {
    try {
      const data = await api.getChat(matchId);
      if (!unmountedRef.current) {
        setChatMessages(data.messages || []);
      }
    } catch {}
  }, [matchId]);

  useEffect(() => {
    unmountedRef.current = false;
    seenSeqRef.current = new Set();
    lastSeqRef.current = 0;
    setLoading(true);
    setError('');

    async function hydrate() {
      try {
        const [matchRes, ballsRes, lbRes, chatRes] = await Promise.all([
          api.getMatch(matchId),
          api.getBalls(matchId, 0),
          api.getLeaderboard(matchId).catch(() => ({ leaderboard: [] })),
          api.getChat(matchId).catch(() => ({ messages: [] })),
        ]);

        if (unmountedRef.current) return;

        setMatch(matchRes.match);
        setOfflineCached(false);
        const initialBalls = ballsRes.balls || [];
        for (const b of initialBalls) {
          seenSeqRef.current.add(b.seq);
          if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
        }
        setBalls(initialBalls);
        setLeaderboard(lbRes.leaderboard || []);
        setChatMessages(chatRes.messages || []);
        saveOfflineSnapshot(matchId, matchRes.match, initialBalls);
      } catch (err) {
        if (!unmountedRef.current) {
          const cached = loadOfflineSnapshot(matchId);
          if (cached?.match) {
            setMatch(cached.match);
            setBalls(cached.balls || []);
            setOfflineCached(true);
            setConnectionState('offline');
          } else {
            setError(err.message || 'Unable to connect to Krikbuzz Live server.');
          }
        }
      } finally {
        if (!unmountedRef.current) {
          setLoading(false);
        }
      }
    }

    hydrate().then(() => {
      if (!unmountedRef.current) {
        connectWebSocket();
      }
    });

    function connectWebSocket() {
      if (unmountedRef.current) return;
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
      }

      const url = buildWsUrl(matchId, lastSeqRef.current);
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!unmountedRef.current) {
          setConnectionState('live');
          setOfflineCached(false);
        }
      };

      ws.onmessage = (event) => {
        if (unmountedRef.current) return;
        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        if (payload.type === 'ball') {
          const incomingBall = payload.ball || payload;
          const seq = Number(incomingBall.seq);
          if (Number.isFinite(seq) && !seenSeqRef.current.has(seq)) {
            seenSeqRef.current.add(seq);
            if (seq > lastSeqRef.current) lastSeqRef.current = seq;

            setBalls((prev) => {
              const next = [...prev, incomingBall];
              next.sort((a, b) => a.seq - b.seq);
              return next;
            });
            setLastBallEvent({ seq, outcome: incomingBall.outcome, at: Date.now() });

            if (incomingBall.wicket?.fell) {
              notifyWicket(incomingBall);
            }

            if (payload.scoreboard) {
              setMatch((prev) =>
                prev
                  ? {
                      ...prev,
                      lastSeq: Math.max(prev.lastSeq || 0, seq),
                      scoreboard: payload.scoreboard,
                    }
                  : prev
              );
            } else {
              refreshMatch();
            }
          }
          return;
        }

        if (payload.type === 'commentary_update') {
          setBalls((prev) =>
            prev.map((b) =>
              b.seq === payload.seq
                ? {
                    ...b,
                    commentary: payload.commentary,
                    commentarySource: payload.commentarySource,
                  }
                : b
            )
          );
          return;
        }

        if (payload.type === 'innings_summary' && payload.summary) {
          setMatch((prev) =>
            prev ? { ...prev, lastInningsSummary: payload.summary } : prev
          );
          return;
        }

        if (payload.type === 'chat' && payload.message) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === payload.message.id)) return prev;
            return [...prev, payload.message].slice(-100);
          });
          return;
        }

        if (payload.type === 'leaderboard_update' && Array.isArray(payload.leaderboard)) {
          setLeaderboard(payload.leaderboard);
          return;
        }

        if (payload.type === 'match_status') {
          if (payload.message) {
            setStatusBanner(payload.message);
            setTimeout(() => {
              if (!unmountedRef.current) setStatusBanner('');
            }, 8000);
          }
          refreshMatch();
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
        reconnectTimerRef.current = setTimeout(connectWebSocket, 2000);
      };

      ws.onerror = () => {
        if (unmountedRef.current) return;
        setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
      };
    }

    const onOnline = () => connectWebSocket();
    const onOffline = () => setConnectionState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      unmountedRef.current = true;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
      }
    };
  }, [matchId, refreshMatch, notifyWicket]);

  return {
    match,
    balls,
    chatMessages,
    leaderboard,
    loading,
    error,
    offlineCached,
    connectionState,
    lastBallEvent,
    statusBanner,
    wicketAlertsEnabled,
    toggleWicketAlerts,
    refreshMatch,
    refreshLeaderboard,
    refreshChat,
  };
}
