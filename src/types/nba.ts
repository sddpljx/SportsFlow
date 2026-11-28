export type GameState = 'pre' | 'in' | 'post';

export type NbaHighlightKind =
  | 'clutch'
  | 'dunk'
  | 'deep_three'
  | 'and_one'
  | 'three'
  | 'run';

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

export type ExcitementTier = 'classic' | 'clutch' | 'shootout' | 'solid';

export interface GameExcitement {
  score: number;
  tier: ExcitementTier;
  labelCn: string;
  reasonNoSpoiler: string;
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
  tournamentNote?: string;
  isSimulated?: boolean;
  lastAction?: string;
  scoringSide?: 'away' | 'home';
  winProbHome?: number;
  lastHighlight?: NbaHighlightKind;
  excitement?: GameExcitement;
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

export interface UpcomingDateGroup {
  date: string;
  games: NormalizedGame[];
}

export interface UpcomingScoreboardResponse {
  todayBeijing: string;
  liveGames: NormalizedGame[];
  upcomingGroups: UpcomingDateGroup[];
  totalUpcoming: number;
  liveCount: number;
  recentCompletedDate: string | null;
  recentCompletedCount: number;
  simulate: boolean;
  fetchedAt: string;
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
  lowerBetter?: boolean;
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

export interface NbaPlayItem {
  id: string;
  seq: number;
  period: number;
  clock: string;
  /** Game elapsed seconds from tip-off (0..2880+) */
  sec: number;
  side?: 'away' | 'home';
  playerId?: string;
  playerNameCn?: string;
  playerHeadshot?: string;
  assistNameCn?: string;
  textCn: string;
  awayScore: number;
  homeScore: number;
  scoringPlay: boolean;
  scoreValue: number;
  /** Normalized half-court coordinates [0..50] x [-4.5..42] when available */
  coord?: { x: number; y: number };
  highlight?: NbaHighlightKind;
  highlightLabel?: string;
}

export type InjurySeverity = 'out' | 'doubtful' | 'questionable' | 'probable';

export interface NbaInjuryItem {
  id: string;
  name: string;
  nameCn: string;
  headshot?: string;
  jersey?: string;
  position: string;
  severity: InjurySeverity;
  statusCn: string;
  reasonCn: string;
  returnDate?: string;
}

export interface NbaSeasonLeaderItem {
  category: 'points' | 'rebounds' | 'assists';
  labelCn: string;
  unitCn: string;
  value: number;
  displayValue: string;
  subStats: { label: string; value: string }[];
  player: {
    id: string;
    name: string;
    nameCn: string;
    headshot?: string;
    jersey?: string;
    position: string;
  };
  injuryStatusCn?: string;
  injurySeverity?: InjurySeverity;
}

export interface NbaRecentGameItem {
  eventId: string;
  date: string;
  isHome: boolean;
  opponentAbbr: string;
  opponentNameCn: string;
  result: 'W' | 'L';
  scoreText: string;
}

export interface NbaTeamPreviewProfile {
  splitLabelCn: string;
  confRecord?: string;
  last10?: string;
  streakCn?: string;
  isWinStreak?: boolean;
  injuries: NbaInjuryItem[];
  leaders: NbaSeasonLeaderItem[];
  recentGames: NbaRecentGameItem[];
}

export interface NbaSeasonSeriesGame {
  id: string;
  beijingDate: string;
  dateShort: string;
  state: GameState;
  awayAbbr: string;
  awayNameCn: string;
  homeAbbr: string;
  homeNameCn: string;
  awayScore: number | null;
  homeScore: number | null;
  winnerAbbr?: string;
  isCurrentGame: boolean;
}

export interface NbaSeasonSeriesSummary {
  awayWins: number;
  homeWins: number;
  totalPlanned: number;
  completedCount: number;
  summaryCn: string;
  games: NbaSeasonSeriesGame[];
}

export interface GamePreviewData {
  predictor?: {
    awayWinPct: number;
    homeWinPct: number;
  };
  away: NbaTeamPreviewProfile;
  home: NbaTeamPreviewProfile;
  seasonStats: TeamComparisonStat[];
  seasonSeries: NbaSeasonSeriesSummary | null;
}

export type BoxscorePeriodKey =
  | 'all'
  | 'q1'
  | 'q2'
  | 'q3'
  | 'q4'
  | 'ot'
  | 'clutch';

export interface PeriodBoxscoreGroup {
  away: {
    players: PlayerStatLine[];
    totals: Record<string, string>;
  };
  home: {
    players: PlayerStatLine[];
    totals: Record<string, string>;
  };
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
  periodSplits?: Partial<Record<Exclude<BoxscorePeriodKey, 'all'>, PeriodBoxscoreGroup>>;
  winProbSeries: WinProbPoint[];
  shots: NbaShotPoint[];
  leadFlow: LeadFlowPoint[];
  flowSummary: GameFlowSummary;
  plays: NbaPlayItem[];
  preview?: GamePreviewData;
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

export interface NbaLeagueLeaderRow {
  rank: number;
  playerId: string;
  name: string;
  nameCn: string;
  headshot: string;
  jersey?: string;
  position?: string;
  teamAbbr: string;
  teamNameCn: string;
  teamLogo: string;
  teamColor: string;
  value: number;
  displayValue: string;
}

export type NbaLeaderCategoryKey = 'pts' | 'reb' | 'ast' | 'fg3' | 'stl' | 'blk';

export interface NbaLeagueLeaderCategory {
  key: NbaLeaderCategoryKey;
  labelCn: string;
  shortLabelCn: string;
  unitCn: string;
  rows: NbaLeagueLeaderRow[];
}

export interface NbaLeadersResponse {
  seasonLabel: string;
  categories: NbaLeagueLeaderCategory[];
  fetchedAt: string;
}

export interface NbaTeamScheduleItem {
  id: string;
  beijingDate: string;
  beijingTime: string;
  dateShort: string;
  state: GameState;
  isHome: boolean;
  opponentId: string;
  opponentAbbr: string;
  opponentNameCn: string;
  opponentLogo: string;
  opponentRecord?: string;
  teamScore: number | null;
  opponentScore: number | null;
  result?: 'W' | 'L';
  isBackToBack?: boolean;
  tournamentNote?: string;
}

export interface NbaTeamRosterMember {
  id: string;
  name: string;
  nameCn: string;
  headshot: string;
  jersey?: string;
  position: string;
  age?: number;
  heightDisplay?: string;
  experienceYears?: number;
  injuryStatusCn?: string;
  injurySeverity?: InjurySeverity;
  injuryReasonCn?: string;
}

export interface NbaTeamHubSeed {
  id?: string;
  abbr: string;
  nameCn?: string;
  logo?: string;
  color?: string;
}

export interface NbaTeamHubResponse {
  team: {
    id: string;
    abbr: string;
    cityCn: string;
    nameCn: string;
    fullNameCn: string;
    logo: string;
    color: string;
    conferenceCn?: string;
    seed?: number;
    record: string;
    homeRecord: string;
    awayRecord: string;
    last10: string;
    streak: string;
    isWinStreak: boolean;
    ppg: string;
    oppPpg: string;
    diff: string;
    diffNum: number;
  };
  nbaCupSummary?: {
    wins: number;
    losses: number;
    pointDiff: number;
    gamesCount: number;
  };
  upcomingGames: NbaTeamScheduleItem[];
  recentGames: NbaTeamScheduleItem[];
  roster: NbaTeamRosterMember[];
  injuries: NbaInjuryItem[];
  fetchedAt: string;
}
