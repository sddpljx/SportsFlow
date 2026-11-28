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

export interface LolPlayerGameStats {
  participantId: number;
  summonerName: string;
  displayName: string;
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
  damageShare: number; // 0..100
  killParticipation: number; // 0..100
  items: LolPlayerItem[];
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

export interface LolSingleGameSummary {
  gameId: string;
  gameNumber: number;
  state: 'completed' | 'inProgress' | 'unstarted' | 'unneeded';
  durationText: string;
  patchVersion?: string;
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

export interface LolMatchDetailResponse {
  match: LolMatchCardData;
  gamesNav: LolGameNavItem[];
  activeGameNumber: number;
  activeGame: LolSingleGameSummary | null;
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
