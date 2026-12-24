import React from 'react';

export function BallBadge({ outcome = '0', size = 'md' }) {
  const val = String(outcome || '0').toUpperCase();

  let colorClass = 'bg-pitch-700/80 text-slate-300 border-pitch-600';
  if (val === 'W') {
    colorClass = 'bg-crimson-500/20 text-crimson-400 border-crimson-500/50 shadow-glow-crimson';
  } else if (val === '6' || val === 'NB+6') {
    colorClass = 'bg-purple-500/20 text-purple-300 border-purple-400/50';
  } else if (val === '4' || val === 'NB+4') {
    colorClass = 'bg-turf-500/20 text-turf-400 border-turf-400/50 shadow-glow';
  } else if (val.startsWith('WD') || val.startsWith('NB') || val.startsWith('LB') || val.startsWith('B')) {
    colorClass = 'bg-gold-500/20 text-gold-400 border-gold-400/40';
  } else if (val === '0') {
    colorClass = 'bg-slate-800/90 text-slate-400 border-slate-700';
  } else {
    colorClass = 'bg-blue-500/15 text-blue-300 border-blue-500/35';
  }

  const sizeClass =
    size === 'sm'
      ? 'min-w-[1.6rem] h-6 px-1.5 text-[10px]'
      : size === 'lg'
      ? 'min-w-[2.75rem] h-11 px-2.5 text-sm'
      : 'min-w-[2.1rem] h-8 px-2 text-xs';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border font-mono font-bold tracking-tight transition-transform duration-200 ${sizeClass} ${colorClass}`}
    >
      {val}
    </span>
  );
}
