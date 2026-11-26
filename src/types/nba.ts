export type GameState = 'pre' | 'in' | 'post';

export interface TopPerformer {
  name: string;
  nameCn: string;
  headshot?: string;
  category: 'points' | 'rebounds' | 'assists' | 'rating';
  labelCn: string;
  value: string;
}

export interface TeamSide {
  id: string;
  abbr: string;
  nameCn: string;
  fullNameCn: string;
  cityCn: string;
  nameEn: string;
  logo: string;
  color: string;
  record: string;
  score: number | null;
  winner: boolean;
  linescores: number[];
  topPerformers: TopPerformer[];
}

export interface NormalizedGame {
  id: string;
  startTimeIso: string;
  beijingDate: string;
  beijingTime: string;
  state: GameState;
  statusText: string;
  period: number;
  displayClock: string;
  away: TeamSide;
  home: TeamSide;
  venue?: string;
  isSimulated?: boolean;
  lastAction?: string;
  scoringSide?: 'away' | 'home';
  winProbHome?: number;
}

export interface ScoreboardResponse {
  date: string;
  games: NormalizedGame[];
  liveCount: number;
  simulate: boolean;
  fetchedAt: string;
  fromCache: boolean;
  immutable?: boolean;
}

export interface PlayerStatLine {
  id: string;
  name: string;
  nameCn: string;
  shortName: string;
  headshot?: string;
  jersey?: string;
  position: string;
  starter: boolean;
  didNotPlay: boolean;
  dnpReason?: string;
  min: string;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  to: number;
  pf: number;
  fg: string;
  fg3: string;
  ft: string;
  oreb: number;
  dreb: number;
  plusMinus: string;
}

export interface TeamComparisonStat {
  key: string;
  labelCn: string;
  awayDisplay: string;
  homeDisplay: string;
  awayValue: number;
  homeValue: number;
}

export interface WinProbPoint {
  index: number;
  homePct: number;
}

export interface GameDetailResponse {
  game: NormalizedGame;
  teamStats: TeamComparisonStat[];
  boxscore: {
    away: {
      players: PlayerStatLine[];
      totals: Record<string, string>;
    };
    home: {
      players: PlayerStatLine[];
      totals: Record<string, string>;
    };
  };
  winProbSeries: WinProbPoint[];
  fetchedAt: string;
}

export interface StandingEntry {
  seed: number;
  team: {
    id: string;
    abbr: string;
    nameCn: string;
    fullNameCn: string;
    logo: string;
    color: string;
  };
  wins: number;
  losses: number;
  winPct: string;
  gamesBehind: string;
  homeRecord: string;
  awayRecord: string;
  last10: string;
  streak: string;
  isWinStreak: boolean;
  ppg: string;
  oppPpg: string;
  diff: string;
  diffNum: number;
}

export interface StandingsResponse {
  east: StandingEntry[];
  west: StandingEntry[];
  fetchedAt: string;
}
