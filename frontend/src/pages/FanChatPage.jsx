import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessagesSquare, Send, ShieldCheck, AlertTriangle } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function FanChatPage({ match, chatMessages }) {
  const { user, isAuthenticated } = useAuth();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  const matchId = match?.matchId || 'demo';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setError('');
    setSending(true);
    try {
      await api.sendChat(matchId, text);
      setDraft('');
    } catch (err) {
      if (err.status === 422) {
        setError(`Blocked by moderation: ${err.message}`);
      } else if (err.status === 429) {
        setError(err.message);
      } else {
        setError(err.message || 'Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <MessagesSquare className="w-6 h-6 text-turf-400" />
            Live Fan Chat
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Match room for <strong className="text-slate-200">{match?.shortTitle || 'IND vs AUS'}</strong>
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-pitch-900 border border-pitch-700 px-3 py-1.5 text-xs text-slate-300">
          <ShieldCheck className="w-3.5 h-3.5 text-turf-400" />
          AI Moderated • 5 msgs / 10s
        </span>
      </div>

      <div className="glass-panel rounded-3xl flex flex-col h-[calc(100vh-15rem)] min-h-[420px] max-h-[680px] overflow-hidden">
        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 gap-2">
              <MessagesSquare className="w-8 h-8 text-slate-600" />
              <p className="text-sm">No fan messages yet. Kick off the match conversation!</p>
            </div>
          ) : (
            chatMessages.map((msg) => {
              const isMe = user && msg.userId === user.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} animate-slide-in`}
                >
                  <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-400 px-1">
                    <span className="font-semibold text-slate-200">{msg.userName}</span>
                    {msg.role === 'admin' && (
                      <span className="rounded bg-gold-500/20 px-1.5 py-0.2 text-[9px] uppercase font-bold text-gold-400">
                        Admin
                      </span>
                    )}
                    <span>
                      {msg.createdAt
                        ? new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </div>
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      isMe
                        ? 'bg-turf-500 text-pitch-950 font-medium rounded-tr-sm'
                        : 'bg-pitch-800 border border-pitch-700/70 text-slate-100 rounded-tl-sm'
                    }`}
                  >
                    {msg.message}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mx-4 mb-2 rounded-xl border border-crimson-500/40 bg-crimson-500/10 px-3.5 py-2 text-xs text-crimson-300 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-crimson-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Composer */}
        <div className="p-3 sm:p-4 border-t border-pitch-700/60 bg-pitch-950/60">
          {isAuthenticated ? (
            <form onSubmit={handleSend} className="flex items-center gap-2.5">
              <input
                type="text"
                maxLength={500}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="React to that delivery..."
                aria-label="Chat message"
                className="flex-1 rounded-xl bg-pitch-900 border border-pitch-700 focus:border-turf-400 px-4 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-turf-500 hover:bg-turf-400 disabled:opacity-50 text-pitch-950 font-semibold px-4 py-2.5 text-sm shadow-glow transition shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{sending ? 'Sending' : 'Send'}</span>
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>Sign in to post messages in the live match chat.</span>
              <Link
                to="/login"
                className="rounded-lg bg-turf-500 hover:bg-turf-400 text-pitch-950 font-semibold px-3.5 py-1.5"
              >
                Sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
