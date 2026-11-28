import type { GameExcitement } from './nba';

export type LolRegionFilter = 'all' | 'lpl' | 'lck' | 'intl';
export type LolMatchState = 'unstarted' | 'inProgress' | 'completed';

export interface LolTeamSide {
  id: string;
  code: string;
  name: string;
  logo: string;
  gameWins: number;
  record?: {
    wins: number;
    losses: number;
  };
}

export interface LolLiveRiftOverview {
  gameNumber: number;
  clockText: string;
  blueTeamCode: string;
  redTeamCode: string;
  blueKills: number;
  redKills: number;
  blueGold: number;
  redGold: number;
  goldDiff: number; // blueGold - redGold
  blueTowers: number;
  redTowers: number;
  blueDragons: number;
  redDragons: number;
  blueBarons: number;
  redBarons: number;
  blueDragonTypes?: string[];
  redDragonTypes?: string[];
  lastAction?: string;
  scoringSide?: 'teamA' | 'teamB';
}

export interface LolMatchCardData {
  id: string;
  startTimeIso: string;
  beijingDate: string;
  beijingTime: string;
  state: LolMatchState;
  statusText: string;
  leagueSlug: string;
  leagueName: string;
  leagueLogo: string;
  blockName: string;
  bestOf: number;
  teamA: LolTeamSide;
  teamB: LolTeamSide;
  isSimulated?: boolean;
  liveRift?: LolLiveRiftOverview;
  excitement?: GameExcitement;
}

export interface LolScheduleResponse {
  region: LolRegionFilter;
  matches: LolMatchCardData[];
  liveCount: number;
  simulate: boolean;
  ddVersion: string;
  fetchedAt: string;
}

export type LolRole = 'top' | 'jungle' | 'mid' | 'bottom' | 'support';

export interface LolPlayerItem {
  id: number;
  iconUrl: string;
  nameCn?: string;
  descCn?: string;
  totalGold?: number;
}

export interface LolRunePerkItem {
  id: number;
  nameCn: string;
  descCn?: string;
  iconUrl: string;
}

export interface LolPlayerRunes {
  keystoneId: number;
  keystoneNameCn: string;
  keystoneDescCn?: string;
  keystoneIcon: string;
  primaryStyleNameCn: string;
  primaryStyleIcon: string;
  subStyleNameCn?: string;
  subStyleIcon?: string;
  perks: LolRunePerkItem[];
}

export interface LolPlayerCombatStats {
  attackDamage: number;
  abilityPower: number;
  armor: number;
  magicResistance: number;
  attackSpeed: number;
  criticalChance: number;
  lifeSteal: number;
  tenacity: number;
}

/**
 * Six-axis normalized scores (0..100), ordered clockwise starting at 12 o'clock:
 * [输出转化, 团战参团, 生存KDA, 发育效率, 对线压制, 视野控制]
 */
export type LolRadarAxes = [number, number, number, number, number, number];

export interface LolPlayerGameStats {
  participantId: number;
  esportsPlayerId?: string;
  summonerName: string;
  displayName: string;
  playerHeadshot?: string;
  role: LolRole;
  roleCn: string;
  championId: string;
  championNameCn: string;
  championAvatar: string;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  creepScore: number;
  totalGold: number;
  gpm: number;
  cspm: number;
  goldShare: number; // 0..100
  damageShare: number; // 0..100
  damageConversion: number; // e.g. 125 (%)
  killParticipation: number; // 0..100
  wardsPlaced: number;
  wardsDestroyed: number;
  visionPerMin: number;
  goldAt15?: number;
  csAt15?: number;
  goldDiffAt15?: number;
  csDiffAt15?: number;
  levelDiffAt15?: number;
  rating: number; // 0..10.0
  isMvp?: boolean;
  isSvp?: boolean;
  radarAxes: LolRadarAxes;
  items: LolPlayerItem[];
  runes?: LolPlayerRunes;
  abilities?: ('Q' | 'W' | 'E' | 'R')[];
  combatStats?: LolPlayerCombatStats;
}

