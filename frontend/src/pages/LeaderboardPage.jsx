import React from 'react';
import { Trophy, Medal, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, LoadingCard } from '../components/StateFeedback.jsx';

export function LeaderboardPage({ leaderboard, loading, refreshLeaderboard }) {
  const { user } = useAuth();

  if (loading && leaderboard.length === 0) {
    return <LoadingCard lines={6} />;
  }

  const podium = leaderboard.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-gold-400" />
            Prediction Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Updates automatically as each over settles (10 pts exact, 3 pts adjacent).
          </p>
        </div>

        <button
          type="button"
          onClick={refreshLeaderboard}
          className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 px-3.5 py-2 text-xs font-semibold text-slate-200 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {leaderboard.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Leaderboard is wide open"
          description="Submit an over prediction to claim the #1 spot on the Krikbuzz Live leaderboard."
        />
      ) : (
        <>
          {/* Top 3 Podium */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {podium.map((entry) => {
              const isGold = entry.rank === 1;
              const isSilver = entry.rank === 2;
              return (
                <div
                  key={entry.userId}
                  className={`glass-panel rounded-2xl p-5 text-center space-y-2 border ${
                    isGold
                      ? 'border-gold-400/50 shadow-glow-gold'
                      : isSilver
                      ? 'border-slate-400/40'
                      : 'border-orange-400/40'
                  }`}
                >
                  <div
                    className={`mx-auto w-11 h-11 rounded-full flex items-center justify-center ${
                      isGold
                        ? 'bg-gold-500/20 text-gold-400'
                        : isSilver
                        ? 'bg-slate-400/20 text-slate-200'
                        : 'bg-orange-500/20 text-orange-300'
                    }`}
                  >
                    {isGold ? <Trophy className="w-5 h-5" /> : <Medal className="w-5 h-5" />}
                  </div>
                  <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
                    Rank #{entry.rank}
                  </p>
                  <p className="font-display text-lg font-bold text-white truncate">
                    {entry.userName}
                  </p>
                  <p className="font-mono text-2xl font-bold text-turf-400 tabular-nums">
                    {entry.totalPoints}{' '}
                    <span className="text-xs text-slate-400 font-sans font-normal">pts</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    {entry.exactHits} exact • {entry.adjacentHits} close
                  </p>
                </div>
              );
            })}
          </div>

          {/* Full Standings Table */}
          <div className="glass-panel rounded-2xl p-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-pitch-700/60 text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 px-2">Fan</th>
                  <th className="py-2 px-2 text-right">Exact</th>
                  <th className="py-2 px-2 text-right">Close</th>
                  <th className="py-2 px-2 text-right hidden sm:table-cell">Settled</th>
                  <th className="py-2 px-2 text-right hidden sm:table-cell">Accuracy</th>
                  <th className="py-2 pl-2 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pitch-700/40">
                {leaderboard.map((row) => {
                  const isMe = user && row.userId === user.id;
                  return (
                    <tr
                      key={row.userId}
                      className={isMe ? 'bg-turf-500/10' : 'hover:bg-pitch-800/40 transition'}
                    >
                      <td className="py-3 pr-3 font-mono font-bold text-slate-300">#{row.rank}</td>
                      <td className="py-3 px-2 font-medium text-white">
                        {row.userName}
                        {isMe && (
                          <span className="ml-2 rounded-full bg-turf-500/20 px-2 py-0.5 text-[10px] font-semibold text-turf-400">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-turf-400">
                        {row.exactHits}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-gold-400">
                        {row.adjacentHits}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-300 hidden sm:table-cell">
                        {row.settledCount}/{row.predictionsCount}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-300 hidden sm:table-cell">
                        {row.accuracy}%
                      </td>
                      <td className="py-3 pl-2 text-right font-mono font-bold text-white">
                        {row.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
