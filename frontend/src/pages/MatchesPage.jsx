
import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  Trophy,
  Radio,
  CalendarDays,
} from 'lucide-react';
import { api } from '../api/client.js';

function getCategory(status = '') {
  const value = status.toLowerCase();

  if (/won|lost|tied|draw|no result|abandoned|complete/.test(value)) {
    return 'completed';
  }

  if (/live|in progress|innings|stumps|day \d|over \d|batting/.test(value)) {
    return 'live';
  }

  return 'upcoming';
}
function formatMatchDate(match) {
  const dateValue = match.dateTimeGMT || match.date;

  if (!dateValue) return 'Date unavailable';

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return match.date || 'Date unavailable';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date) + ' IST';
}
export function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMatches = async () => {
    setLoading(true);
    setError('');

    try {
      const [realResult, upcomingResult] = await Promise.all([
        api.getRealMatches(),
        api.getUpcomingMatches(),
      ]);

      const combined = [
        ...(realResult.matches || []),
        ...(upcomingResult.matches || []),
      ];

      const uniqueMatches = Array.from(
        new Map(
          combined.map((match) => [match.externalId, match])
        ).values()
      );

      setMatches(uniqueMatches);
    } catch (err) {
      setError(err.message || 'Unable to load matches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const filteredMatches = matches.filter((match) => {
    return filter === 'all' || getCategory(match.status) === filter;
  });

  const filters = [
    { id: 'all', label: 'All Matches' },
    { id: 'live', label: 'Live' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Cricket Matches
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real cricket scores and match results
          </p>
        </div>

        <button
          type="button"
          onClick={loadMatches}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-pitch-800 border border-pitch-700 px-4 py-2 text-sm text-slate-200 hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold border transition ${
              filter === item.id
                ? 'bg-turf-500/20 border-turf-400 text-turf-300'
                : 'bg-pitch-900 border-pitch-700 text-slate-400 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && (
        <p className="text-sm text-slate-400 py-8 text-center">
          Loading cricket matches...
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="glass-panel rounded-xl p-4 text-sm text-crimson-300"
        >
          {error}
          <button onClick={loadMatches} className="ml-3 underline">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && filteredMatches.length === 0 && (
        <div className="glass-panel rounded-2xl p-8 text-center">
          <Trophy className="w-8 h-8 text-slate-500 mx-auto mb-3" />
          <p className="text-white font-semibold">No matches found</p>
          <p className="text-sm text-slate-400 mt-1">
            There are no matches in this category right now.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredMatches.map((match) => {
          const category = getCategory(match.status);

          return (
            <article
              key={match.externalId}
              className="glass-panel rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-turf-400 font-semibold uppercase tracking-wider">
                    {match.matchType || 'Cricket'} Match
                  </p>

                  <h2 className="text-sm font-bold text-white mt-1">
                    {match.title}
                  </h2>

                  <div className="flex flex-wrap gap-2 mt-3">
                    {(match.teams || []).map((team) => (
                      <span
                        key={team}
                        className="rounded-lg bg-pitch-800 border border-pitch-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        {team}
                      </span>
                    ))}
                  </div>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    category === 'live'
                      ? 'bg-crimson-500/15 text-crimson-300'
                      : category === 'completed'
                        ? 'bg-slate-700 text-slate-300'
                        : 'bg-blue-500/15 text-blue-300'
                  }`}
                >
                  {category === 'live' && (
                    <Radio className="w-3 h-3" />
                  )}
                  {category.toUpperCase()}
                </span>
              </div>

              <div className="space-y-3">
                {(match.score || []).length > 0 ? (
                  match.score.map((innings, index) => (
                    <div
                      key={`${innings.team}-${index}`}
                      className="flex items-center justify-between gap-3 border-b border-pitch-700/50 pb-2"
                    >
                      <span className="text-sm text-slate-300">
                        {innings.team}
                      </span>

                      <span className="font-mono font-bold text-white">
                        {innings.runs ?? '-'}
                        {innings.wickets !== null
                          ? `/${innings.wickets}`
                          : ''}
                        {innings.overs !== null
                          ? ` (${innings.overs} ov)`
                          : ''}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">
                    Score not available yet.
                  </p>
                )}
              </div>

              <p className="text-xs text-turf-300 font-medium">
                {match.status}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{match.venue}</span>

                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" />
                  {formatMatchDate(match) || 'Date unavailable'}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-center text-[11px] text-slate-500">
        Match data provided by Cricket Data API. Scores may be delayed.
      </p>
    </div>
  );
}
