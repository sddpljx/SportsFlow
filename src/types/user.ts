export type SportType = 'nba' | 'lol';

export interface FavoriteTeam {
  sport: SportType;
  teamKey: string;
  teamName: string;
  teamLogo: string;
  createdAt?: number;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  createdAt: number;
}

export interface MeResponse {
  user: AuthUser | null;
  favorites: FavoriteTeam[];
}
