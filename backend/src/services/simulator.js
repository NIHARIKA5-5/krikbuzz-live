import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { env } from '../config/env.js';
import { buildMatchSnapshot, computeInningsStats } from './scoring.js';
import { generateBallCommentary, generateInningsSummary } from './ai.js';
import { settleOverPredictions, getLeaderboard } from './predictions.js';
import {
  broadcastBall,
  broadcastCommentaryUpdate,
  broadcastInningsSummary,
  broadcastLeaderboardUpdate,
  broadcastMatchStatus,
} from '../realtime/socket.js';

const simulatorTimers = new Map();
const simulatingLocks = new Map();

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function generateDeliveryOutcome(forcedOutcome = null) {
  if (forcedOutcome) {
    return buildOutcomeSpec(forcedOutcome);
  }

  const r = Math.random();
  if (r < 0.24) return buildOutcomeSpec('0');
  if (r < 0.56) return buildOutcomeSpec('1');
  if (r < 0.69) return buildOutcomeSpec('2');
  if (r < 0.72) return buildOutcomeSpec('3');
  if (r < 0.83) return buildOutcomeSpec('4');
  if (r < 0.89) return buildOutcomeSpec('6');
  if (r < 0.935) return buildOutcomeSpec('WD');
  if (r < 0.96) return buildOutcomeSpec('NB');
  if (r < 0.972) return buildOutcomeSpec('LB1');
  return buildOutcomeSpec('W');
}

