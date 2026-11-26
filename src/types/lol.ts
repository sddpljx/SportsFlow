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
  items: { id: number; iconUrl: string }[];
}

export interface LolGoldDiffPoint {
  minuteLabel: string;
  goldDiff: number; // positive = blue lead, negative = red lead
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

export interface LolStandingsResponse {
  lpl: {
    splitTitle: string;
    groups: LolStandingGroup[];
  };
  lck: {
    splitTitle: string;
    groups: LolStandingGroup[];
  };
  fetchedAt: string;
}
