import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AuthUser, FavoriteTeam, MeResponse, SportType } from '../types/user';

const LOCAL_FAV_KEY = 'nf:favorites:v1';

function readGuestFavorites(): FavoriteTeam[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FAV_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x) =>
        x &&
        (x.sport === 'nba' || x.sport === 'lol' || x.sport === 'soccer') &&
        typeof x.teamKey === 'string' &&
        x.teamKey.length > 0
    );
  } catch {
    return [];
  }
}

function writeGuestFavorites(list: FavoriteTeam[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (list.length === 0) {
      window.localStorage.removeItem(LOCAL_FAV_KEY);
    } else {
      window.localStorage.setItem(LOCAL_FAV_KEY, JSON.stringify(list));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function useUserFavorites() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [favorites, setFavorites] = useState<FavoriteTeam[]>(() => readGuestFavorites());

  // Hydrate authenticated user session + cloud favorites on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MeResponse | null) => {
        if (cancelled || !data) return;
        if (data.user) {
          setUser(data.user);
          setFavorites(data.favorites);
        } else {
          setUser(null);
          setFavorites(readGuestFavorites());
        }
      })
      .catch(() => {
        // Keep local guest favorites offline
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const favKeySet = useMemo(() => {
    const s = new Set<string>();
    for (const f of favorites) {
      s.add(`${f.sport}:${f.teamKey.toUpperCase()}`);
    }
    return s;
  }, [favorites]);

  const isFavorite = useCallback(
    (sport: SportType, teamKey: string): boolean => {
      if (!teamKey) return false;
      return favKeySet.has(`${sport}:${teamKey.toUpperCase()}`);
    },
    [favKeySet]
  );

  const toggleFavorite = useCallback(
    async (item: FavoriteTeam) => {
      const normalizedKey = item.teamKey.trim().toUpperCase();
      if (!normalizedKey || normalizedKey === 'TBD') return;

      const cleanItem: FavoriteTeam = {
        sport: item.sport,
        teamKey: normalizedKey,
        teamName: item.teamName || normalizedKey,
        teamLogo: item.teamLogo || '',
        createdAt: Date.now(),
      };

      // Guest mode: persist immediately in localStorage
      if (!user) {
        setFavorites((prev) => {
          const exists = prev.some(
            (f) => f.sport === cleanItem.sport && f.teamKey.toUpperCase() === normalizedKey
          );
          const next = exists
            ? prev.filter(
                (f) =>
                  !(f.sport === cleanItem.sport && f.teamKey.toUpperCase() === normalizedKey)
              )
            : [cleanItem, ...prev];
          writeGuestFavorites(next);
          return next;
        });
        return;
      }

      // Authenticated mode: 0ms optimistic UI + cloud persistence
      let snapshotBefore: FavoriteTeam[] = [];
      setFavorites((prev) => {
        snapshotBefore = prev;
        const exists = prev.some(
          (f) => f.sport === cleanItem.sport && f.teamKey.toUpperCase() === normalizedKey
        );
        return exists
          ? prev.filter(
              (f) =>
                !(f.sport === cleanItem.sport && f.teamKey.toUpperCase() === normalizedKey)
            )
          : [cleanItem, ...prev];
      });

      try {
        const res = await fetch('/api/me/favorites/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(cleanItem),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (Array.isArray(json?.favorites)) {
          setFavorites(json.favorites);
        }
      } catch {
        setFavorites(snapshotBefore);
      }
    },
    [user]
  );

  const login = useCallback(
    async (
      identifier: string,
      password: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        const localFavorites = readGuestFavorites();
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ identifier, password, localFavorites }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: json?.error || '登录失败，请检查账号或密码' };
        }
        writeGuestFavorites([]);
        setUser(json.user);
        setFavorites(Array.isArray(json.favorites) ? json.favorites : []);
        return { ok: true };
      } catch {
        return { ok: false, error: '网络异常，请稍后重试' };
      }
    },
    []
  );

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        const localFavorites = readGuestFavorites();
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ username, email, password, localFavorites }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: json?.error || '注册失败，请检查填写信息' };
        }
        writeGuestFavorites([]);
        setUser(json.user);
        setFavorites(Array.isArray(json.favorites) ? json.favorites : []);
        return { ok: true };
      } catch {
        return { ok: false, error: '网络异常，请稍后重试' };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore network error on logout
    }
    setUser(null);
    setFavorites(readGuestFavorites());
  }, []);

  return {
    user,
    authLoading,
    favorites,
    isFavorite,
    toggleFavorite,
    login,
    register,
    logout,
  };
}
