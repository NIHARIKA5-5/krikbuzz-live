import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Trophy,
  Target,
  Sparkles,
  MessageSquareText,
  MessagesSquare,
  Send,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Scoreboard } from '../components/Scoreboard.jsx';
import { BallBadge } from '../components/BallBadge.jsx';
import { LoadingCard, ErrorBanner, EmptyState } from '../components/StateFeedback.jsx';

export function LiveMatchPage({
  match,
  balls,
  chatMessages = [],
  leaderboard,
  loading,
  error,
  connectionState,
  lastBallEvent,
  refreshMatch,
  refreshLeaderboard,
}) {
  const { isAuthenticated } = useAuth();
  const [scoreTab, setScoreTab] = useState('batting');
  const [quickBucket, setQuickBucket] = useState('6-10');
  const [predBusy, setPredBusy] = useState(false);
  const [predMsg, setPredMsg] = useState('');
  const [predErr, setPredErr] = useState('');

  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatErr, setChatErr] = useState('');

  if (loading && !match) {
    return (
      <div className="space-y-6">
        <LoadingCard lines={5} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LoadingCard lines={4} />
          <LoadingCard lines={4} />
        </div>
      </div>
    );
  }

  if (error && !match) {
    return <ErrorBanner message={error} onRetry={refreshMatch} />;
  }

  if (!match) {
    return (
      <EmptyState
        title="No live match found"
        description="Make sure the backend server is running and the demo match has been seeded."
      />
    );
  }

  const sb = match.scoreboard || {};
  const latestCommentary = [...balls].reverse().slice(0, 6);
  const recentChat = chatMessages.slice(-6);
  const top3 = leaderboard.slice(0, 3);
  const extras = sb.extras || { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
  const openOver = sb.openPredictionOver;

  const handleQuickPredict = async (e) => {
    e.preventDefault();
    if (!openOver) return;
    setPredErr('');
    setPredMsg('');
    setPredBusy(true);
    try {
      await api.submitPrediction(match.matchId || 'demo', {
        over: openOver,
        bucket: quickBucket,
        innings: match.currentInnings || 1,
      });
      setPredMsg(`Locked Over ${openOver}: ${quickBucket} runs`);
      refreshLeaderboard?.();
    } catch (err) {
      setPredErr(err.message || 'Unable to submit prediction.');
    } finally {
      setPredBusy(false);
    }
  };

  const handleQuickChat = async (e) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    setChatErr('');
    setChatBusy(true);
    try {
      await api.sendChat(match.matchId || 'demo', text);
      setChatDraft('');
    } catch (err) {
      setChatErr(err.message || 'Unable to send message.');
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={refreshMatch} />}

      <Scoreboard
        match={match}
        lastBallEvent={lastBallEvent}
        connectionState={connectionState}
      />

      {match.lastInningsSummary && (
        <section
          aria-label="AI Innings Summary"
          className="glass-panel rounded-2xl p-5 border border-purple-400/35 space-y-2.5 animate-slide-in"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <h2 className="font-display text-base font-bold text-white">
                AI Innings {match.lastInningsSummary.innings} Summary —{' '}
                {match.lastInningsSummary.headline}
              </h2>
            </div>
            <span className="text-[11px] font-mono text-purple-300 bg-purple-500/15 border border-purple-400/30 rounded-full px-2.5 py-0.5">
              3 Highlights
            </span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs text-slate-300">
            {(match.lastInningsSummary.highlights || []).map((hl, idx) => (
              <li
                key={idx}
                className="rounded-xl bg-pitch-950/70 border border-pitch-700/60 px-3.5 py-2.5 leading-relaxed"
              >
                <span className="text-turf-400 font-bold mr-1.5">{idx + 1}.</span>
                {hl}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Quick Action Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link
          to="/predictions"
          className="glass-panel rounded-2xl p-4 hover:border-turf-500/40 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <Target className="w-5 h-5 text-turf-400" />
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-turf-400 group-hover:translate-x-0.5 transition" />
          </div>
          <p className="text-sm font-semibold text-white">Predict Over {sb.openPredictionOver || '—'}</p>
          <p className="text-xs text-slate-400 mt-0.5">Win 10 pts exact</p>
        </Link>

        <Link
          to="/commentary"
          className="glass-panel rounded-2xl p-4 hover:border-blue-500/40 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <MessageSquareText className="w-5 h-5 text-blue-400" />
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition" />
          </div>
          <p className="text-sm font-semibold text-white">Ball-by-Ball</p>
          <p className="text-xs text-slate-400 mt-0.5">{balls.length} deliveries logged</p>
        </Link>

        <Link
          to="/ask"
          className="glass-panel rounded-2xl p-4 hover:border-purple-500/40 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-purple-400 group-hover:translate-x-0.5 transition" />
          </div>
          <p className="text-sm font-semibold text-white">Ask The Match</p>
          <p className="text-xs text-slate-400 mt-0.5">Grounded AI stats</p>
        </Link>

        <Link
          to="/leaderboard"
          className="glass-panel rounded-2xl p-4 hover:border-gold-400/40 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <Trophy className="w-5 h-5 text-gold-400" />
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-gold-400 group-hover:translate-x-0.5 transition" />
          </div>
          <p className="text-sm font-semibold text-white">Leaderboard</p>
          <p className="text-xs text-slate-400 mt-0.5">{leaderboard.length} fans ranked</p>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Full Scorecard (Batting / Bowling / Over Breakdown) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-white">Innings Scorecard</h2>
              <div className="inline-flex rounded-xl bg-pitch-950 p-1 border border-pitch-700/70">
                {['batting', 'bowling', 'overs'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setScoreTab(tab)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                      scoreTab === tab
                        ? 'bg-turf-500 text-pitch-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {scoreTab === 'batting' && (
              <div className="overflow-x-auto">
                {(sb.batters || []).length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    Batting figures appear once the first ball is bowled.
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-pitch-700/60 text-left text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2 pr-3">Batter</th>
                        <th className="py-2 px-2 text-right">R</th>
                        <th className="py-2 px-2 text-right">B</th>
                        <th className="py-2 px-2 text-right hidden sm:table-cell">4s</th>
                        <th className="py-2 px-2 text-right hidden sm:table-cell">6s</th>
                        <th className="py-2 pl-2 text-right">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pitch-700/40">
                      {sb.batters.map((b) => (
                        <tr key={b.name} className="hover:bg-pitch-800/40 transition">
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-slate-100">
                              {b.name}
                              {!b.out && <span className="ml-1 text-turf-400">*</span>}
                            </div>
                            <div className="text-[11px] text-slate-400">{b.dismissal}</div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-bold text-white tabular-nums">
                            {b.runs}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                            {b.balls}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-slate-300 hidden sm:table-cell tabular-nums">
                            {b.fours}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-slate-300 hidden sm:table-cell tabular-nums">
                            {b.sixes}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono text-slate-300 tabular-nums">
                            {Number(b.strikeRate || 0).toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="mt-3 pt-3 border-t border-pitch-700/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Extras: <strong className="text-slate-200">{extras.total}</strong> (WD{' '}
                    {extras.wides}, NB {extras.noBalls}, B {extras.byes}, LB {extras.legByes})
                  </span>
                  <span>
                    Total: <strong className="text-white">{sb.runs}/{sb.wickets}</strong> ({sb.overs} ov)
                  </span>
                </div>
              </div>
            )}

            {scoreTab === 'bowling' && (
              <div className="overflow-x-auto">
                {(sb.bowlers || []).length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    Bowling figures appear once the first ball is bowled.
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-pitch-700/60 text-left text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2 pr-3">Bowler</th>
                        <th className="py-2 px-2 text-right">O</th>
                        <th className="py-2 px-2 text-right">R</th>
                        <th className="py-2 px-2 text-right">W</th>
                        <th className="py-2 pl-2 text-right">Econ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pitch-700/40">
                      {sb.bowlers.map((b) => (
                        <tr key={b.name} className="hover:bg-pitch-800/40 transition">
                          <td className="py-2.5 pr-3 font-medium text-slate-100">{b.name}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                            {b.overs}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                            {b.runs}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-bold text-turf-400 tabular-nums">
                            {b.wickets}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono text-slate-300 tabular-nums">
                            {Number(b.economy || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {scoreTab === 'overs' && (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {(sb.overSummaries || []).length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No overs bowled yet.</p>
                ) : (
                  [...sb.overSummaries].reverse().map((ov) => (
                    <div
                      key={ov.over}
                      className="rounded-xl bg-pitch-950/70 border border-pitch-700/60 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-slate-200 w-12">
                          OV {ov.over}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {ov.balls.map((b) => (
                            <BallBadge key={b.seq} outcome={b.outcome} size="sm" />
                          ))}
                        </div>
                      </div>
                      <div className="text-xs font-mono text-slate-300 shrink-0">
                        <strong className="text-white">{ov.runs}</strong> runs •{' '}
                        <span className="text-turf-400">{ov.bucket}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Interactive Live Prediction Widget */}
          <section aria-label="Quick Over Prediction" className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-turf-400" />
                {openOver ? `Quick Predict: Over ${openOver}` : 'Over Predictions'}
              </h2>
              <Link to="/predictions" className="text-xs font-semibold text-turf-400 hover:text-turf-300">
                Full view
              </Link>
            </div>

            {!isAuthenticated ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-pitch-950/60 border border-pitch-700/60 px-4 py-3 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  Sign in to predict Over {openOver || '—'} runs (10 pts exact / 3 pts close).
                </span>
                <Link
                  to="/login"
                  className="rounded-lg bg-turf-500 hover:bg-turf-400 text-pitch-950 font-semibold px-3 py-1.5"
                >
                  Sign in
                </Link>
              </div>
            ) : (
              <form onSubmit={handleQuickPredict} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {['0-5', '6-10', '11+'].map((bucket) => (
                    <button
                      key={bucket}
                      type="button"
                      disabled={!openOver || predBusy}
                      onClick={() => setQuickBucket(bucket)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        quickBucket === bucket
                          ? 'bg-turf-500/20 border-turf-400 text-turf-300'
                          : 'bg-pitch-950/70 border-pitch-700 text-slate-300 hover:border-pitch-600'
                      } disabled:opacity-50`}
                    >
                      {bucket} runs
                    </button>
                  ))}
                </div>
                {predErr && (
                  <p role="alert" className="text-xs text-crimson-300">
                    {predErr}
                  </p>
                )}
                {predMsg && (
                  <p className="text-xs text-turf-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {predMsg}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={!openOver || predBusy}
                  className="w-full rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-50 text-pitch-950 font-semibold py-2 text-xs shadow-glow transition"
                >
                  {predBusy
                    ? 'Locking...'
                    : openOver
                    ? `Lock Over ${openOver} Prediction (${quickBucket})`
                    : 'No open over'}
                </button>
              </form>
            )}
          </section>
        </div>

        {/* Right column: Latest Commentary + Live Fan Chat + Top Leaderboard */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Latest Commentary</h2>
              <Link
                to="/commentary"
                className="text-xs font-semibold text-turf-400 hover:text-turf-300"
              >
                View all
              </Link>
            </div>
            {latestCommentary.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Waiting for live deliveries...</p>
            ) : (
              <div className="space-y-2.5">
                {latestCommentary.map((b) => (
                  <div
                    key={b.seq}
                    className="flex items-start gap-3 rounded-xl bg-pitch-950/60 border border-pitch-700/50 p-3 animate-slide-in"
                  >
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <span className="font-mono text-[11px] font-bold text-slate-300">
                        {b.overLabel}
                      </span>
                      <BallBadge outcome={b.outcome} size="sm" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-200">
                        {b.bowler} to {b.batter}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                        {b.commentary || 'Generating AI commentary...'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Live Fan Chat Widget */}
          <section aria-label="Live Fan Chat Preview" className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <MessagesSquare className="w-4 h-4 text-turf-400" />
                Live Fan Chat
              </h2>
              <Link to="/chat" className="text-xs font-semibold text-turf-400 hover:text-turf-300">
                Open room
              </Link>
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {recentChat.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No messages yet — share your match reaction!
                </p>
              ) : (
                recentChat.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-pitch-950/60 border border-pitch-700/50 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-turf-400 mr-1.5">{m.userName}:</span>
                    <span className="text-slate-200">{m.message || m.text}</span>
                  </div>
                ))
              )}
            </div>

            {chatErr && (
              <p role="alert" className="text-xs text-crimson-300">
                {chatErr}
              </p>
            )}

            {isAuthenticated ? (
              <form onSubmit={handleQuickChat} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Say something in fan chat..."
                  aria-label="Quick fan chat message"
                  className="flex-1 rounded-xl bg-pitch-950 border border-pitch-700 focus:border-turf-400 px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={chatBusy || !chatDraft.trim()}
                  aria-label="Send quick chat message"
                  className="rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-50 text-pitch-950 p-2 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <Link
                to="/login"
                className="block text-center rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 py-2 text-xs font-medium text-slate-200"
              >
                Sign in to join fan chat
              </Link>
            )}
          </section>

          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Top Predictors</h2>
              <Link
                to="/leaderboard"
                className="text-xs font-semibold text-turf-400 hover:text-turf-300"
              >
                Full board
              </Link>
            </div>
            {top3.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">
                No predictions yet. Be the first to predict an over!
              </p>
            ) : (
              <div className="space-y-2">
                {top3.map((row) => (
                  <div
                    key={row.userId}
                    className="flex items-center justify-between rounded-xl bg-pitch-950/60 border border-pitch-700/50 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          row.rank === 1
                            ? 'bg-gold-500/20 text-gold-400'
                            : row.rank === 2
                            ? 'bg-slate-400/20 text-slate-200'
                            : 'bg-orange-500/20 text-orange-300'
                        }`}
                      >
                        {row.rank}
                      </span>
                      <span className="text-sm font-medium text-slate-100">{row.userName}</span>
                    </div>
                    <span className="font-mono text-sm font-bold text-turf-400">
                      {row.totalPoints} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
