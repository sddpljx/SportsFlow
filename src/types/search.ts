import type { NormalizedGame } from './nba';
import type { LolMatchCardData } from './lol';
import type { NormalizedSoccerMatch } from './soccer';

export type SearchEntityKind =
  | 'nba_team'
  | 'soccer_club'
  | 'lol_team'
  | 'nba_player'
  | 'soccer_player'
  | 'lol_player';

export interface SearchDirectoryItem {
  uid: string;
  kind: SearchEntityKind;
  sport: 'nba' | 'soccer' | 'lol';
  id: string;
  titleCn: string;
  subtitle: string;
  logo?: string;
  color?: string;
  teamKey?: string;
  teamNameCn?: string;
  jersey?: string;
  positionCn?: string;
  role?: string;
  keywords: string;
  priority: number;
}

export interface SearchDirectoryResponse {
  items: SearchDirectoryItem[];
  fetchedAt: string;
}

export interface CrossSportPulseResponse {
  todayBeijing: string;
  fetchedAt: string;
  nba: {
    liveGames: NormalizedGame[];
    upcomingGames: NormalizedGame[];
    recentCompletedGames: NormalizedGame[];
  };
  soccer: {
    liveMatches: NormalizedSoccerMatch[];
    upcomingMatches: NormalizedSoccerMatch[];
    recentCompletedMatches: NormalizedSoccerMatch[];
  };
  lol: {
    liveMatches: LolMatchCardData[];
    upcomingMatches: LolMatchCardData[];
    recentCompletedMatches: LolMatchCardData[];
  };
}
