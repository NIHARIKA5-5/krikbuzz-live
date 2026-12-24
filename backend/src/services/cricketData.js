
import { env } from '../config/env.js';

const API_URL = 'https://api.cricapi.com/v1/currentMatches';

let cachedMatches = [];
let lastFetchedAt = 0;
const CACHE_DURATION = 60 * 1000; // 60 seconds

const ALL_MATCHES_API_URL = 'https://api.cricapi.com/v1/matches';
const SCHEDULE_CACHE_DURATION = 6 * 60 * 60 * 1000; // 6 hours

let scheduledMatches = [];
let lastScheduleFetchAt = 0;

export async function getRealCricketMatches() {
  if (!env.cricketApiKey) {
    return {
      matches: [],
      source: 'not_configured',
    };
  }

  // Avoid using the free API quota on every website request.
  if (Date.now() - lastFetchedAt < CACHE_DURATION) {
    return {
      matches: cachedMatches,
      source: 'cache',
    };
  }

  const url = new URL(API_URL);
  url.searchParams.set('apikey', env.cricketApiKey);
  url.searchParams.set('offset', '0');

  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Cricket API request failed: ${response.status}`);
  }

  const result = await response.json();

  if (result.status !== 'success' || !Array.isArray(result.data)) {
    throw new Error('Invalid response from Cricket Data API.');
  }

  cachedMatches = result.data.map((match) => ({
    matchId: `real-${match.id}`,
    externalId: match.id,
    seriesId: match.series_id || null,
    title: match.name,
    matchType: match.matchType,
    teams: match.teams || [],
    status: match.status || 'Status unavailable',
    venue: match.venue || 'Venue unavailable',
    date: match.date || null,
    dateTimeGMT: match.dateTimeGMT || null,
    score: (match.score || []).map((innings) => ({
      team: innings.inning || 'Unknown innings',
      runs: innings.r ?? null,
      wickets: innings.w ?? null,
      overs: innings.o ?? null,
    })),
    source: 'cricketdata',
    fantasyEnabled: Boolean(match.fantasyEnabled),
  }));

  lastFetchedAt = Date.now();

  return {
    matches: cachedMatches,
    source: 'cricketdata',
  };
}
export async function getUpcomingCricketMatches() {
  if (!env.cricketApiKey) {
    return [];
  }

  // Reuse cached fixtures for six hours.
  if (Date.now() - lastScheduleFetchAt < SCHEDULE_CACHE_DURATION) {
    return scheduledMatches;
  }

  const url = new URL(ALL_MATCHES_API_URL);
  url.searchParams.set('apikey', env.cricketApiKey);
  url.searchParams.set('offset', '0');

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Scheduled matches API failed: ${response.status}`);
  }

  const result = await response.json();

  if (result.status !== 'success' || !Array.isArray(result.data)) {
    throw new Error('Invalid scheduled matches API response.');
  }

  const now = Date.now();

  scheduledMatches = result.data
    .filter((match) => {
      const matchDate = new Date(
        match.dateTimeGMT || match.date
      ).getTime();

      return (
        Number.isFinite(matchDate) &&
        matchDate > now &&
        !/won|lost|tied|draw|no result|abandoned|complete/i.test(
          match.status || ''
        )
      );
    })
    .map((match) => ({
      matchId: `real-${match.id}`,
      externalId: match.id,
      seriesId: match.series_id || null,
      title: match.name,
      matchType: match.matchType,
      teams: match.teams || [],
      status: match.status || 'Upcoming',
      venue: match.venue || 'Venue unavailable',
      date: match.date || null,
      dateTimeGMT: match.dateTimeGMT || null,
      score: [],
      source: 'cricketdata',
      fantasyEnabled: Boolean(match.fantasyEnabled),
    }));

  lastScheduleFetchAt = Date.now();

  return scheduledMatches;
}
