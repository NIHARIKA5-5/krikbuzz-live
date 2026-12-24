import React, { useEffect, useState } from 'react';
import { Radio, Zap, Flame, Target, Shield } from 'lucide-react';
import { BallBadge } from './BallBadge.jsx';

export function Scoreboard({ match, lastBallEvent, connectionState }) {
  const [popping, setPopping] = useState(false);

  useEffect(() => {
    if (!lastBallEvent) return;
    setPopping(true);
    const t = setTimeout(() => setPopping(false), 600);
    return () => clearTimeout(t);
  }, [lastBallEvent]);

  if (!match) return null;
  const sb = match.scoreboard || {};
  const recent = sb.recentBalls || [];
  const lastOutcome = sb.lastBall?.outcome || '';

  return (
    <section
      aria-label="Live Cricket Scoreboard"
      className="relative overflow-hidden rounded-3xl border border-pitch-700/70 bg-gradient-to-br from-pitch-850 via-pitch-900 to-pitch-950 p-5 sm:p-7 shadow-card"
    >
      {/* Subtle accent glow based on last delivery outcome */}
      <div
        className={`pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl transition-colors duration-500 ${
          lastOutcome === 'W'
            ? 'bg-crimson-500/20'
            : lastOutcome === '6' || lastOutcome === 'NB+6'
            ? 'bg-purple-500/20'
            : lastOutcome === '4' || lastOutcome === 'NB+4'
            ? 'bg-turf-500/20'
            : 'bg-turf-500/10'
        }`}
      />

      {/* Top row: Series + LIVE pill + Stream indicator */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson-500/15 border border-crimson-500/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-crimson-400">
            <span className="h-2 w-2 rounded-full bg-crimson-500 animate-pulse-live" />
            {match.status === 'completed' ? 'FINAL' : 'LIVE'}
          </span>
          <span className="text-xs font-medium text-slate-400">{match.series}</span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400 hidden sm:inline">{match.venue}</span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border font-medium ${
              connectionState === 'live'
                ? 'bg-turf-500/10 text-turf-400 border-turf-500/30'
                : 'bg-gold-500/10 text-gold-400 border-gold-500/30'
            }`}
          >
            <Radio className="w-3 h-3" />
            {connectionState === 'live' ? 'WS Connected' : 'Reconnecting...'}
          </span>
        </div>
      </div>

      {/* Main score display */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
              {match.title}
            </h1>
            <span className="rounded-md bg-pitch-800 border border-pitch-700 px-2 py-0.5 text-[11px] font-mono text-slate-300">
              INN {match.currentInnings}/2
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-4 pt-1">
            <span className="text-sm sm:text-base font-semibold uppercase tracking-wide text-turf-400">
              {sb.battingTeam}
            </span>
            <div
              className={`font-display text-5xl sm:text-6xl font-bold tracking-tight text-white tabular-nums transition-transform ${
                popping ? 'animate-score-pop text-turf-400' : ''
              }`}
            >
              {sb.runs ?? 0}
              <span className="text-slate-500">/</span>
              {sb.wickets ?? 0}
            </div>
            <div className="font-mono text-lg sm:text-xl text-slate-300 tabular-nums">
              ({sb.overs || '0.0'}{' '}
              <span className="text-sm text-slate-500">/ {match.totalOvers} ov</span>)
            </div>
          </div>

          {/* Sub metrics strip */}
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs sm:text-sm">
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-800/80 border border-pitch-700/70 px-3 py-1.5">
              <Zap className="w-3.5 h-3.5 text-turf-400" />
              <span className="text-slate-400">CRR</span>
              <span className="font-mono font-bold text-white tabular-nums">
                {Number(sb.runRate || 0).toFixed(2)}
              </span>
            </div>

            {sb.target !== null && (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-gold-500/10 border border-gold-500/30 px-3 py-1.5 text-gold-300">
                <Target className="w-3.5 h-3.5 text-gold-400" />
                <span>
                  Target <strong>{sb.target}</strong> • Need{' '}
                  <strong>{sb.requiredRuns}</strong> off{' '}
                  <strong>{sb.ballsRemaining}</strong> (RRR{' '}
                  <strong className="font-mono">{Number(sb.requiredRunRate || 0).toFixed(2)}</strong>)
                </span>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-800/80 border border-pitch-700/70 px-3 py-1.5">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-slate-400">Partnership</span>
              <span className="font-mono font-semibold text-white">
                {sb.partnership?.runs ?? 0} ({sb.partnership?.balls ?? 0})
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-800/80 border border-pitch-700/70 px-3 py-1.5">
              <Shield className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-slate-400">4s/6s</span>
              <span className="font-mono font-semibold text-white">
                {sb.fours ?? 0} / {sb.sixes ?? 0}
              </span>
            </div>
          </div>

          {/* Innings 1 summary pill during chase */}
          {match.currentInnings === 2 && match.innings1 && (
            <p className="text-xs text-slate-400 pt-1">
              1st Innings: <span className="text-slate-200 font-medium">{match.innings1.battingTeam}</span>{' '}
              {match.innings1.runs}/{match.innings1.wickets} ({match.innings1.overs} ov)
            </p>
          )}
        </div>

        {/* Right panel: Active batters + bowler */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
          <div className="rounded-2xl bg-pitch-950/75 border border-pitch-700/60 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              At The Crease
            </p>
            {(sb.currentBatters || []).length === 0 ? (
              <p className="text-xs text-slate-500">Waiting for first delivery...</p>
            ) : (
              <div className="space-y-1.5">
                {sb.currentBatters.map((b, i) => (
                  <div key={b.name} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-100 truncate pr-2">
                      {b.name}
                      {sb.lastBall?.batter === b.name && (
                        <span className="ml-1 text-turf-400 font-bold">*</span>
                      )}
                      {i === 0 && !sb.lastBall && <span className="ml-1 text-turf-400">*</span>}
                    </span>
                    <span className="font-mono text-xs sm:text-sm text-white shrink-0 tabular-nums">
                      <strong>{b.runs}</strong>
                      <span className="text-slate-400"> ({b.balls})</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-pitch-950/75 border border-pitch-700/60 p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Bowling
              </p>
              <p className="text-sm font-medium text-slate-100 mt-0.5">
                {sb.currentBowler || '—'}
              </p>
            </div>
            {sb.currentBowler &&
              (() => {
                const b = (sb.bowlers || []).find((x) => x.name === sb.currentBowler);
                if (!b) return null;
                return (
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-white">
                      {b.wickets}/{b.runs}
                    </p>
                    <p className="text-xs text-slate-400">
                      {b.overs} ov • Econ {b.economy}
                    </p>
                  </div>
                );
              })()}
          </div>
        </div>
      </div>

      {/* Bottom strip: Recent 12 balls ticker */}
      <div className="relative mt-5 pt-4 border-t border-pitch-700/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            Recent
          </span>
          {recent.length === 0 ? (
            <span className="text-xs text-slate-500">No deliveries bowled yet</span>
          ) : (
            recent.map((ball) => (
              <div key={ball.seq} className="flex flex-col items-center gap-0.5 shrink-0">
                <BallBadge outcome={ball.outcome} size="sm" />
                <span className="text-[9px] font-mono text-slate-500">{ball.overLabel}</span>
              </div>
            ))
          )}
        </div>

        <span className="text-[11px] font-mono text-slate-500 shrink-0">
          SEQ #{match.lastSeq ?? 0}
        </span>
      </div>
    </section>
  );
}
