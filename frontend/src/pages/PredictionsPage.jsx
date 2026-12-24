import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Target, Lock, CheckCircle2, Clock, Award } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBanner, EmptyState } from '../components/StateFeedback.jsx';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight / bowling over' },
  { id: '6-10', label: '6–10 runs', hint: 'Steady rotation' },
  { id: '11+', label: '11+ runs', hint: 'Big hitting over' },
];

export function PredictionsPage({ match, refreshLeaderboard }) {
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState(null);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const matchId = match?.matchId || 'demo';

  const loadMyPredictions = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.getPredictions(matchId);
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    loadMyPredictions();
  }, [loadMyPredictions, match?.scoreboard?.currentOver, match?.currentInnings]);

  const openOver = data?.openPredictionOver ?? match?.scoreboard?.openPredictionOver;
  const currentInnings = data?.currentInnings ?? match?.currentInnings ?? 1;
  const currentCycle = data?.currentCycle ?? match?.currentCycle ?? 1;

  const alreadyPredictedOpen = (data?.predictions || []).some(
    (p) =>
      p.cycle === currentCycle &&
      p.innings === currentInnings &&
      p.over === openOver
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!openOver) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await api.submitPrediction(matchId, {
        over: openOver,
        bucket: selectedBucket,
        innings: currentInnings,
      });
      setSuccess(`Prediction locked in: Over ${openOver} → ${selectedBucket} runs!`);
      await loadMyPredictions();
      refreshLeaderboard?.();
    } catch (err) {
      setError(err.message || 'Unable to submit prediction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <Target className="w-6 h-6 text-turf-400" />
            Over Run Predictions
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Predict total runs (including extras) before the over begins.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full bg-turf-500/15 border border-turf-500/30 px-3 py-1 text-turf-300 font-semibold">
            Exact: +10 pts
          </span>
          <span className="rounded-full bg-gold-500/15 border border-gold-400/30 px-3 py-1 text-gold-300 font-semibold">
            Adjacent: +3 pts
          </span>
        </div>
      </div>

      {!isAuthenticated ? (
        <EmptyState
          icon={Lock}
          title="Sign in to make predictions"
          description="Create a free fan account or sign in to submit over predictions and compete on the live leaderboard."
          action={
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="rounded-xl bg-turf-500 hover:bg-turf-400 text-pitch-950 font-semibold px-5 py-2 text-sm shadow-glow"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 text-white font-medium px-5 py-2 text-sm"
              >
                Sign up
              </Link>
            </div>
          }
        />
      ) : (
        <>
          <ErrorBanner message={error} />
          {success && (
            <div className="rounded-xl border border-turf-500/40 bg-turf-500/10 px-4 py-3 text-sm text-turf-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {success}
            </div>
          )}

          {/* Active Prediction Form */}
          <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                  Innings {currentInnings} • Live Over {match?.scoreboard?.currentOver ?? 1}
                </p>
                <h2 className="font-display text-xl font-bold text-white mt-0.5">
                  {openOver
                    ? `Predict Over ${openOver}`
                    : 'All overs in this innings have started'}
                </h2>
              </div>
              {alreadyPredictedOpen && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-turf-500/15 border border-turf-500/40 px-3 py-1 text-xs font-semibold text-turf-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Submitted for Over {openOver}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!openOver || alreadyPredictedOpen}
                    onClick={() => setSelectedBucket(b.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'bg-turf-500/15 border-turf-400 shadow-glow'
                        : 'bg-pitch-950/70 border-pitch-700 hover:border-pitch-600'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    <p className="font-display text-lg font-bold text-white">{b.label}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{b.hint}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                Locks automatically the instant the first ball of Over {openOver || '—'} is bowled.
              </p>
              <button
                type="submit"
                disabled={!openOver || alreadyPredictedOpen || submitting}
                className="rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-50 disabled:cursor-not-allowed text-pitch-950 font-semibold px-6 py-2.5 text-sm shadow-glow transition"
              >
                {submitting
                  ? 'Submitting...'
                  : alreadyPredictedOpen
                  ? 'Prediction Saved'
                  : openOver
                  ? `Lock Prediction (${selectedBucket})`
                  : 'Closed'}
              </button>
            </div>
          </form>

          {/* Prediction History */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">Your Predictions</h2>
            {(data?.predictions || []).length === 0 ? (
              <p className="text-sm text-slate-400 py-4">
                You haven&apos;t submitted any predictions yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-pitch-700/60 text-left text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3">Innings / Over</th>
                      <th className="py-2 px-2">Your Pick</th>
                      <th className="py-2 px-2">Actual</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 pl-2 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pitch-700/40">
                    {data.predictions.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono text-slate-200">
                          INN {p.innings} • OV {p.over}
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-white">{p.bucket}</td>
                        <td className="py-2.5 px-2 text-slate-300 font-mono">
                          {p.settled ? `${p.actualRuns} (${p.actualBucket})` : '—'}
                        </td>
                        <td className="py-2.5 px-2">
                          {p.settled ? (
                            <span className="inline-flex items-center gap-1 text-xs text-turf-400 font-medium">
                              <Award className="w-3.5 h-3.5" />
                              Settled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-gold-400 font-medium">
                              <Clock className="w-3.5 h-3.5" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-2.5 pl-2 text-right font-mono font-bold ${
                            p.points === 10
                              ? 'text-turf-400'
                              : p.points === 3
                              ? 'text-gold-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {p.settled ? `+${p.points}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
