import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  NormalizedSoccerMatch,
  SoccerLeagueFilter,
  SoccerLeagueKey,
  SoccerMatchDetailResponse,
  SoccerPlayerProfileResponse,
  SoccerScoreboardResponse,
  SoccerStandingsResponse,
  SoccerTeamHubResponse,
  SoccerUpcomingResponse,
} from '../types/soccer';
import { addDays } from './useNbaData';

const soccerBoardCache = new Map<string, SoccerScoreboardResponse>();
const soccerUpcomingCache = new Map<string, SoccerUpcomingResponse>();
const soccerDetailCache = new Map<string, SoccerMatchDetailResponse>();
const soccerStandingsCache = new Map<string, SoccerStandingsResponse>();
const soccerTeamHubCache = new Map<string, SoccerTeamHubResponse>();
const soccerPlayerCache = new Map<string, SoccerPlayerProfileResponse>();

function makeBoardKey(
  date: string,
  league: SoccerLeagueFilter,
  sim: boolean
): string {
  return `${date}:${league}:${sim ? 'sim' : 'real'}`;
}

function makeUpcomingKey(league: SoccerLeagueFilter, sim: boolean): string {
  return `upcoming:${league}:${sim ? 'sim' : 'real'}`;
}

async function fetchSoccerBoardCached(
  date: string,
  league: SoccerLeagueFilter,
  sim: boolean
): Promise<SoccerScoreboardResponse | null> {
  const key = makeBoardKey(date, league, sim);
  const hit = soccerBoardCache.get(key);
  if (hit) return hit;
  try {
    const res = await fetch(
      `/api/soccer/scoreboard?date=${encodeURIComponent(
        date
      )}&league=${encodeURIComponent(league)}&simulate=${sim ? '1' : '0'}`
    );
    if (!res.ok) return null;
    const json: SoccerScoreboardResponse = await res.json();
    soccerBoardCache.set(key, json);
    return json;
  } catch {
    return null;
  }
}

export interface SoccerHistoryBlock {
  date: string;
  matches: NormalizedSoccerMatch[];
}

