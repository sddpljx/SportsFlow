export type GameState = 'pre' | 'in' | 'post';

export interface TopPerformer {
  id?: string;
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

export type ShotZone = 'paint' | 'midrange' | 'three';

export interface NbaShotPoint {
  id: string;
  period: number;
  clock: string;
  side: 'away' | 'home';
  playerId: string;
  playerNameCn: string;
  /** Half-court width in feet: [0, 50], 25 = rim center */
  x: number;
  /** Distance from rim center toward midcourt in feet: [-4.5, 42], 0 = rim center */
  y: number;
  made: boolean;
  pts: 2 | 3;
  zone: ShotZone;
  text: string;
  isClutch: boolean;
}

export interface LeadFlowPoint {
  /** Game elapsed seconds (Q1..Q4 = 0..2880, OT += 300s) */
  sec: number;
  period: number;
  clock: string;
  awayScore: number;
  homeScore: number;
  /** homeScore - awayScore (positive = home ahead, negative = away ahead) */
  margin: number;
}

export interface GameFlowSummary {
  maxAwayLead: number;
  maxHomeLead: number;
  leadChanges: number;
  ties: number;
  bestRun: {
    side: 'away' | 'home';
    ptsFor: number;
    ptsAgainst: number;
    periodLabel: string;
  } | null;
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
  shots: NbaShotPoint[];
  leadFlow: LeadFlowPoint[];
  flowSummary: GameFlowSummary;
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
  ppgNum: number;
  oppPpgNum: number;
  diff: string;
  diffNum: number;
}

export interface StandingsResponse {
  east: StandingEntry[];
  west: StandingEntry[];
  fetchedAt: string;
}

export interface PlayerGameLogItem {
  eventId: string;
  date: string;
  opponentAbbr: string;
  opponentNameCn: string;
  isHome: boolean;
  result: 'W' | 'L' | '';
  scoreText: string;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  fgMade: number;
  fgAtt: number;
  fg3Made: number;
  fg3Att: number;
  ftMade: number;
  ftAtt: number;
  plusMinus: number;
}

export interface PlayerCardSeed {
  id: string;
  name?: string;
  nameCn: string;
  headshot?: string;
  jersey?: string;
  position?: string;
  teamAbbr?: string;
  teamNameCn?: string;
  teamColor?: string;
}

export interface PlayerGameLogResponse {
  playerId: string;
  name: string;
  nameCn: string;
  headshot?: string;
  jersey?: string;
  position?: string;
  teamAbbr?: string;
  teamNameCn?: string;
  teamColor?: string;
  seasonLabel: string;
  averages: {
    gamesCount: number;
    pts: number;
    reb: number;
    ast: number;
    fg3Made: number;
    fgPct: number;
    fg3Pct: number;
    ftPct: number;
    tsPct: number;
  };
  games: PlayerGameLogItem[];
  fetchedAt: string;
}
