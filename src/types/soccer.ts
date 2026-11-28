import type { GameExcitement } from './nba';

export type SoccerLeagueKey =
  | 'ucl'
  | 'epl'
  | 'laliga'
  | 'seriea'
  | 'bundesliga'
  | 'ligue1';

export type SoccerLeagueFilter = 'all' | SoccerLeagueKey;

export type SoccerGameState = 'pre' | 'in' | 'post';

export interface SoccerGoalSummaryItem {
  minute: string;
  playerId?: string;
  playerNameCn: string;
  teamSide: 'home' | 'away';
  isPenalty?: boolean;
  isOwnGoal?: boolean;
}

export interface SoccerTeamSide {
  id: string;
  abbr: string;
  nameCn: string;
  fullNameCn: string;
  nameEn: string;
  logo: string;
  color: string;
  record: string;
  form?: string;
  score: number | null;
  shootoutScore?: number | null;
  aggregateScore?: number | null;
  winner: boolean;
  redCards: number;
}

export interface SoccerLiveMiniStats {
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
}

export interface NormalizedSoccerMatch {
  id: string;
  leagueKey: SoccerLeagueKey | 'other';
  leagueSlug: string;
  leagueNameCn: string;
  leagueShortCn: string;
  stageNoteCn?: string;
  startTimeIso: string;
  beijingDate: string;
  beijingTime: string;
  state: SoccerGameState;
  statusText: string;
  period: number;
  displayClock: string;
  home: SoccerTeamSide;
  away: SoccerTeamSide;
  venue?: string;
  halftimeScore?: string;
  goals: SoccerGoalSummaryItem[];
  liveStats?: SoccerLiveMiniStats;
  lastAction?: string;
  scoringSide?: 'home' | 'away';
  excitement?: GameExcitement;
  isSimulated?: boolean;
}

export interface SoccerScoreboardResponse {
  date: string;
  league: SoccerLeagueFilter;
  fetchedAt: string;
  fromCache?: boolean;
  immutable?: boolean;
  liveCount: number;
  matches: NormalizedSoccerMatch[];
}

export interface SoccerUpcomingDateGroup {
  date: string;
  matches: NormalizedSoccerMatch[];
}

export interface SoccerUpcomingResponse {
  todayBeijing: string;
  league: SoccerLeagueFilter;
  fetchedAt: string;
  fromCache?: boolean;
  liveCount: number;
  totalUpcoming: number;
  liveMatches: NormalizedSoccerMatch[];
  upcomingGroups: SoccerUpcomingDateGroup[];
  recentCompletedDate: string | null;
  recentCompletedCount: number;
  recentCompletedMatches: NormalizedSoccerMatch[];
}

export type SoccerKeyEventKind =
  | 'goal'
  | 'penalty_goal'
  | 'own_goal'
  | 'penalty_miss'
  | 'yellow_card'
  | 'red_card'
  | 'substitution'
  | 'var'
  | 'period';

export interface SoccerKeyEventItem {
  id: string;
  kind: SoccerKeyEventKind;
  clock: string;
  period: number;
  teamSide?: 'home' | 'away';
  teamId?: string;
  primaryPlayerId?: string;
  primaryPlayerCn?: string;
  secondaryPlayerId?: string;
  secondaryPlayerCn?: string;
  detailCn: string;
  isScoring?: boolean;
  isShootout?: boolean;
}

export interface SoccerLineupPlayer {
  id: string;
  name: string;
  nameCn: string;
  jersey: string;
  positionCode: string;
  positionCn: string;
  starter: boolean;
  formationPlace: number;
  subbedIn: boolean;
  subbedOut: boolean;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
  headshot?: string;
}

export interface SoccerTeamLineup {
  formation: string;
  starters: SoccerLineupPlayer[];
  bench: SoccerLineupPlayer[];
}

export interface SoccerComparisonStat {
  key: string;
  labelCn: string;
  homeDisplay: string;
  awayDisplay: string;
  homeVal: number;
  awayVal: number;
  higherIsBetter?: boolean;
}

export interface SoccerRecentFormMatch {
  id: string;
  beijingDate: string;
  competitionCn: string;
  isHome: boolean;
  opponentId: string;
  opponentNameCn: string;
  opponentLogo: string;
  scoreText: string;
  result: 'W' | 'D' | 'L';
}

export interface SoccerCommentaryItem {
  sequence: number;
  clock: string;
  text: string;
}

export interface SoccerMatchDetailResponse {
  match: NormalizedSoccerMatch;
  homeLineup: SoccerTeamLineup;
  awayLineup: SoccerTeamLineup;
  events: SoccerKeyEventItem[];
  stats: SoccerComparisonStat[];
  homeRecent: SoccerRecentFormMatch[];
  awayRecent: SoccerRecentFormMatch[];
  h2h: SoccerRecentFormMatch[];
  venueCity?: string;
  attendance?: number;
  referee?: string;
  commentary: SoccerCommentaryItem[];
  fetchedAt: string;
}