export function useSoccerTimelineHistory(
  enabled: boolean,
  league: SoccerLeagueFilter,
  initialRecentDate: string | null,
  todayBeijing: string
) {
  const [historyBlocks, setHistoryBlocks] = useState<SoccerHistoryBlock[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [hasMoreHistory, setHasMoreHistory] = useState<boolean>(true);

  const loadingRef = useRef<boolean>(false);
  const blocksRef = useRef<SoccerHistoryBlock[]>([]);
  blocksRef.current = historyBlocks;

  useEffect(() => {
    setHistoryBlocks([]);
    setHasMoreHistory(true);
  }, [league]);

  const loadPreviousMatchday = useCallback(async (): Promise<boolean> => {
    if (loadingRef.current || !hasMoreHistory) return false;
    loadingRef.current = true;
    setLoadingHistory(true);

    try {
      const currentBlocks = blocksRef.current;
      let cursor =
        currentBlocks.length > 0
          ? addDays(currentBlocks[0].date, -1)
          : initialRecentDate || addDays(todayBeijing, -1);

      for (let attempt = 0; attempt < 8; attempt++) {
        const board = await fetchSoccerBoardCached(cursor, league, false);
        const postMatches = board
          ? board.matches.filter((m) => m.state === 'post')
          : [];

        if (postMatches.length > 0) {
          setHistoryBlocks((prev) => {
            if (prev.some((b) => b.date === cursor)) return prev;
            return [{ date: cursor, matches: postMatches }, ...prev];
          });
          return true;
        }
        cursor = addDays(cursor, -1);
      }

      setHasMoreHistory(false);
      return false;
    } finally {
      loadingRef.current = false;
      setLoadingHistory(false);
    }
  }, [hasMoreHistory, league, initialRecentDate, todayBeijing]);

  const clearHistory = useCallback(() => {
    setHistoryBlocks([]);
    setHasMoreHistory(true);
  }, []);

  return {
    historyBlocks,
    loadingHistory,
    hasMoreHistory,
    loadPreviousMatchday,
    clearHistory,
  };
}

export function useSoccerScoreboard(
  enabled: boolean,
  league: SoccerLeagueFilter,
  selectedDate: string | null,
  simulate: boolean,
  selectedMatchId: string | null,
  onLiveDetail?: (detail: SoccerMatchDetailResponse) => void
) {
  const isUpcomingMode = selectedDate === null;
  const dateCacheKey = selectedDate
    ? makeBoardKey(selectedDate, league, simulate)
    : '';
  const upcomingCacheKey = makeUpcomingKey(league, simulate);

  const [data, setData] = useState<SoccerScoreboardResponse | null>(() =>
    selectedDate ? soccerBoardCache.get(dateCacheKey) ?? null : null
  );
  const [upcomingData, setUpcomingData] =
    useState<SoccerUpcomingResponse | null>(
      () => soccerUpcomingCache.get(upcomingCacheKey) ?? null
    );
  const [loading, setLoading] = useState<boolean>(() =>
    selectedDate
      ? !soccerBoardCache.has(dateCacheKey)
      : !soccerUpcomingCache.has(upcomingCacheKey)
  );
  const [error, setError] = useState<string | null>(null);
  const [lastPulseAt, setLastPulseAt] = useState<number>(0);

  const detailCallbackRef = useRef(onLiveDetail);
  detailCallbackRef.current = onLiveDetail;

  const fetchBoard = useCallback(
    async (
      targetDate: string,
      lg: SoccerLeagueFilter,
      sim: boolean,
      silent = false
    ) => {
      const key = makeBoardKey(targetDate, lg, sim);
      if (!silent && !soccerBoardCache.has(key)) {
        setLoading(true);
      }
      try {
        const res = await fetch(
          `/api/soccer/scoreboard?date=${encodeURIComponent(
            targetDate
          )}&league=${encodeURIComponent(lg)}&simulate=${sim ? '1' : '0'}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: SoccerScoreboardResponse = await res.json();
        soccerBoardCache.set(key, json);
        return json;
      } catch (err: any) {
        if (!silent) setError(err?.message || '加载足球赛程失败');
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  const fetchUpcoming = useCallback(
    async (lg: SoccerLeagueFilter, sim: boolean, silent = false) => {
      const key = makeUpcomingKey(lg, sim);
      if (!silent && !soccerUpcomingCache.has(key)) {
        setLoading(true);
      }
      try {
        const res = await fetch(
          `/api/soccer/upcoming?league=${encodeURIComponent(lg)}&simulate=${
            sim ? '1' : '0'
          }`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: SoccerUpcomingResponse = await res.json();
        soccerUpcomingCache.set(key, json);
        return json;
      } catch (err: any) {
        if (!silent) setError(err?.message || '加载近期足球赛程失败');
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!enabled) return;
    setError(null);

    if (isUpcomingMode) {
      const cached = soccerUpcomingCache.get(upcomingCacheKey);
      if (cached) {
        setUpcomingData(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }

      let cancelled = false;
      fetchUpcoming(league, simulate, Boolean(cached)).then((fresh) => {
        if (!cancelled && fresh) {
          setUpcomingData(fresh);
          setLoading(false);
        }
      });

      return () => {
        cancelled = true;
      };
    }

    const cached = soccerBoardCache.get(dateCacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetchBoard(selectedDate, league, simulate, Boolean(cached)).then((fresh) => {
      if (!cancelled && fresh) {
        setData(fresh);
        setLoading(false);
      }
    });

    if (!simulate) {
      const prev = addDays(selectedDate, -1);
      const next = addDays(selectedDate, 1);
      const timer = window.setTimeout(() => {
        if (!soccerBoardCache.has(makeBoardKey(prev, league, false))) {
          void fetchBoard(prev, league, false, true);
        }
        if (!soccerBoardCache.has(makeBoardKey(next, league, false))) {
          void fetchBoard(next, league, false, true);
        }
      }, 200);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [
    enabled,
    isUpcomingMode,
    upcomingCacheKey,
    dateCacheKey,
    selectedDate,
    league,
    simulate,
    fetchBoard,
    fetchUpcoming,
  ]);

  const isImmutableDay =
    !isUpcomingMode && Boolean(data?.immutable) && !simulate;

  useEffect(() => {
    if (!enabled || isImmutableDay) return;

    const params = new URLSearchParams({
      league,
      simulate: simulate ? '1' : '0',
    });
    if (isUpcomingMode) {
      params.set('mode', 'upcoming');
    } else if (selectedDate) {
      params.set('date', selectedDate);
    }
    if (selectedMatchId) {
      params.set('gameId', selectedMatchId);
    }

    const es = new EventSource(`/api/soccer/stream?${params.toString()}`);

    es.addEventListener('soccerUpcoming', (ev: MessageEvent) => {
      try {
        const parsed: SoccerUpcomingResponse = JSON.parse(ev.data);
        soccerUpcomingCache.set(makeUpcomingKey(league, simulate), parsed);
        setUpcomingData(parsed);
        setLoading(false);
        setError(null);
        setLastPulseAt(Date.now());
      } catch {
        // Ignore malformed SSE frame
      }
    });

    es.addEventListener('soccerScoreboard', (ev: MessageEvent) => {
      try {
        const parsed: SoccerScoreboardResponse = JSON.parse(ev.data);
        if (selectedDate) {
          soccerBoardCache.set(
            makeBoardKey(selectedDate, league, simulate),
            parsed
          );
        }
        setData(parsed);
        setLoading(false);
        setError(null);
        setLastPulseAt(Date.now());
      } catch {
        // Ignore malformed SSE frame
      }
    });

    es.addEventListener('soccerDetail', (ev: MessageEvent) => {
      try {
        const parsed: SoccerMatchDetailResponse = JSON.parse(ev.data);
        soccerDetailCache.set(
          `${parsed.match.id}:${simulate ? 'sim' : 'real'}`,
          parsed
        );
        detailCallbackRef.current?.(parsed);
      } catch {
        // Ignore malformed SSE frame
      }
    });

    return () => {
      es.close();
    };
  }, [
    enabled,
    isImmutableDay,
    isUpcomingMode,
    selectedDate,
    league,
    simulate,
    selectedMatchId,
  ]);

  const manualRefresh = useCallback(async () => {
    if (isUpcomingMode) {
      const fresh = await fetchUpcoming(league, simulate, false);
      if (fresh) {
        setUpcomingData(fresh);
        setLastPulseAt(Date.now());
      }
    } else if (selectedDate) {
      const fresh = await fetchBoard(selectedDate, league, simulate, false);
      if (fresh) {
        setData(fresh);
        setLastPulseAt(Date.now());
      }
    }
  }, [isUpcomingMode, selectedDate, league, simulate, fetchUpcoming, fetchBoard]);

  return {
    data,
    upcomingData,
    loading,
    error,
    lastPulseAt,
    manualRefresh,
  };
}

export function useSoccerMatchDetail(matchId: string | null, simulate: boolean) {
  const cacheKey = matchId ? `${matchId}:${simulate ? 'sim' : 'real'}` : '';
  const [detail, setDetail] = useState<SoccerMatchDetailResponse | null>(() =>
    cacheKey ? soccerDetailCache.get(cacheKey) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!matchId) {
      setDetail(null);
      setError(null);
      return;
    }

    const cached = soccerDetailCache.get(cacheKey);
    if (cached) {
      setDetail(cached);
      setLoading(false);
    } else {
      setDetail(null);
      setLoading(true);
    }

    let cancelled = false;
    fetch(
      `/api/soccer/game/${encodeURIComponent(matchId)}?simulate=${
        simulate ? '1' : '0'
      }`
    )
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: SoccerMatchDetailResponse) => {
        if (cancelled) return;
        soccerDetailCache.set(cacheKey, json);
        setDetail(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载比赛详情失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, simulate, cacheKey]);

  return { detail, setDetail, loading, error };
}

export function useSoccerStandings(active: boolean, leagueKey: SoccerLeagueKey) {
  const [data, setData] = useState<SoccerStandingsResponse | null>(
    () => soccerStandingsCache.get(leagueKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(
    () => !soccerStandingsCache.has(leagueKey)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    const cached = soccerStandingsCache.get(leagueKey);
    if (cached) {
      setData(cached);
      setLoading(false);
      setError(null);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetch(`/api/soccer/standings?league=${encodeURIComponent(leagueKey)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: SoccerStandingsResponse) => {
        if (cancelled) return;
        soccerStandingsCache.set(leagueKey, json);
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载积分榜失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active, leagueKey]);

  return { data, loading, error };
}

export function useSoccerTeamHub(teamId: string | null) {
  const cleanId = teamId ? teamId.trim() : '';
  const [data, setData] = useState<SoccerTeamHubResponse | null>(() =>
    cleanId ? soccerTeamHubCache.get(cleanId) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cleanId) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cached = soccerTeamHubCache.get(cleanId);
    if (cached) {
      setData(cached);
      setLoading(false);
      setError(null);
      return;
    }

    setData(null);
    setError(null);
    setLoading(true);

    let cancelled = false;
    fetch(`/api/soccer/team/${encodeURIComponent(cleanId)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((json: SoccerTeamHubResponse) => {
        if (cancelled) return;
        soccerTeamHubCache.set(cleanId, json);
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载俱乐部主页失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cleanId]);

  return { data, loading, error };
}

export function useSoccerPlayerProfile(playerId: string | null) {
  const cleanId = playerId && /^\d+$/.test(playerId.trim()) ? playerId.trim() : '';
  const [data, setData] = useState<SoccerPlayerProfileResponse | null>(() =>
    cleanId ? soccerPlayerCache.get(cleanId) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cleanId) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cached = soccerPlayerCache.get(cleanId);
    if (cached) {
      setData(cached);
      setLoading(false);
      setError(null);
      return;
    }

    setData(null);
    setError(null);
    setLoading(true);

    let cancelled = false;
    fetch(`/api/soccer/player/${encodeURIComponent(cleanId)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((json: SoccerPlayerProfileResponse) => {
        if (cancelled) return;
        soccerPlayerCache.set(cleanId, json);
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载足球球员档案失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cleanId]);

  return { data, loading, error };
}
