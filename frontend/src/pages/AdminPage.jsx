import React, { useState } from 'react';
import { ShieldCheck, Play, Pause, Zap, Radio, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BallBadge } from '../components/BallBadge.jsx';
import { ErrorBanner, EmptyState } from '../components/StateFeedback.jsx';

const OUTCOMES = [
  { id: '', label: 'Random' },
  { id: '0', label: 'Dot (0)' },
  { id: '1', label: '1 Run' },
  { id: '2', label: '2 Runs' },
  { id: '4', label: 'FOUR (4)' },
  { id: '6', label: 'SIX (6)' },
  { id: 'W', label: 'WICKET (W)' },
  { id: 'WD', label: 'Wide (WD)' },
  { id: 'NB', label: 'No Ball (NB)' },
  { id: 'LB1', label: 'Leg Bye' },
];

export function AdminPage({ match, balls, refreshMatch }) {
  const { isAdmin } = useAuth();
  const [outcome, setOutcome] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const matchId = match?.matchId || 'demo';

  if (!isAdmin) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Admin access required"
        description="Sign in with an administrator account to control the match simulator and trigger manual deliveries."
      />
    );
  }

  const handleSimulate = async (count = 1) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const payload = {
        count,
        ...(outcome ? { outcome } : {}),
      };
      const res = await api.simulateBall(matchId, payload);
      setNotice(
        `Simulated ${res.simulatedCount} delivery${res.simulatedCount > 1 ? 's' : ''} — latest seq #${res.ball.seq} (${res.ball.outcome})`
      );
      await refreshMatch();
    } catch (err) {
      setError(err.message || 'Simulation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleControl = async (action) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await api.controlSimulator(matchId, action);
      setNotice(`Auto-simulator ${res.simulatorEnabled ? 'resumed' : 'paused'}.`);
      await refreshMatch();
    } catch (err) {
      setError(err.message || 'Failed to update simulator state.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-gold-400" />
          Admin Match Control
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Server-verified admin controls for the live <code className="text-turf-400">{matchId}</code> match simulator.
        </p>
      </div>

      <ErrorBanner message={error} />
      {notice && (
        <div className="rounded-xl border border-turf-500/40 bg-turf-500/10 px-4 py-3 text-sm text-turf-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Simulator Status</p>
          <p className="font-display text-xl font-bold text-white mt-1 flex items-center gap-2">
            <Radio
              className={`w-4 h-4 ${match?.simulatorEnabled ? 'text-turf-400' : 'text-gold-400'}`}
            />
            {match?.simulatorEnabled ? 'Running' : 'Paused'}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Latest Sequence</p>
          <p className="font-mono text-xl font-bold text-turf-400 mt-1">
            #{match?.lastSeq ?? 0}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Current Score</p>
          <p className="font-mono text-xl font-bold text-white mt-1">
            {match?.scoreboard?.runs ?? 0}/{match?.scoreboard?.wickets ?? 0} ({match?.scoreboard?.overs || '0.0'})
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-xs text-slate-400">Connected Fans</p>
          <p className="font-mono text-xl font-bold text-white mt-1">
            {match?.connectedFans ?? 0}
          </p>
        </div>
      </div>

      {/* Auto-simulator toggle */}
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Auto Simulator Loop</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Automatically emits one realistic delivery every 3 seconds when active.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleControl('start')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-50 text-pitch-950 font-semibold px-4 py-2 text-sm shadow-glow"
          >
            <Play className="w-4 h-4" />
            Resume
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleControl('pause')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 disabled:opacity-50 text-slate-200 font-semibold px-4 py-2 text-sm"
          >
            <Pause className="w-4 h-4" />
            Pause
          </button>
        </div>
      </div>

      {/* Manual Ball Trigger */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Manual Delivery Trigger</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Calls <code className="text-turf-400">POST /api/matches/{matchId}/simulate</code> with your admin JWT.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {OUTCOMES.map((o) => (
            <button
              key={o.id || 'random'}
              type="button"
              onClick={() => setOutcome(o.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                outcome === o.id
                  ? 'bg-gold-500/20 border-gold-400 text-gold-300'
                  : 'bg-pitch-950 border-pitch-700 text-slate-300 hover:border-pitch-600'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSimulate(1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-50 text-pitch-950 font-semibold px-5 py-2.5 text-sm shadow-glow"
          >
            <Zap className="w-4 h-4" />
            Simulate 1 Ball
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSimulate(6)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 disabled:opacity-50 text-white font-semibold px-5 py-2.5 text-sm"
          >
            Simulate 6 Balls
          </button>
        </div>
      </div>

      {/* Audit Log */}
      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-lg font-bold text-white">Recent Sequence Log</h2>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {[...balls]
            .reverse()
            .slice(0, 15)
            .map((b) => (
              <div
                key={b.seq}
                className="flex items-center justify-between gap-3 rounded-xl bg-pitch-950/70 border border-pitch-700/50 px-3.5 py-2 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-slate-400 w-10">#{b.seq}</span>
                  <span className="font-mono text-slate-200 w-8">{b.overLabel}</span>
                  <BallBadge outcome={b.outcome} size="sm" />
                  <span className="text-slate-300 truncate">
                    {b.bowler} → {b.batter}
                  </span>
                </div>
                <span className="font-mono text-slate-400 shrink-0">
                  {b.totalRuns}r • {b.commentarySource}
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
