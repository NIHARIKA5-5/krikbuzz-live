import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Scoreboard } from '../components/Scoreboard.jsx';

describe('Scoreboard component', () => {
  it('renders live runs, wickets, overs, run rate, active players, and recent balls', () => {
    const match = {
      matchId: 'demo',
      title: 'India vs Australia — 1st T20I',
      series: 'Border-Gavaskar T20 Challenge',
      venue: 'Wankhede Stadium, Mumbai',
      totalOvers: 20,
      status: 'live',
      currentInnings: 1,
      lastSeq: 4,
      scoreboard: {
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        runs: 21,
        wickets: 1,
        overs: '0.4',
        runRate: 31.5,
        target: null,
        partnership: { runs: 11, balls: 2 },
        fours: 2,
        sixes: 1,
        currentBatters: [
          { name: 'Virat Kohli', runs: 10, balls: 2 },
          { name: 'Yashasvi Jaiswal', runs: 1, balls: 1 },
        ],
        currentBowler: 'Mitchell Starc',
        bowlers: [{ name: 'Mitchell Starc', wickets: 1, runs: 21, overs: '0.4', economy: 31.5 }],
        recentBalls: [
          { seq: 1, overLabel: '0.1', outcome: '4' },
          { seq: 2, overLabel: '0.2', outcome: '6' },
          { seq: 3, overLabel: '0.3', outcome: 'W' },
          { seq: 4, overLabel: '0.4', outcome: '1' },
        ],
        lastBall: { batter: 'Yashasvi Jaiswal', outcome: '1' },
      },
    };

    render(
      <Scoreboard
        match={match}
        lastBallEvent={{ seq: 4, outcome: '1', at: Date.now() }}
        connectionState="live"
      />
    );

    expect(screen.getByText('India vs Australia — 1st T20I')).toBeInTheDocument();
    expect(screen.getAllByText(/21/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/0\.4/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('31.50')).toBeInTheDocument();
    expect(screen.getByText('Virat Kohli')).toBeInTheDocument();
    expect(screen.getByText('Mitchell Starc')).toBeInTheDocument();
    expect(screen.getByText('WS Connected')).toBeInTheDocument();
    expect(screen.getByText('SEQ #4')).toBeInTheDocument();
  });
});