export interface LolGoldDiffPoint {
  minute?: number;
  minuteLabel: string;
  goldDiff: number; // positive = blue lead, negative = red lead
  blueGold?: number;
  redGold?: number;
  eventNote?: string;
  eventSide?: 'blue' | 'red';
}

export interface LolGameVod {
  provider: string;
  locale: string;
  url: string;
  startSec?: number;
  bilibiliSearchUrl: string;
}

export interface LolSingleGameSummary {
  gameId: string;
  gameNumber: number;
  state: 'completed' | 'inProgress' | 'unstarted' | 'unneeded';
  durationText: string;
  durationMinutes?: number;
  patchVersion?: string;
  winnerSide?: 'blue' | 'red';
  vod?: LolGameVod;
  blueTeam: {
    id: string;
    code: string;
    name: string;
    logo: string;
    totalGold: number;
    totalKills: number;
    towers: number;
    inhibitors: number;
    barons: number;
    dragons: string[];
    players: LolPlayerGameStats[];
  };
  redTeam: {
    id: string;
    code: string;
    name: string;
    logo: string;
    totalGold: number;
    totalKills: number;
    towers: number;
    inhibitors: number;
    barons: number;
    dragons: string[];
    players: LolPlayerGameStats[];
  };
  goldSeries: LolGoldDiffPoint[];
}

export interface LolGameNavItem {
  gameId: string;
  number: number;
  state: 'completed' | 'inProgress' | 'unstarted' | 'unneeded';
  blueTeamId: string;
  redTeamId: string;
}

export interface LolPregamePlayerProfile {
  id?: string;
  displayName: string;
  headshot?: string;
  role: LolRole;
  roleCn: string;
  games: number;
  kda: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  avgGpm: number;
  avgDamageShare: number;
  avgKillParticipation: number;
  avgGoldDiffAt15: number | null;
  avgRating: number;
  radarAxes: LolRadarAxes;
  signatureChampions: LolSignatureChampion[];
}

export interface LolPregameTeamProfile {
  id: string;
  code: string;
  name: string;
  logo: string;
  standingSummary?: string;
  recordSummary?: string;
  winRatePct: number;
  recentForm: ('W' | 'L')[];
  recentMatches: LolTeamScheduleItem[];
  avgGameDurationMin: number | null;
  avgKillsPerGame: number | null;
  teamRadarAxes: LolRadarAxes;
  starters: LolPregamePlayerProfile[];
}

export interface LolPregameH2HItem {
  id: string;
  beijingDate: string;
  leagueName: string;
  bestOf: number;
  teamAWins: number;
  teamBWins: number;
  winnerCode: string;
}

export interface LolPregamePreviewData {
  winPredictor: {
    teamAPct: number;
    teamBPct: number;
  };
  teamA: LolPregameTeamProfile;
  teamB: LolPregameTeamProfile;
  h2h: {
    teamAWins: number;
    teamBWins: number;
    matches: LolPregameH2HItem[];
  };
}

export interface LolMatchDetailResponse {
  match: LolMatchCardData;
  gamesNav: LolGameNavItem[];
  activeGameNumber: number;
  activeGame: LolSingleGameSummary | null;
  seriesGames?: LolSingleGameSummary[];
  pregame?: LolPregamePreviewData;
  fetchedAt: string;
}

export interface LolStandingRow {
  ordinal: number;
  team: {
    id: string;
    code: string;
    name: string;
    logo: string;
  };
  wins: number;
  losses: number;
  winPct: string;
}

export interface LolStandingGroup {
  stageName: string;
  groupName: string;
  rows: LolStandingRow[];
}

export interface LolBracketTeam {
  id: string;
  code: string;
  name: string;
  logo: string;
  gameWins: number;
  outcome?: 'win' | 'loss' | null;
}

export interface LolBracketMatch {
  id: string;
  state: LolMatchState;
  bestOf: number;
  previousMatchIds: string[];
  teamA: LolBracketTeam;
  teamB: LolBracketTeam;
}

export interface LolBracketRound {
  roundIndex: number;
  title: string;
  matches: LolBracketMatch[];
}

