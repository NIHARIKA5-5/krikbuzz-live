import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../config/env.js';

let geminiClient = null;
let geminiModel = null;

function getModel() {
  if (!env.geminiApiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenerativeAI(env.geminiApiKey);
    geminiModel = geminiClient.getGenerativeModel({ model: env.geminiModel });
  }
  return geminiModel;
}

// Local abusive/toxic phrase guard used as a deterministic pre-check & offline fallback
const ABUSIVE_PATTERNS = [
  /\b(idiot|moron|stupid\s+fool|scumbag|loser\s+trash)\b/i,
  /\b(fuck|fucking|motherfucker|shithead|asshole|bitch|bastard|dickhead|cunt|slut|whore)\b/i,
  /\b(kill\s+yourself|kys|go\s+die|i\s+will\s+kill\s+you|hurt\s+you)\b/i,
  /\b(nigger|faggot|retard|spic|chink|kike)\b/i,
];

function extractJsonObject(text) {
  const cleaned = String(text || '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export function buildFallbackCommentary(ball) {
  const over = ball.overLabel;
  const bowler = ball.bowler;
  const batter = ball.batter;

  if (ball.wicket?.fell) {
    if (ball.wicket.type === 'bowled') {
      return `${over} WICKET! ${bowler} cleans up ${ball.wicket.playerOut || batter} — timber!`;
    }
    if (ball.wicket.type === 'caught') {
      return `${over} WICKET! ${ball.wicket.playerOut || batter} caught off ${bowler}!`;
    }
    if (ball.wicket.type === 'lbw') {
      return `${over} WICKET! ${bowler} traps ${ball.wicket.playerOut || batter} LBW!`;
    }
    if (ball.wicket.type === 'stumped') {
      return `${over} WICKET! ${ball.wicket.playerOut || batter} stumped off ${bowler}!`;
    }
    return `${over} WICKET! ${ball.wicket.playerOut || batter} is run out!`;
  }

  if (ball.extras?.type === 'wide') {
    return `${over} Wide from ${bowler}, ${ball.totalRuns} extra run${ball.totalRuns === 1 ? '' : 's'} added.`;
  }

  if (ball.extras?.type === 'no_ball') {
    const suffix = ball.batterRuns > 0 ? ` and ${batter} takes ${ball.batterRuns} off it` : '';
    return `${over} No-ball from ${bowler}${suffix}, ${ball.totalRuns} total run${ball.totalRuns === 1 ? '' : 's'}.`;
  }

  if (ball.extras?.type === 'leg_bye' || ball.extras?.type === 'bye') {
    const label = ball.extras.type === 'leg_bye' ? 'leg bye' : 'bye';
    return `${over} ${ball.totalRuns} ${label}${ball.totalRuns === 1 ? '' : 's'} taken off ${bowler}'s delivery.`;
  }

  if (ball.isSix) {
    return `${over} SIX! ${batter} launches ${bowler} over the ropes for maximum runs.`;
  }
  if (ball.isFour) {
    return `${over} FOUR! ${batter} finds the boundary off ${bowler}.`;
  }
  if (ball.totalRuns === 0) {
    return `${over} Dot ball — tidy delivery from ${bowler} to ${batter}.`;
  }
  if (ball.totalRuns === 1) {
    return `${over} Single taken by ${batter} off ${bowler}.`;
  }
  return `${over} ${batter} collects ${ball.totalRuns} runs off ${bowler}.`;
}

export async function generateBallCommentary(ball) {
  const model = getModel();
  if (!model) {
    return {
      commentary: buildFallbackCommentary(ball),
      source: 'fallback',
    };
  }

  const deliveryFacts = {
    over: ball.overLabel,
    battingTeam: ball.battingTeam,
    bowlingTeam: ball.bowlingTeam,
    bowler: ball.bowler,
    batter: ball.batter,
    outcome: ball.outcome,
    batterRuns: ball.batterRuns,
    extras: ball.extras,
    totalRuns: ball.totalRuns,
    isFour: ball.isFour,
    isSix: ball.isSix,
    wicket: ball.wicket,
  };

  try {
    const prompt = [
      'Write exactly ONE crisp, exciting cricket commentary line (max 18 words).',
      'Use ONLY the delivery JSON below. Do not invent pitch conditions, crowd details, total match score, or field positions not mentioned.',
      `Delivery JSON: ${JSON.stringify(deliveryFacts)}`,
    ].join('\n');

    const result = await model.generateContent(prompt);
    const text = result.response?.text()?.replace(/\s+/g, ' ').trim();
    if (!text) {
      return { commentary: buildFallbackCommentary(ball), source: 'fallback' };
    }
    return {
      commentary: text.slice(0, 220),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[AI Commentary] Falling back due to Gemini error:', err?.message);
    return {
      commentary: buildFallbackCommentary(ball),
      source: 'fallback',
    };
  }
}

export async function moderateChatMessage(message) {
  const text = String(message || '').trim();

  // Always block obvious slurs, profanity, or threats immediately
  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Message contains abusive, hateful, or threatening language.',
        source: 'local',
      };
    }
  }

  const model = getModel();
  if (!model) {
    return { allowed: true, reason: '', source: 'local' };
  }

  try {
    const prompt = [
      'You are a strict live cricket fan-chat moderator.',
      'Allow normal sports passion, friendly rivalry, and cricket criticism.',
      'Reject hate speech, slurs, harassment, profanity, sexual content, threats, or personal abuse.',
      'Reply with ONLY valid JSON: {"allowed": true, "reason": ""} or {"allowed": false, "reason": "short reason"}.',
      `Message: ${JSON.stringify(text)}`,
    ].join('\n');

    const result = await model.generateContent(prompt);
    const parsed = extractJsonObject(result.response?.text());
    if (parsed && typeof parsed.allowed === 'boolean') {
      return {
        allowed: parsed.allowed,
        reason: parsed.reason || 'Message flagged by moderation policy.',
        source: 'gemini',
      };
    }
    return { allowed: true, reason: '', source: 'local' };
  } catch (err) {
    console.warn('[AI Moderation] Falling back to local moderation:', err?.message);
    return { allowed: true, reason: '', source: 'local' };
  }
}

