import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, ShieldCheck, Ban, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { api } from '../api/client.js';

const SUGGESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'How many wickets have fallen?',
  'Show extras breakdown',
  'Who is the leading wicket taker?',
  'What is the weather tomorrow?',
];

export function AskAIPage({ match }) {
  const matchId = match?.matchId || 'demo';
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [history, setHistory] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me anything about this live match — scores, overs, run rate, top scorer, wickets, extras, or player stats. Every answer is verified strictly from stored MongoDB match data.',
      facts: null,
      refused: false,
    },
  ]);

  const endRef = useRef(null);
  const recognitionRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history.length, loading]);

  const speakText = (text) => {
    if (!voiceReply || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const ask = async (q) => {
    const clean = String(q || '').trim();
    if (!clean || loading) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    setHistory((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);
    setVoiceError('');

    try {
      const res = await api.askMatch(matchId, clean);
      setHistory((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          refused: Boolean(res.refused),
          source: res.source,
          facts: res.facts,
        },
      ]);
      speakText(res.answer);
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Unable to query match assistant right now.',
          refused: true,
          facts: null,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) {
      setVoiceError('Voice input is not supported in this browser.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setVoiceError('');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = (event) => {
      setListening(false);
      setVoiceError(`Voice error: ${event.error || 'microphone unavailable'}`);
    };
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuestion(transcript);
        ask(transcript);
      }
    };

    recognitionRef.current = rec;
    rec.start();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-purple-400" />
            Ask The Match AI
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Strictly grounded stats assistant with voice Q&amp;A powered by MongoDB + Google Gemini.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceReply((v) => !v)}
            aria-label={voiceReply ? 'Mute voice replies' : 'Read AI answers aloud'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              voiceReply
                ? 'bg-turf-500/15 border-turf-400/40 text-turf-300'
                : 'bg-pitch-900 border-pitch-700 text-slate-300 hover:text-white'
            }`}
          >
            {voiceReply ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {voiceReply ? 'Voice Reply ON' : 'Voice Reply'}
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/15 border border-purple-400/30 px-3 py-1.5 text-xs text-purple-200 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
            Zero Fabricated Stats
          </span>
        </div>
      </div>

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => ask(s)}
            className="rounded-full bg-pitch-900 hover:bg-pitch-800 border border-pitch-700 hover:border-purple-400/40 px-3.5 py-1.5 text-xs text-slate-300 hover:text-white transition"
          >
            {s}
          </button>
        ))}
      </div>

      {voiceError && (
        <p role="alert" className="text-xs text-gold-300">
          {voiceError}
        </p>
      )}

      <div className="glass-panel rounded-3xl flex flex-col h-[calc(100vh-17rem)] min-h-[400px] max-h-[650px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {history.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col ${
                item.role === 'user' ? 'items-end' : 'items-start'
              } animate-slide-in`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                  item.role === 'user'
                    ? 'bg-turf-500 text-pitch-950 font-medium rounded-tr-sm'
                    : item.refused
                    ? 'bg-gold-500/10 border border-gold-400/40 text-gold-200 rounded-tl-sm'
                    : 'bg-pitch-800 border border-pitch-700/70 text-slate-100 rounded-tl-sm'
                }`}
              >
                {item.refused && (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-400">
                    <Ban className="w-3.5 h-3.5" />
                    Out of scope / insufficient data
                  </div>
                )}
                <p>{item.text}</p>

                {item.facts && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10 text-[11px] font-mono text-slate-300">
                    {item.facts.score && (
                      <span className="rounded bg-pitch-950/70 px-2 py-0.5">
                        Score: {item.facts.score}
                      </span>
                    )}
                    {item.facts.overs && (
                      <span className="rounded bg-pitch-950/70 px-2 py-0.5">
                        Overs: {item.facts.overs}
                      </span>
                    )}
                    {item.facts.runRate !== undefined && (
                      <span className="rounded bg-pitch-950/70 px-2 py-0.5">
                        RR: {item.facts.runRate}
                      </span>
                    )}
                    {item.source && (
                      <span className="rounded bg-purple-500/20 text-purple-200 px-2 py-0.5">
                        {item.source}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              Checking verified MongoDB stats...
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="p-3 sm:p-4 border-t border-pitch-700/60 bg-pitch-950/60 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? 'Stop voice input' : 'Ask using microphone'}
            title={speechSupported ? 'Voice Ask' : 'Voice input unsupported in this browser'}
            className={`inline-flex items-center justify-center rounded-xl border p-2.5 transition shrink-0 ${
              listening
                ? 'bg-crimson-500/20 border-crimson-400 text-crimson-300 animate-pulse'
                : 'bg-pitch-900 border-pitch-700 text-slate-300 hover:text-white'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              listening
                ? 'Listening for your cricket question...'
                : 'Ask about top scorer, run rate, wickets, extras...'
            }
            aria-label="Ask the match a question"
            className="flex-1 rounded-xl bg-pitch-900 border border-pitch-700 focus:border-purple-400 px-4 py-2.5 text-sm text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple-500 hover:bg-purple-400 disabled:opacity-50 text-white font-semibold px-4 py-2.5 text-sm transition shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
