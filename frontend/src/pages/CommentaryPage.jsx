import React, { useState, useMemo } from 'react';
import { MessageSquareText, Sparkles, Search } from 'lucide-react';
import { BallBadge } from '../components/BallBadge.jsx';
import { LoadingCard, EmptyState } from '../components/StateFeedback.jsx';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'wickets', label: 'Wickets' },
  { id: 'boundaries', label: '4s & 6s' },
  { id: 'extras', label: 'Extras' },
];

export function CommentaryPage({ balls, loading }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...balls]
      .reverse()
      .filter((b) => {
        if (filter === 'wickets' && !b.wicket?.fell) return false;
        if (filter === 'boundaries' && !b.isBoundary) return false;
        if (filter === 'extras' && (!b.extras || b.extras.type === 'none')) return false;
        if (q) {
          const hay = `${b.batter} ${b.bowler} ${b.commentary} ${b.overLabel} ${b.outcome}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });
  }, [balls, filter, search]);

  if (loading && balls.length === 0) {
    return <LoadingCard lines={6} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <MessageSquareText className="w-6 h-6 text-turf-400" />
            Ball-by-Ball Commentary
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Real-time deliveries paired with asynchronous AI-generated commentary.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter player or over..."
            aria-label="Search commentary"
            className="w-full rounded-xl bg-pitch-900 border border-pitch-700 focus:border-turf-400 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              filter === f.id
                ? 'bg-turf-500 text-pitch-950 border-turf-400 shadow-glow'
                : 'bg-pitch-900 text-slate-300 border-pitch-700 hover:border-pitch-600'
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-xs font-mono text-slate-400">
          Showing {filtered.length} of {balls.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No matching deliveries"
          description="Deliveries stream automatically every 3 seconds, or adjust your active filter."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((ball) => (
            <article
              key={ball.seq}
              className={`glass-panel rounded-2xl p-4 sm:p-5 flex items-start gap-4 transition animate-slide-in ${
                ball.wicket?.fell
                  ? 'border-crimson-500/40'
                  : ball.isSix
                  ? 'border-purple-400/40'
                  : ball.isFour
                  ? 'border-turf-500/40'
                  : ''
              }`}
            >
              <div className="flex flex-col items-center gap-1.5 shrink-0 w-12">
                <span className="font-mono text-xs font-bold text-slate-200">{ball.overLabel}</span>
                <BallBadge outcome={ball.outcome} size="md" />
                <span className="font-mono text-[10px] text-slate-500">#{ball.seq}</span>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">
                    {ball.bowler} <span className="text-slate-500 font-normal">to</span>{' '}
                    {ball.batter}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="font-mono">INN {ball.innings}</span>
                    {ball.commentarySource === 'gemini' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 border border-purple-400/30 px-2 py-0.5 text-purple-300 font-medium">
                        <Sparkles className="w-3 h-3" />
                        Gemini
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {ball.commentary || 'Generating one-line delivery commentary...'}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
