export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completedOvers = Math.floor(safeBalls / 6);
  const remainingBalls = safeBalls % 6;
  return `${completedOvers}.${remainingBalls}`;
}

export function calculateRunRate(runs, legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  if (safeBalls === 0) return 0;
  return Number(((runs * 6) / safeBalls).toFixed(2));
}

export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePredictionBucket(predicted, actual) {
  if (predicted === actual) return 10;
  const pIdx = PREDICTION_BUCKETS.indexOf(predicted);
  const aIdx = PREDICTION_BUCKETS.indexOf(actual);
  if (pIdx === -1 || aIdx === -1) return 0;
  if (Math.abs(pIdx - aIdx) === 1) return 3;
  return 0;
}

export function formatDismissal(wicket, bowler) {
  if (!wicket?.fell) return 'not out';
  switch (wicket.type) {
    case 'bowled':
      return `b ${bowler}`;
    case 'caught':
      return `c field b ${bowler}`;
    case 'lbw':
      return `lbw b ${bowler}`;
    case 'stumped':
      return `st wk b ${bowler}`;
    case 'run_out':
      return 'run out';
    default:
      return 'out';
  }
}

export function computeInningsStats(balls = [], totalOvers = 20, defaults = {}) {
  const ordered = [...balls].sort((a, b) => a.seq - b.seq);

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let fours = 0;
  let sixes = 0;
  let dotBalls = 0;
  let partnershipRuns = 0;
  let partnershipBalls = 0;

  const extras = {
    total: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
  };

  const batterMap = new Map();
  const bowlerMap = new Map();
  const overMap = new Map();
  const fallOfWickets = [];

  const getBatter = (name) => {
    if (!batterMap.has(name)) {
      batterMap.set(name, {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        out: false,
        dismissal: 'not out',
      });
    }
    return batterMap.get(name);
  };

  const getBowler = (name) => {
    if (!bowlerMap.has(name)) {
      bowlerMap.set(name, {
        name,
        legalBalls: 0,
        overs: '0.0',
        runs: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
        dots: 0,
      });
    }
    return bowlerMap.get(name);
  };

  for (const ball of ordered) {
    const ballTotal = Number(ball.totalRuns) || 0;
    const batterRuns = Number(ball.batterRuns) || 0;
    const extraType = ball.extras?.type || 'none';
    const extraRuns = Number(ball.extras?.runs) || 0;

    runs += ballTotal;
    if (ball.legalBall) {
      legalBalls += 1;
      partnershipBalls += 1;
    }

    partnershipRuns += ballTotal;

    if (extraRuns > 0) {
      extras.total += extraRuns;
      if (extraType === 'wide') extras.wides += extraRuns;
      if (extraType === 'no_ball') extras.noBalls += extraRuns;
      if (extraType === 'bye') extras.byes += extraRuns;
      if (extraType === 'leg_bye') extras.legByes += extraRuns;
    }

    if (ball.isFour) fours += 1;
    if (ball.isSix) sixes += 1;
    if (ball.legalBall && ballTotal === 0 && !ball.wicket?.fell) dotBalls += 1;

    // Batter stats (wides do not count as balls faced)
    const striker = getBatter(ball.batter);
    getBatter(ball.nonStriker);
    if (extraType !== 'wide') {
      striker.balls += 1;
    }
    striker.runs += batterRuns;
    if (ball.isFour) striker.fours += 1;
    if (ball.isSix) striker.sixes += 1;

    // Bowler stats (byes/leg-byes not charged to bowler)
    const bowler = getBowler(ball.bowler);
    if (ball.legalBall) bowler.legalBalls += 1;
    const bowlerConceded =
      batterRuns + (extraType === 'wide' || extraType === 'no_ball' ? extraRuns : 0);
    bowler.runs += bowlerConceded;
    if (extraType === 'wide') bowler.wides += 1;
    if (extraType === 'no_ball') bowler.noBalls += 1;
    if (ball.legalBall && bowlerConceded === 0) bowler.dots += 1;

    // Wickets
    if (ball.wicket?.fell) {
      wickets += 1;
      const outName = ball.wicket.playerOut || ball.batter;
      const outBatter = getBatter(outName);
      outBatter.out = true;
      outBatter.dismissal = formatDismissal(ball.wicket, ball.bowler);

      if (ball.wicket.bowlerCredited) {
        bowler.wickets += 1;
      }

      fallOfWickets.push({
        wicketNumber: wickets,
        player: outName,
        runs,
        overLabel: ball.overLabel,
        bowler: ball.bowler,
        type: ball.wicket.type,
      });

      partnershipRuns = 0;
      partnershipBalls = 0;
    }

    // Over breakdown
    if (!overMap.has(ball.over)) {
      overMap.set(ball.over, {
        over: ball.over,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        completed: false,
        bucket: null,
        bowler: ball.bowler,
        balls: [],
      });
    }
    const overEntry = overMap.get(ball.over);
    overEntry.runs += ballTotal;
    if (ball.wicket?.fell) overEntry.wickets += 1;
    if (ball.legalBall) overEntry.legalBalls += 1;
    overEntry.completed = overEntry.legalBalls >= 6;
    overEntry.bucket = getBucketForRuns(overEntry.runs);
    overEntry.balls.push({
      seq: ball.seq,
      overLabel: ball.overLabel,
      outcome: ball.outcome,
      totalRuns: ballTotal,
      legalBall: ball.legalBall,
      isWicket: Boolean(ball.wicket?.fell),
      isFour: Boolean(ball.isFour),
      isSix: Boolean(ball.isSix),
    });
  }

  const batters = Array.from(batterMap.values()).map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(2)) : 0,
  }));

  const bowlers = Array.from(bowlerMap.values()).map((b) => ({
    ...b,
    overs: formatOvers(b.legalBalls),
    economy: calculateRunRate(b.runs, b.legalBalls),
  }));

  const overSummaries = Array.from(overMap.values()).sort((a, b) => a.over - b.over);
  const maxLegalBalls = totalOvers * 6;
  const isComplete = wickets >= 10 || legalBalls >= maxLegalBalls;

  const currentOver = isComplete ? totalOvers : Math.floor(legalBalls / 6) + 1;
  const startedOvers = overSummaries.map((o) => o.over);
  const nextUnstartedOver = isComplete
    ? null
    : (() => {
        const candidate = Math.floor(legalBalls / 6) + 1;
        if (!overMap.has(candidate)) return candidate;
        return candidate + 1 <= totalOvers ? candidate + 1 : null;
      })();

  const topScorer =
    batters.length > 0
      ? [...batters].sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate)[0]
      : null;

  const bowlersWithWickets = bowlers.filter((b) => b.wickets > 0);
  const topWicketTaker =
    bowlersWithWickets.length > 0
      ? [...bowlersWithWickets].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0]
      : null;

  const lastBall = ordered.length > 0 ? ordered[ordered.length - 1] : null;
  const currentBatters = batters.filter((b) => !b.out).slice(-2);

  return {
    battingTeam: lastBall?.battingTeam || defaults.battingTeam || '',
    bowlingTeam: lastBall?.bowlingTeam || defaults.bowlingTeam || '',
    runs,
    wickets,
    legalBalls,
    totalBallsRecorded: ordered.length,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
    extras,
    fours,
    sixes,
    dotBalls,
    partnership: { runs: partnershipRuns, balls: partnershipBalls },
    batters,
    bowlers,
    currentBatters,
    currentBowler: lastBall ? lastBall.bowler : null,
    overSummaries,
    fallOfWickets,
    topScorer,
    topWicketTaker,
    recentBalls: ordered.slice(-12),
    lastBall,
    lastSeq: lastBall ? lastBall.seq : 0,
    currentOver,
    startedOvers,
    openPredictionOver: nextUnstartedOver,
    isComplete,
  };
}