export interface LolBracketStage {
  stageName: string;
  stageSlug: string;
  rounds: LolBracketRound[];
}

export interface LolLeagueStandingsBlock {
  splitTitle: string;
  groups: LolStandingGroup[];
  bracketStages: LolBracketStage[];
}

export interface LolStandingsResponse {
  lpl: LolLeagueStandingsBlock;
  lck: LolLeagueStandingsBlock;
  worlds: LolLeagueStandingsBlock;
  fetchedAt: string;
}

// ============================================================
// LOL Team Hub & Player Recent Form / Hexagon Profile Types
// ============================================================
export interface LolTeamHubSeed {
  code: string;
  id?: string;
  name?: string;
  logo?: string;
}

export interface LolSignatureChampion {
  championId: string;
  championNameCn: string;
  championAvatar: string;
  games: number;
  wins: number;
}

export interface LolTeamRosterMember {
  id: string;
  summonerName: string;
  fullName?: string;
  headshot?: string;
  role: LolRole;
  roleCn: string;
  isStarter: boolean;
  recentGames?: number;
  recentKda?: string;
  recentAvgRating?: number;
  signatureChampions?: LolSignatureChampion[];
}

export interface LolTeamScheduleItem {
  id: string;
  beijingDate: string;
  beijingTime: string;
  state: LolMatchState;
  leagueName: string;
  blockName: string;
  bestOf: number;
  opponentCode: string;
  opponentName: string;
  opponentLogo: string;
  teamWins: number;
  oppWins: number;
  result?: 'W' | 'L';
}

export interface LolTeamHubResponse {
  team: {
    id: string;
    code: string;
    name: string;
    logo: string;
    leagueName: string;
    regionCn?: string;
    standingSummary?: string;
    recordSummary?: string;
  };
  starters: LolTeamRosterMember[];
  subs: LolTeamRosterMember[];
  recentMatches: LolTeamScheduleItem[];
  upcomingMatches: LolTeamScheduleItem[];
  fetchedAt: string;
}

export interface LolPlayerSeed {
  playerId?: string;
  displayName: string;
  teamCode: string;
  teamName?: string;
  teamLogo?: string;
  role?: LolRole;
  roleCn?: string;
  headshot?: string;
}

export interface LolPlayerTrendGameItem {
  matchId: string;
  gameId: string;
  gameNumber: number;
  beijingDate: string;
  leagueName: string;
  opponentCode: string;
  opponentLogo: string;
  side: 'blue' | 'red';
  win: boolean;
  durationText: string;
  championId: string;
  championNameCn: string;
  championAvatar: string;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  gpm: number;
  cspm: number;
  damageShare: number;
  killParticipation: number;
  goldDiffAt15?: number;
  wardsPlaced: number;
  wardsDestroyed: number;
  rating: number;
  isMvp?: boolean;
  isSvp?: boolean;
  keystoneIcon?: string;
  keystoneNameCn?: string;
  items: LolPlayerItem[];
}

export interface LolPlayerChampionPoolItem {
  championId: string;
  championNameCn: string;
  championAvatar: string;
  games: number;
  wins: number;
  avgKda: number;
  avgRating: number;
}

export interface LolPlayerTrendResponse {
  player: {
    id?: string;
    displayName: string;
    fullName?: string;
    headshot?: string;
    teamCode: string;
    teamName: string;
    teamLogo: string;
    role: LolRole;
    roleCn: string;
  };
  summary: {
    gamesCount: number;
    wins: number;
    winPct: number;
    avgKills: number;
    avgDeaths: number;
    avgAssists: number;
    avgKda: number;
    avgGpm: number;
    avgCspm: number;
    avgDamageShare: number;
    avgKillParticipation: number;
    avgGoldDiffAt15: number | null;
    avgVisionPerMin: number;
    avgRating: number;
    mvpCount: number;
    svpCount: number;
    radarAxes: LolRadarAxes;
  };
  championPool: LolPlayerChampionPoolItem[];
  games: LolPlayerTrendGameItem[];
  fetchedAt: string;
}