const UNSUPPORTED_TOPIC_PATTERNS = [
  /\b(weather|rain|temperature|humidity|forecast|wind)\b/i,
  /\b(ticket|crowd|attendance|capacity|salary|net\s+worth|contract|wife|family|age|birthday|height)\b/i,
  /\b(next\s+match|tomorrow|schedule|world\s+cup\s+winner|who\s+will\s+win\s+the\s+series|betting|odds)\b/i,
  /\b(football|soccer|tennis|basketball|nba|fifa|ipl\s+auction)\b/i,
  /\b(capital\s+of|president|prime\s+minister|recipe|movie|stock\s+price)\b/i,
];

function buildFallbackAnswer(question, facts) {
  const q = String(question || '').toLowerCase();
  const sb = facts.scoreboard;

  if (UNSUPPORTED_TOPIC_PATTERNS.some((p) => p.test(q))) {
    return {
      answer:
        'I cannot answer that from the available match data. Ask me about the current score, overs, run rate, top scorer, wickets, batters, bowlers, extras, or boundaries.',
      refused: true,
      source: 'fallback',
    };
  }

  if (sb.legalBalls === 0 && sb.totalBallsRecorded === 0) {
    return {
      answer:
        'No deliveries have been recorded yet in this innings, so match statistics are not available yet.',
      refused: true,
      source: 'fallback',
    };
  }

  // Check if asking about a specific batter or bowler by name
  const matchedBatter = (sb.batters || []).find((b) =>
    q.includes(b.name.toLowerCase()) ||
    q.includes(b.name.toLowerCase().split(' ').pop())
  );
  const matchedBowler = (sb.bowlers || []).find((b) =>
    q.includes(b.name.toLowerCase()) ||
    q.includes(b.name.toLowerCase().split(' ').pop())
  );

  if (matchedBatter && /(score|run|stat|bat|four|six|strike|out|doing|how many)/.test(q)) {
    return {
      answer: `${matchedBatter.name} has scored ${matchedBatter.runs} runs off ${matchedBatter.balls} balls (SR ${matchedBatter.strikeRate}, ${matchedBatter.fours} fours, ${matchedBatter.sixes} sixes) — ${matchedBatter.dismissal}.`,
      refused: false,
      source: 'fallback',
    };
  }

  if (matchedBowler && /(wicket|bowl|econ|over|stat|concede|run|doing|how many)/.test(q)) {
    return {
      answer: `${matchedBowler.name} has bowled ${matchedBowler.overs} overs, taking ${matchedBowler.wickets} wicket${matchedBowler.wickets === 1 ? '' : 's'} for ${matchedBowler.runs} runs (economy ${matchedBowler.economy}).`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(top\s*scorer|highest\s*run|most\s*runs|leading\s*scorer|best\s*batter)/.test(q)) {
    if (!sb.topScorer) {
      return { answer: 'No batter statistics are recorded yet.', refused: true, source: 'fallback' };
    }
    const ts = sb.topScorer;
    return {
      answer: `The top scorer for ${sb.battingTeam} is ${ts.name} with ${ts.runs} runs off ${ts.balls} balls (SR ${ts.strikeRate}, ${ts.fours} fours, ${ts.sixes} sixes).`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(top\s*wicket|most\s*wickets|best\s*bowler|leading\s*wicket|who\s*took\s*wickets)/.test(q)) {
    if (!sb.topWicketTaker) {
      return {
        answer: `No wickets have fallen yet in the current innings (${sb.battingTeam} are ${sb.runs}/0 in ${sb.overs} overs).`,
        refused: false,
        source: 'fallback',
      };
    }
    const tw = sb.topWicketTaker;
    return {
      answer: `The leading wicket-taker in this innings is ${tw.name} with ${tw.wickets} wicket${tw.wickets === 1 ? '' : 's'} for ${tw.runs} runs in ${tw.overs} overs (economy ${tw.economy}).`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(required\s*run\s*rate|rrr|target|need\s*to\s*win|chase)/.test(q)) {
    if (sb.target === null) {
      return {
        answer: `This is the 1st innings (${sb.battingTeam} are ${sb.runs}/${sb.wickets} in ${sb.overs} overs), so no target or required run rate has been set yet.`,
        refused: false,
        source: 'fallback',
      };
    }
    return {
      answer: `${sb.battingTeam} need ${sb.requiredRuns} runs from ${sb.ballsRemaining} balls to reach the target of ${sb.target} (required run rate ${sb.requiredRunRate}).`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(run\s*rate|\brr\b|scoring\s*rate)/.test(q)) {
    return {
      answer: `${sb.battingTeam}'s current run rate is ${sb.runRate} runs per over (${sb.runs}/${sb.wickets} in ${sb.overs} overs).`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(extra|wide|no[\s-]?ball|bye|leg[\s-]?bye)/.test(q)) {
    const ex = sb.extras;
    return {
      answer: `There have been ${ex.total} extras conceded so far: ${ex.wides} wides, ${ex.noBalls} no-balls, ${ex.byes} byes, and ${ex.legByes} leg-byes.`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(boundar|four|six)/.test(q)) {
    return {
      answer: `${sb.battingTeam} have hit ${sb.fours} four${sb.fours === 1 ? '' : 's'} and ${sb.sixes} six${sb.sixes === 1 ? '' : 'es'} so far in this innings.`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(last\s*over|previous\s*over|recent\s*over)/.test(q)) {
    const last = sb.overSummaries?.[sb.overSummaries.length - 1];
    if (!last) {
      return { answer: 'No overs have been recorded yet.', refused: true, source: 'fallback' };
    }
    return {
      answer: `Over ${last.over} (${last.completed ? 'completed' : 'in progress'}) yielded ${last.runs} runs and ${last.wickets} wicket${last.wickets === 1 ? '' : 's'} across ${last.legalBalls} legal balls.`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(wicket|how\s*many\s*out|fall\s*of\s*wicket)/.test(q)) {
    return {
      answer: `${sb.battingTeam} have lost ${sb.wickets} wicket${sb.wickets === 1 ? '' : 's'} for ${sb.runs} runs in ${sb.overs} overs.`,
      refused: false,
      source: 'fallback',
    };
  }

  if (/(score|over|status|match|summary|update|batting|bowler|partnership)/.test(q)) {
    const tsText = sb.topScorer ? ` Top scorer: ${sb.topScorer.name} (${sb.topScorer.runs} off ${sb.topScorer.balls}).` : '';
    const twText = sb.topWicketTaker ? ` Top bowler: ${sb.topWicketTaker.name} (${sb.topWicketTaker.wickets}/${sb.topWicketTaker.runs}).` : '';
    return {
      answer: `${sb.battingTeam} are ${sb.runs}/${sb.wickets} in ${sb.overs} overs (RR ${sb.runRate}). Partnership: ${sb.partnership.runs} (${sb.partnership.balls}).${tsText}${twText}`,
      refused: false,
      source: 'fallback',
    };
  }

  return {
    answer:
      'I can only answer questions supported by the stored match statistics (score, overs, run rate, wickets, top scorer, batters, bowlers, extras, boundaries, or target).',
    refused: true,
    source: 'fallback',
  };
}

export async function answerMatchQuestion(question, facts) {
  const cleanQuestion = String(question || '').trim();
  const qLower = cleanQuestion.toLowerCase();

  // Always refuse obviously unrelated / out-of-scope questions before calling Gemini
  if (UNSUPPORTED_TOPIC_PATTERNS.some((p) => p.test(qLower))) {
    return {
      answer:
        'I cannot answer that because that information is not available in the stored match data. Please ask about scores, overs, run rate, wickets, batters, bowlers, extras, or boundaries.',
      refused: true,
      source: 'guardrail',
      factsUsed: {
        battingTeam: facts.scoreboard.battingTeam,
        score: `${facts.scoreboard.runs}/${facts.scoreboard.wickets}`,
        overs: facts.scoreboard.overs,
        runRate: facts.scoreboard.runRate,
      },
    };
  }

  const model = getModel();
  const compactFacts = {
    matchTitle: facts.title,
    venue: facts.venue,
    status: facts.status,
    innings: facts.currentInnings,
    battingTeam: facts.scoreboard.battingTeam,
    bowlingTeam: facts.scoreboard.bowlingTeam,
    score: `${facts.scoreboard.runs}/${facts.scoreboard.wickets}`,
    runs: facts.scoreboard.runs,
    wickets: facts.scoreboard.wickets,
    overs: facts.scoreboard.overs,
    legalBalls: facts.scoreboard.legalBalls,
    runRate: facts.scoreboard.runRate,
    target: facts.scoreboard.target,
    requiredRuns: facts.scoreboard.requiredRuns,
    ballsRemaining: facts.scoreboard.ballsRemaining,
    requiredRunRate: facts.scoreboard.requiredRunRate,
    extras: facts.scoreboard.extras,
    fours: facts.scoreboard.fours,
    sixes: facts.scoreboard.sixes,
    partnership: facts.scoreboard.partnership,
    topScorer: facts.scoreboard.topScorer,
    topWicketTaker: facts.scoreboard.topWicketTaker,
    batters: facts.scoreboard.batters,
    bowlers: facts.scoreboard.bowlers,
    fallOfWickets: facts.scoreboard.fallOfWickets,
    lastOver: facts.scoreboard.overSummaries?.slice(-1)[0] || null,
    innings1Summary: facts.innings1,
  };

  if (!model) {
    const result = buildFallbackAnswer(cleanQuestion, facts);
    return {
      ...result,
      factsUsed: {
        score: compactFacts.score,
        overs: compactFacts.overs,
        runRate: compactFacts.runRate,
        topScorer: compactFacts.topScorer?.name || null,
        topWicketTaker: compactFacts.topWicketTaker?.name || null,
      },
    };
  }

  try {
    const prompt = [
      'You are Krikbuzz Live "Ask the Match", a strictly grounded cricket statistics assistant.',
      'RULES:',
      '1. Answer ONLY using the VERIFIED MATCH FACTS JSON below.',
      '2. Copy numbers EXACTLY from the JSON. Never estimate, invent, or recalculate statistics that contradict the JSON.',
      '3. If the question cannot be answered strictly from the JSON, reply with JSON: {"answer": "I cannot answer that from the available match data.", "refused": true}.',
      '4. Otherwise reply concisely in 1-3 sentences inside JSON: {"answer": "...", "refused": false}.',
      `VERIFIED MATCH FACTS: ${JSON.stringify(compactFacts)}`,
      `USER QUESTION: ${JSON.stringify(cleanQuestion)}`,
    ].join('\n');

    const result = await model.generateContent(prompt);
    const parsed = extractJsonObject(result.response?.text());
    if (parsed && typeof parsed.answer === 'string') {
      return {
        answer: parsed.answer.trim(),
        refused: Boolean(parsed.refused),
        source: 'gemini',
        factsUsed: {
          score: compactFacts.score,
          overs: compactFacts.overs,
          runRate: compactFacts.runRate,
          topScorer: compactFacts.topScorer?.name || null,
          topWicketTaker: compactFacts.topWicketTaker?.name || null,
        },
      };
    }

    const fallback = buildFallbackAnswer(cleanQuestion, facts);
    return {
      ...fallback,
      factsUsed: {
        score: compactFacts.score,
        overs: compactFacts.overs,
        runRate: compactFacts.runRate,
      },
    };
  } catch (err) {
    console.warn('[AI Ask] Falling back due to Gemini error:', err?.message);
    const fallback = buildFallbackAnswer(cleanQuestion, facts);
    return {
      ...fallback,
      factsUsed: {
        score: compactFacts.score,
        overs: compactFacts.overs,
        runRate: compactFacts.runRate,
        topScorer: compactFacts.topScorer?.name || null,
        topWicketTaker: compactFacts.topWicketTaker?.name || null,
      },
    };
  }
}

export async function generateInningsSummary(innings, stats) {
  const score = `${stats.runs}/${stats.wickets}`;
  const fallbackHighlights = [
    `${stats.battingTeam} finished Innings ${innings} on ${score} in ${stats.overs} overs (RR ${stats.runRate}).`,
    stats.topScorer
      ? `Top scorer: ${stats.topScorer.name} with ${stats.topScorer.runs} off ${stats.topScorer.balls} balls (${stats.topScorer.fours}x4, ${stats.topScorer.sixes}x6).`
      : `Boundary tally: ${stats.fours} fours and ${stats.sixes} sixes.`,
    stats.topWicketTaker
      ? `Bowling standout: ${stats.topWicketTaker.name} claimed ${stats.topWicketTaker.wickets}/${stats.topWicketTaker.runs} in ${stats.topWicketTaker.overs} overs.`
      : `${stats.bowlingTeam} conceded ${stats.extras?.total ?? 0} extras across the innings.`,
  ];

  const model = getModel();
  if (!model) {
    return {
      innings,
      battingTeam: stats.battingTeam,
      score,
      overs: stats.overs,
      headline: `${stats.battingTeam} post ${score} (${stats.overs} ov)`,
      highlights: fallbackHighlights,
      source: 'fallback',
      generatedAt: new Date(),
    };
  }

  try {
    const facts = {
      innings,
      battingTeam: stats.battingTeam,
      bowlingTeam: stats.bowlingTeam,
      score,
      overs: stats.overs,
      runRate: stats.runRate,
      topScorer: stats.topScorer,
      topWicketTaker: stats.topWicketTaker,
      fours: stats.fours,
      sixes: stats.sixes,
      extras: stats.extras,
    };

    const prompt = [
      'Summarize this completed cricket innings using ONLY the verified JSON facts below.',
      'Return strict JSON: {"headline": "short 6-10 word headline", "highlights": ["highlight 1", "highlight 2", "highlight 3"]}.',
      'Every number must come directly from the JSON.',
      `INNINGS FACTS: ${JSON.stringify(facts)}`,
    ].join('\n');

    const result = await model.generateContent(prompt);
    const parsed = extractJsonObject(result.response?.text());
    if (parsed && typeof parsed.headline === 'string' && Array.isArray(parsed.highlights) && parsed.highlights.length >= 3) {
      return {
        innings,
        battingTeam: stats.battingTeam,
        score,
        overs: stats.overs,
        headline: parsed.headline.trim(),
        highlights: parsed.highlights.slice(0, 3).map((h) => String(h).trim()),
        source: 'gemini',
        generatedAt: new Date(),
      };
    }
  } catch (err) {
    console.warn('[AI Innings Summary] Falling back:', err?.message);
  }

  return {
    innings,
    battingTeam: stats.battingTeam,
    score,
    overs: stats.overs,
    headline: `${stats.battingTeam} post ${score} (${stats.overs} ov)`,
    highlights: fallbackHighlights,
    source: 'fallback',
    generatedAt: new Date(),
  };
}

