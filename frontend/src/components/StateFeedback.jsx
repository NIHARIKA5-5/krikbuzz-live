import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingCard({ lines = 4 }) {
  return (
    <div className="glass-panel rounded-2xl p-6 space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-5 w-40 rounded-lg skeleton-shimmer" />
      <div className="space-y-2.5">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="h-4 rounded-lg skeleton-shimmer"
            style={{ width: `${95 - idx * 8}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="glass-panel rounded-2xl p-10 text-center flex flex-col items-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-pitch-800 border border-pitch-700 flex items-center justify-center text-slate-400">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-100">{title}</h3>
      {description && <p className="text-sm text-slate-400 max-w-md">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-crimson-500/40 bg-crimson-500/10 px-4 py-3 flex items-start justify-between gap-3 text-sm text-crimson-300"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-crimson-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg bg-crimson-500/20 hover:bg-crimson-500/30 px-2.5 py-1 text-xs font-medium text-crimson-200 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