export function buildMatchSnapshot(match, cycleBalls = []) {
  const innings1Balls = cycleBalls.filter((b) => b.innings === 1);
  const innings2Balls = cycleBalls.filter((b) => b.innings === 2);

  const activeInnings = match.currentInnings || 1;
  const activeBalls = activeInnings === 1 ? innings1Balls : innings2Balls;

  const homeName = match.teams?.home?.name || 'Home';
  const awayName = match.teams?.away?.name || 'Away';

  const innings1 = computeInningsStats(innings1Balls, match.totalOvers, {
    battingTeam: homeName,
    bowlingTeam: awayName,
  });

  const innings2 =
    innings2Balls.length > 0 || activeInnings === 2
      ? computeInningsStats(innings2Balls, match.totalOvers, {
          battingTeam: awayName,
          bowlingTeam: homeName,
        })
      : null;

  const currentStats = activeInnings === 1 ? innings1 : innings2 || computeInningsStats([], match.totalOvers, {
    battingTeam: awayName,
    bowlingTeam: homeName,
  });

  let target = null;
  let requiredRuns = null;
  let ballsRemaining = Math.max(0, match.totalOvers * 6 - currentStats.legalBalls);
  let requiredRunRate = null;

  if (activeInnings === 2 && innings1.legalBalls > 0) {
    target = innings1.runs + 1;
    requiredRuns = Math.max(0, target - currentStats.runs);
    requiredRunRate =
      ballsRemaining > 0 && requiredRuns > 0
        ? calculateRunRate(requiredRuns, ballsRemaining)
        : 0;
  }

  return {
    id: match.matchId,
    matchId: match.matchId,
    title: match.title,
    shortTitle: match.shortTitle,
    series: match.series,
    venue: match.venue,
    format: match.format,
    totalOvers: match.totalOvers,
    status: match.status,
    toss: match.toss,
    teams: match.teams,
    currentCycle: match.currentCycle,
    currentInnings: activeInnings,
    currentOver: currentStats.currentOver,
    openPredictionOver: currentStats.openPredictionOver,
    runs: currentStats.runs,
    wickets: currentStats.wickets,
    overs: currentStats.overs,
    runRate: currentStats.runRate,
    lastSeq: match.lastSeq,
    simulatorEnabled: match.simulatorEnabled,
    lastInningsSummary: match.lastInningsSummary || null,
    result: match.result,
    scoreboard: {
      battingTeam: currentStats.battingTeam,
      bowlingTeam: currentStats.bowlingTeam,
      runs: currentStats.runs,
      wickets: currentStats.wickets,
      overs: currentStats.overs,
      legalBalls: currentStats.legalBalls,
      runRate: currentStats.runRate,
      target,
      requiredRuns,
      ballsRemaining,
      requiredRunRate,
      currentOver: currentStats.currentOver,
      openPredictionOver: currentStats.openPredictionOver,
      startedOvers: currentStats.startedOvers,
      partnership: currentStats.partnership,
      extras: currentStats.extras,
      fours: currentStats.fours,
      sixes: currentStats.sixes,
      dotBalls: currentStats.dotBalls,
      currentBatters: currentStats.currentBatters,
      currentBowler: currentStats.currentBowler,
      recentBalls: currentStats.recentBalls,
      lastBall: currentStats.lastBall,
      topScorer: currentStats.topScorer,
      topWicketTaker: currentStats.topWicketTaker,
      batters: currentStats.batters,
      bowlers: currentStats.bowlers,
      overSummaries: currentStats.overSummaries,
      fallOfWickets: currentStats.fallOfWickets,
    },
    innings1: {
      battingTeam: innings1.battingTeam,
      bowlingTeam: innings1.bowlingTeam,
      runs: innings1.runs,
      wickets: innings1.wickets,
      overs: innings1.overs,
      legalBalls: innings1.legalBalls,
      runRate: innings1.runRate,
      topScorer: innings1.topScorer,
      topWicketTaker: innings1.topWicketTaker,
    },
    innings2: innings2
      ? {
          battingTeam: innings2.battingTeam,
          bowlingTeam: innings2.bowlingTeam,
          runs: innings2.runs,
          wickets: innings2.wickets,
          overs: innings2.overs,
          legalBalls: innings2.legalBalls,
          runRate: innings2.runRate,
          topScorer: innings2.topScorer,
          topWicketTaker: innings2.topWicketTaker,
        }
      : null,
  };
}
