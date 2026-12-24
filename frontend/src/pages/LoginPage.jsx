import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, Mail, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBanner } from '../components/StateFeedback.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8 sm:py-14">
      <div className="glass-panel rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-turf-400 to-turf-600 text-pitch-950 flex items-center justify-center font-display font-bold text-2xl shadow-glow">
            K
          </div>
          <h1 className="font-display text-2xl font-bold text-white">Sign in to Krikbuzz Live</h1>
          <p className="text-sm text-slate-400">
            Join over predictions, live fan chat, and the leaderboard.
          </p>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fan@krikbuzz.live"
                className="w-full rounded-xl bg-pitch-950 border border-pitch-700 focus:border-turf-400 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 transition"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl bg-pitch-950 border border-pitch-700 focus:border-turf-400 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-60 text-pitch-950 font-semibold py-2.5 text-sm transition shadow-glow"
          >
            <LogIn className="w-4 h-4" />
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="rounded-xl bg-pitch-950/70 border border-pitch-700/70 p-3.5 flex items-start gap-2.5 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-turf-400 shrink-0 mt-0.5" />
          <p>
            Roles are strictly enforced server-side. Public signups receive the{' '}
            <strong className="text-slate-200">fan</strong> role.
          </p>
        </div>

        <p className="text-center text-sm text-slate-400">
          New to Krikbuzz Live?{' '}
          <Link to="/signup" className="text-turf-400 hover:text-turf-300 font-semibold">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