export type SoccerZoneType =
  | 'ucl'
  | 'ucl_qual'
  | 'uel'
  | 'uecl'
  | 'playoff_seeded'
  | 'playoff_unseeded'
  | 'relegation_playoff'
  | 'relegation'
  | 'eliminated'
  | 'none';

export interface SoccerStandingZone {
  type: SoccerZoneType;
  labelCn: string;
}

export interface SoccerStandingRow {
  rank: number;
  team: {
    id: string;
    abbr: string;
    nameCn: string;
    fullNameCn: string;
    nameEn: string;
    logo: string;
    color: string;
  };
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  goalDiffDisplay: string;
  points: number;
  zone: SoccerStandingZone;
}

export interface SoccerLeaderRow {
  rank: number;
  playerId: string;
  name: string;
  nameCn: string;
  jersey?: string;
  teamId: string;
  teamAbbr: string;
  teamNameCn: string;
  teamLogo: string;
  teamColor: string;
  appearances: number;
  goals: number;
  assists: number;
  value: number;
}

export interface SoccerStandingsResponse {
  leagueKey: SoccerLeagueKey;
  leagueNameCn: string;
  seasonLabel: string;
  fetchedAt: string;
  rows: SoccerStandingRow[];
  scorers: SoccerLeaderRow[];
  assists: SoccerLeaderRow[];
}

export interface SoccerTeamHubSeed {
  id: string;
  nameCn?: string;
  logo?: string;
  color?: string;
  leagueKey?: SoccerLeagueKey;
}

export interface SoccerTeamSquadMember {
  id: string;
  name: string;
  nameCn: string;
  jersey: string;
  positionGroup: 'GK' | 'DEF' | 'MID' | 'FWD';
  positionCn: string;
  age?: number;
  heightCm?: number;
  nationalityCn?: string;
  flagLogo?: string;
  headshot?: string;
}

export interface SoccerTeamScheduleItem {
  id: string;
  beijingDate: string;
  beijingTime: string;
  competitionCn: string;
  leagueKey: SoccerLeagueKey | 'other';
  isHome: boolean;
  opponentId: string;
  opponentNameCn: string;
  opponentLogo: string;
  state: SoccerGameState;
  statusText: string;
  teamScore: number | null;
  oppScore: number | null;
  result: 'W' | 'D' | 'L' | null;
}

export interface SoccerTeamHubResponse {
  team: {
    id: string;
    abbr: string;
    nameCn: string;
    fullNameCn: string;
    nameEn: string;
    logo: string;
    color: string;
    defaultLeagueKey?: SoccerLeagueKey;
    defaultLeagueCn?: string;
    standingSummary?: string;
    recordSummary?: string;
  };
  recentResults: SoccerTeamScheduleItem[];
  upcomingFixtures: SoccerTeamScheduleItem[];
  squad: SoccerTeamSquadMember[];
  fetchedAt: string;
}

export interface SoccerPlayerSeed {
  id: string;
  name?: string;
  nameCn: string;
  headshot?: string;
  jersey?: string;
  positionCn?: string;
  teamId?: string;
  teamNameCn?: string;
  teamLogo?: string;
  teamColor?: string;
}

export interface SoccerPlayerCompetitionSplit {
  competitionCn: string;
  leagueSlug: string;
  appearances: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  saves: number;
}

export interface SoccerPlayerMatchLogItem {
  eventId: string;
  beijingDate: string;
  competitionCn: string;
  isHome: boolean;
  opponentId: string;
  opponentNameCn: string;
  opponentLogo: string;
  scoreText: string;
  result: 'W' | 'D' | 'L';
  started: boolean;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  foulsCommitted: number;
  foulsSuffered: number;
  yellowCards: number;
  redCards: number;
  saves: number;
  impactScore: number;
}

export interface SoccerPlayerProfileResponse {
  player: {
    id: string;
    name: string;
    nameCn: string;
    jersey?: string;
    positionCode: string;
    positionGroup: 'GK' | 'DEF' | 'MID' | 'FWD';
    positionCn: string;
    age?: number;
    heightCm?: number;
    nationalityCn?: string;
    flagLogo?: string;
    headshot?: string;
    teamId: string;
    teamNameCn: string;
    teamLogo: string;
    teamColor: string;
  };
  seasonLabel: string;
  totals: {
    appearances: number;
    goals: number;
    assists: number;
    shots: number;
    shotsOnTarget: number;
    yellowCards: number;
    redCards: number;
    saves: number;
    avgImpact: number;
  };
  splits: SoccerPlayerCompetitionSplit[];
  matches: SoccerPlayerMatchLogItem[];
  fetchedAt: string;
}