function buildOutcomeSpec(code) {
  const upper = String(code).toUpperCase();
  if (upper === '0') {
    return {
      outcome: '0',
      legalBall: true,
      batterRuns: 0,
      extras: { type: 'none', runs: 0 },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === '1' || upper === '2' || upper === '3') {
    return {
      outcome: upper,
      legalBall: true,
      batterRuns: Number(upper),
      extras: { type: 'none', runs: 0 },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === '4') {
    return {
      outcome: '4',
      legalBall: true,
      batterRuns: 4,
      extras: { type: 'none', runs: 0 },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === '6') {
    return {
      outcome: '6',
      legalBall: true,
      batterRuns: 6,
      extras: { type: 'none', runs: 0 },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === 'WD' || upper === 'WIDE') {
    const extraRuns = Math.random() < 0.12 ? 2 : 1;
    return {
      outcome: extraRuns === 1 ? 'WD' : `WD+${extraRuns - 1}`,
      legalBall: false,
      batterRuns: 0,
      extras: { type: 'wide', runs: extraRuns },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === 'NB' || upper === 'NO_BALL') {
    const batterRuns = pickRandom([0, 0, 1, 1, 4, 6]);
    return {
      outcome: batterRuns > 0 ? `NB+${batterRuns}` : 'NB',
      legalBall: false,
      batterRuns,
      extras: { type: 'no_ball', runs: 1 },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === 'LB1' || upper === 'LEG_BYE') {
    return {
      outcome: 'LB1',
      legalBall: true,
      batterRuns: 0,
      extras: { type: 'leg_bye', runs: 1 },
      wicket: { fell: false, type: 'none', playerOut: '', bowlerCredited: false },
    };
  }
  if (upper === 'W' || upper === 'WICKET') {
    const wType = pickRandom(['caught', 'caught', 'bowled', 'lbw', 'run_out', 'stumped']);
    return {
      outcome: 'W',
      legalBall: true,
      batterRuns: 0,
      extras: { type: 'none', runs: 0 },
      wicket: {
        fell: true,
        type: wType,
        playerOut: '',
        bowlerCredited: wType !== 'run_out',
      },
    };
  }
  return buildOutcomeSpec('1');
}

function resolveLineupState(inningsBalls, battingPlayers, bowlingPlayers) {
  let striker = battingPlayers[0] || 'Batter 1';
  let nonStriker = battingPlayers[1] || 'Batter 2';
  let nextBatterIdx = 2;

  const bowlerOrder = bowlingPlayers.slice(-5).reverse(); // 5 front-line bowlers
  const activeBowlers = bowlerOrder.length > 0 ? bowlerOrder : ['Bowler 1'];

  let legalBalls = 0;

  for (const ball of inningsBalls) {
    if (ball.wicket?.fell) {
      const outName = ball.wicket.playerOut || ball.batter;
      const incoming = battingPlayers[nextBatterIdx] || `Batter ${nextBatterIdx + 1}`;
      nextBatterIdx += 1;
      if (outName === striker) {
        striker = incoming;
      } else {
        nonStriker = incoming;
      }
    } else {
      // Swap strike on odd batter runs or leg-byes/byes
      const runsForSwap =
        ball.extras?.type === 'bye' || ball.extras?.type === 'leg_bye'
          ? ball.extras.runs
          : ball.batterRuns;
      if (runsForSwap % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    }

    if (ball.legalBall) {
      legalBalls += 1;
      if (legalBalls % 6 === 0) {
        // End of over strike swap
        [striker, nonStriker] = [nonStriker, striker];
      }
    }
  }

  const completedOvers = Math.floor(legalBalls / 6);
  const bowler = activeBowlers[completedOvers % activeBowlers.length];
  const over = completedOvers + 1;
  const ballInOver = (legalBalls % 6) + 1;

  return {
    striker,
    nonStriker,
    bowler,
    legalBalls,
    over,
    ballInOver,
  };
}

export async function simulateNextBall(matchId = 'demo', options = {}) {
  // Serialize simulation calls per match to keep overs & wickets consistent
  while (simulatingLocks.get(matchId)) {
    await simulatingLocks.get(matchId);
  }

  let releaseLock;
  const lockPromise = new Promise((resolve) => {
    releaseLock = resolve;
  });
  simulatingLocks.set(matchId, lockPromise);

  try {
    let match = await Match.findOne({ matchId });
    if (!match) {
      throw new Error(`Match '${matchId}' not found`);
    }

    if (match.status === 'scheduled') {
      match.status = 'live';
      await match.save();
    }

    // Load current cycle balls for the active innings
    let cycleBalls = await Ball.find({
      matchId,
      cycle: match.currentCycle,
    })
      .sort({ seq: 1 })
      .lean();

    let activeInnings = match.currentInnings;
    let innings1Balls = cycleBalls.filter((b) => b.innings === 1);
    let activeBalls = cycleBalls.filter((b) => b.innings === activeInnings);

    const battingTeamObj = activeInnings === 1 ? match.teams.home : match.teams.away;
    const bowlingTeamObj = activeInnings === 1 ? match.teams.away : match.teams.home;

    const lineup = resolveLineupState(
      activeBalls,
      battingTeamObj.players,
      bowlingTeamObj.players
    );

    const spec = generateDeliveryOutcome(options.forcedOutcome);
    const totalRuns = spec.batterRuns + spec.extras.runs;
    const isFour = spec.batterRuns === 4;
    const isSix = spec.batterRuns === 6;

    const newLegalCount = lineup.legalBalls + (spec.legalBall ? 1 : 0);
    const overLabel = spec.legalBall
      ? `${Math.floor((newLegalCount - 1) / 6)}.${((newLegalCount - 1) % 6) + 1}`
      : `${Math.floor(lineup.legalBalls / 6)}.${(lineup.legalBalls % 6) + 1}`;

    // Atomically increment sequence number so no two deliveries can ever share a seq
    const updatedMatch = await Match.findOneAndUpdate(
      { matchId },
      { $inc: { lastSeq: 1 } },
      { new: true }
    );
    const seq = updatedMatch.lastSeq;

    const ballDoc = await Ball.create({
      matchId,
      seq,
      cycle: updatedMatch.currentCycle,
      innings: activeInnings,
      over: lineup.over,
      ballInOver: Math.min(6, lineup.ballInOver),
      overLabel,
      legalBall: spec.legalBall,
      batterRuns: spec.batterRuns,
      extras: spec.extras,
      totalRuns,
      isBoundary: isFour || isSix,
      isFour,
      isSix,
      wicket: {
        ...spec.wicket,
        playerOut: spec.wicket.fell ? lineup.striker : '',
      },
      battingTeam: battingTeamObj.name,
      bowlingTeam: bowlingTeamObj.name,
      batter: lineup.striker,
      nonStriker: lineup.nonStriker,
      bowler: lineup.bowler,
      outcome: spec.outcome,
      commentary: '',
      commentarySource: 'pending',
      timestamp: new Date(),
    });

    const plainBall = ballDoc.toJSON();
    cycleBalls.push(plainBall);
    activeBalls.push(plainBall);
    if (activeInnings === 1) {
      innings1Balls.push(plainBall);
    }

    const activeStats = computeInningsStats(activeBalls, updatedMatch.totalOvers, {
      battingTeam: battingTeamObj.name,
      bowlingTeam: bowlingTeamObj.name,
    });

    // Check if the over just completed (6 legal deliveries) OR innings just ended
    const overCompleted =
      (spec.legalBall && newLegalCount % 6 === 0) || activeStats.isComplete;

    // Check 2nd innings target chased
    const innings1Stats = computeInningsStats(innings1Balls, updatedMatch.totalOvers, {
      battingTeam: updatedMatch.teams.home.name,
      bowlingTeam: updatedMatch.teams.away.name,
    });
    const targetChased =
      activeInnings === 2 &&
      innings1Stats.legalBalls > 0 &&
      activeStats.runs > innings1Stats.runs;

    const inningsEnded = activeStats.isComplete || targetChased;

    // Compute snapshot BEFORE switching innings so clients see the ball's exact innings score
    const snapshot = buildMatchSnapshot(updatedMatch, cycleBalls);

    // 1. Broadcast live ball immediately (NEVER delayed by Gemini AI!)
    broadcastBall(matchId, plainBall, snapshot.scoreboard);

    // 2. Settle predictions asynchronously right after an over completes
    if (overCompleted || inningsEnded) {
      settleOverPredictions({
        matchId,
        cycle: updatedMatch.currentCycle,
        innings: activeInnings,
        over: lineup.over,
      })
        .then(async (settled) => {
          if (settled.settledCount > 0) {
            const leaderboard = await getLeaderboard(matchId);
            broadcastLeaderboardUpdate(matchId, settled, leaderboard);
          }
        })
        .catch((err) => {
          console.error('[Simulator] Prediction settlement error:', err?.message);
        });
    }

    // 3. Handle innings transition / continuous demo match cycle
    if (inningsEnded && options.autoTransition !== false) {
      // G2: Generate 3-highlight AI innings summary asynchronously
      generateInningsSummary(activeInnings, activeStats)
        .then(async (summary) => {
          await Match.updateOne({ matchId }, { $set: { lastInningsSummary: summary } });
          broadcastInningsSummary(matchId, summary);
        })
        .catch((err) => {
          console.error('[Simulator] Innings summary error:', err?.message);
        });

      if (activeInnings === 1) {
        await Match.updateOne(
          { matchId },
          {
            $set: {
              currentInnings: 2,
              status: 'live',
              innings1Summary: {
                battingTeam: innings1Stats.battingTeam,
                bowlingTeam: innings1Stats.bowlingTeam,
                runs: innings1Stats.runs,
                wickets: innings1Stats.wickets,
                legalBalls: innings1Stats.legalBalls,
                overs: innings1Stats.overs,
                runRate: innings1Stats.runRate,
              },
              result: `${updatedMatch.teams.away.name} need ${innings1Stats.runs + 1} runs to win`,
            },
          }
        );
        broadcastMatchStatus(matchId, 'live', {
          message: `Innings break complete — ${updatedMatch.teams.away.name} need ${innings1Stats.runs + 1} runs to win!`,
          currentInnings: 2,
        });
      } else {
        const resultText = targetChased
          ? `${updatedMatch.teams.away.name} won by ${10 - activeStats.wickets} wickets`
          : activeStats.runs === innings1Stats.runs
          ? 'Match tied!'
          : `${updatedMatch.teams.home.name} won by ${innings1Stats.runs - activeStats.runs} runs`;

        // For the continuous demo match, seamlessly roll into a new cycle while keeping seq increasing
        if (matchId === 'demo') {
          await Match.updateOne(
            { matchId },
            {
              $inc: { currentCycle: 1 },
              $set: {
                currentInnings: 1,
                status: 'live',
                innings1Summary: null,
                result: `Previous match: ${resultText} — New innings underway`,
              },
            }
          );
          broadcastMatchStatus(matchId, 'live', {
            message: `${resultText}! Starting a new live demo match cycle.`,
            currentInnings: 1,
            result: resultText,
          });
        } else {
          await Match.updateOne(
            { matchId },
            {
              $set: {
                status: 'completed',
                result: resultText,
              },
            }
          );
          broadcastMatchStatus(matchId, 'completed', { result: resultText });
        }
      }
    }

    // 4. Generate one-line AI commentary asynchronously (never delays ball broadcast)
    if (options.syncCommentary) {
      const generated = await generateBallCommentary(plainBall);
      await Ball.updateOne(
        { _id: ballDoc._id },
        { $set: { commentary: generated.commentary, commentarySource: generated.source } }
      );
      plainBall.commentary = generated.commentary;
      plainBall.commentarySource = generated.source;
      broadcastCommentaryUpdate(matchId, plainBall.seq, generated.commentary, generated.source);
    } else {
      generateBallCommentary(plainBall)
        .then(async (generated) => {
          await Ball.updateOne(
            { _id: ballDoc._id },
            { $set: { commentary: generated.commentary, commentarySource: generated.source } }
          );
          broadcastCommentaryUpdate(
            matchId,
            plainBall.seq,
            generated.commentary,
            generated.source
          );
        })
        .catch((err) => {
          console.error('[Simulator] Async commentary failed:', err?.message);
        });
    }

    return { ball: plainBall, snapshot };
  } finally {
    simulatingLocks.delete(matchId);
    releaseLock();
  }
}

export function startSimulator(matchId = 'demo', intervalMs = env.simulatorIntervalMs) {
  if (simulatorTimers.has(matchId)) {
    return { running: true, intervalMs };
  }

  const safeInterval = Math.max(1000, Number(intervalMs) || 3000);
  const timer = setInterval(async () => {
    try {
      const match = await Match.findOne({ matchId }).lean();
      if (!match || !match.simulatorEnabled || match.status === 'completed') {
        return;
      }
      await simulateNextBall(matchId);
    } catch (err) {
      console.error(`[Simulator] Tick error for ${matchId}:`, err?.message);
    }
  }, safeInterval);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  simulatorTimers.set(matchId, timer);
  console.log(`[Simulator] Started live match '${matchId}' (${safeInterval}ms per ball)`);
  return { running: true, intervalMs: safeInterval };
}

export function stopSimulator(matchId = 'demo') {
  const timer = simulatorTimers.get(matchId);
  if (timer) {
    clearInterval(timer);
    simulatorTimers.delete(matchId);
  }
  return { running: false };
}

export function isSimulatorRunning(matchId = 'demo') {
  return simulatorTimers.has(matchId);
}

export function stopAllSimulators() {
  for (const [id, timer] of simulatorTimers.entries()) {
    clearInterval(timer);
    simulatorTimers.delete(id);
  }
}
