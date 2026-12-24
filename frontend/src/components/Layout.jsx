import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  MessageSquareText,
  Target,
  Trophy,
  CalendarDays,
  MessagesSquare,
  Sparkles,
  ShieldCheck,
  LogIn,
  LogOut,
  UserPlus,
  Radio,
  Bell,
  BellOff,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function Layout({
  children,
  match,
  connectionState,
  statusBanner,
  offlineCached,
  wicketAlertsEnabled,
  toggleWicketAlerts,
}) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Live Match', icon: Activity },
    { to: '/commentary', label: 'Commentary', icon: MessageSquareText },
    { to: '/predictions', label: 'Predictions', icon: Target },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/matches', label: 'Matches', icon: CalendarDays },
    { to: '/chat', label: 'Fan Chat', icon: MessagesSquare },
    { to: '/ask', label: 'Ask AI', icon: Sparkles },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen stadium-bg flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-pitch-700/60 bg-pitch-950/90 backdrop-blur-xl z-30">
        <div className="px-6 py-5 border-b border-pitch-700/60">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-turf-400 to-turf-600 flex items-center justify-center shadow-glow text-pitch-950 font-display font-bold text-xl">
              K
            </div>
            <div>
              <span className="font-display text-lg font-bold text-white tracking-tight block leading-none">
                Krikbuzz <span className="text-turf-400">Live</span>
              </span>
              <span className="text-[10px] uppercase tracking-widest text-slate-400 font-medium">
                AI Match Centre
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-turf-500/15 text-turf-400 border border-turf-500/30 shadow-glow'
                    : 'text-slate-400 hover:text-white hover:bg-pitch-800/70 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom Auth Card */}
        <div className="p-4 border-t border-pitch-700/60">
          {isAuthenticated ? (
            <div className="rounded-xl bg-pitch-900 border border-pitch-700/70 p-3 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-turf-500/20 border border-turf-500/30 text-turf-400 flex items-center justify-center font-bold text-xs uppercase">
                  {user.name?.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    {user.role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                to="/login"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-turf-500 hover:bg-turf-400 text-pitch-950 font-semibold py-2 text-xs transition shadow-glow"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in
              </Link>
              <Link
                to="/signup"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-pitch-700 text-slate-200 font-medium py-2 text-xs transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Create fan account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Sticky Top Broadcast Bar */}
        <header className="sticky top-0 z-20 border-b border-pitch-700/60 bg-pitch-950/85 backdrop-blur-xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="lg:hidden flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-turf-400 to-turf-600 flex items-center justify-center text-pitch-950 font-display font-bold text-sm">
                K
              </div>
            </Link>
            {match?.scoreboard && (
              <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0 truncate">
                <span className="inline-flex h-2 w-2 rounded-full bg-crimson-500 animate-pulse-live shrink-0" />
                <span className="font-semibold text-white truncate">
                  {match.shortTitle || match.title}
                </span>
                <span className="font-mono font-bold text-turf-400 shrink-0 tabular-nums">
                  {match.scoreboard.battingTeam} {match.scoreboard.runs}/{match.scoreboard.wickets} ({match.scoreboard.overs})
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {offlineCached && (
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border bg-gold-500/15 border-gold-400/40 text-gold-300">
                <WifiOff className="w-3 h-3" />
                Offline Scorecard
              </span>
            )}

            <button
              type="button"
              onClick={toggleWicketAlerts}
              aria-label={wicketAlertsEnabled ? 'Disable wicket push alerts' : 'Enable wicket push alerts'}
              title={wicketAlertsEnabled ? 'Wicket alerts ON' : 'Enable wicket push alerts'}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border transition ${
                wicketAlertsEnabled
                  ? 'bg-crimson-500/15 border-crimson-500/40 text-crimson-300'
                  : 'bg-pitch-900 border-pitch-700 text-slate-400 hover:text-white'
              }`}
            >
              {wicketAlertsEnabled ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
              <span className="hidden md:inline">
                {wicketAlertsEnabled ? 'Wicket Alerts ON' : 'Wicket Alerts'}
              </span>
            </button>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                connectionState === 'live'
                  ? 'bg-turf-500/10 border-turf-500/30 text-turf-400'
                  : 'bg-gold-500/10 border-gold-500/30 text-gold-400'
              }`}
            >
              <Radio className="w-3 h-3" />
              {connectionState === 'live' ? 'Live Feed' : 'Syncing'}
            </span>

            <div className="lg:hidden flex items-center gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="rounded-lg bg-pitch-800 border border-pitch-700 p-2 text-slate-300 hover:text-white"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : (
                <Link
                  to="/login"
                  className="rounded-lg bg-turf-500 px-3 py-1.5 text-xs font-semibold text-pitch-950"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        </header>

        {statusBanner && (
          <div className="bg-turf-500/15 border-b border-turf-500/30 px-4 sm:px-8 py-2 text-xs sm:text-sm text-turf-300 font-medium text-center animate-slide-in">
            {statusBanner}
          </div>
        )}

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-pitch-700/70 bg-pitch-950/95 backdrop-blur-xl px-1 py-1.5 flex items-center justify-around overflow-x-auto"
      >
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-medium min-w-[3.4rem] transition ${
                isActive ? 'text-turf-400' : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            <span className="truncate">{label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
