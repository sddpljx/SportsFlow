import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  GameDetailResponse,
  NbaLeadersResponse,
  NbaTeamHubResponse,
  NormalizedGame,
  PlayerGameLogResponse,
  ScoreboardResponse,
  StandingsResponse,
  UpcomingScoreboardResponse,
} from '../types/nba';

const boardMemoryCache = new Map<string, ScoreboardResponse>();
const upcomingMemoryCache = new Map<string, UpcomingScoreboardResponse>();
const detailMemoryCache = new Map<string, GameDetailResponse>();
const playerLogMemoryCache = new Map<string, PlayerGameLogResponse>();
const teamHubMemoryCache = new Map<string, NbaTeamHubResponse>();
let standingsMemoryCache: StandingsResponse | null = null;
let leadersMemoryCache: NbaLeadersResponse | null = null;

export function getBeijingToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function addDays(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function makeBoardKey(date: string, simulate: boolean): string {
  return `${date}:${simulate ? 'sim' : 'real'}`;
}

function makeUpcomingKey(simulate: boolean): string {
  return `upcoming:${simulate ? 'sim' : 'real'}`;
}

async function fetchBoardCached(
  targetDate: string,
  sim: boolean
): Promise<ScoreboardResponse | null> {
  const key = makeBoardKey(targetDate, sim);
  const hit = boardMemoryCache.get(key);
  if (hit) return hit;
  try {
    const res = await fetch(
      `/api/nba/scoreboard?date=${encodeURIComponent(targetDate)}&simulate=${
        sim ? '1' : '0'
      }`
    );
    if (!res.ok) return null;
    const json: ScoreboardResponse = await res.json();
    boardMemoryCache.set(key, json);
    return json;
  } catch {
    return null;
  }
}

export interface HistoryDateBlock {
  date: string;
  games: NormalizedGame[];
}

export function useNbaTimelineHistory(
  enabled: boolean,
  initialRecentDate: string | null,
  todayBeijing: string,
  onBeforePrepend?: () => void
) {
  const [historyBlocks, setHistoryBlocks] = useState<HistoryDateBlock[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [hasMoreHistory, setHasMoreHistory] = useState<boolean>(true);

  const loadingRef = useRef<boolean>(false);
  const blocksRef = useRef<HistoryDateBlock[]>([]);
  blocksRef.current = historyBlocks;

  const beforePrependRef = useRef(onBeforePrepend);
  beforePrependRef.current = onBeforePrepend;

  const nextHintDate =
    historyBlocks.length > 0
      ? addDays(historyBlocks[0].date, -1)
      : initialRecentDate || addDays(todayBeijing, -1);

  // Silently warm the next historical date in memory cache for 0ms upward swipe
  useEffect(() => {
    if (!enabled || !hasMoreHistory) return;
    const timer = window.setTimeout(() => {
      void fetchBoardCached(nextHintDate, false);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [enabled, hasMoreHistory, nextHintDate]);

  const loadPreviousMatchday = useCallback(async (): Promise<boolean> => {
    if (loadingRef.current || !hasMoreHistory) return false;
    loadingRef.current = true;
    setLoadingHistory(true);

    try {
      const currentBlocks = blocksRef.current;
      let cursor =
        currentBlocks.length > 0
          ? addDays(currentBlocks[0].date, -1)
          : initialRecentDate || todayBeijing;

      // Step backward up to 6 days to automatically skip off-days with 0 completed games
      for (let attempt = 0; attempt < 6; attempt++) {
        const board = await fetchBoardCached(cursor, false);
        const postGames = board
          ? board.games.filter((g) => g.state === 'post')
          : [];

        if (postGames.length > 0) {
          beforePrependRef.current?.();
          setHistoryBlocks((prev) => {
            if (prev.some((b) => b.date === cursor)) return prev;
            return [{ date: cursor, games: postGames }, ...prev];
          });
          // Prefetch one more day earlier in background
          const olderDate = addDays(cursor, -1);
          window.setTimeout(() => {
            void fetchBoardCached(olderDate, false);
          }, 120);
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
  }, [hasMoreHistory, initialRecentDate, todayBeijing]);

  const clearHistory = useCallback(() => {
    setHistoryBlocks([]);
    setHasMoreHistory(true);
  }, []);

  return {
    historyBlocks,
    loadingHistory,
    hasMoreHistory,
    nextHintDate,
    loadPreviousMatchday,
    clearHistory,
  };
}

export function useScoreboard(
  enabled: boolean,
  selectedDate: string | null,
  simulate: boolean,
  selectedGameId: string | null,
  onLiveGameDetail?: (detail: GameDetailResponse) => void
) {
  const isUpcomingMode = selectedDate === null;
  const dateCacheKey = selectedDate ? makeBoardKey(selectedDate, simulate) : '';
  const upcomingCacheKey = makeUpcomingKey(simulate);

  const [data, setData] = useState<ScoreboardResponse | null>(() =>
    selectedDate ? boardMemoryCache.get(dateCacheKey) ?? null : null
  );
  const [upcomingData, setUpcomingData] =
    useState<UpcomingScoreboardResponse | null>(
      () => upcomingMemoryCache.get(upcomingCacheKey) ?? null
    );
  const [loading, setLoading] = useState<boolean>(() =>
    selectedDate
      ? !boardMemoryCache.has(dateCacheKey)
      : !upcomingMemoryCache.has(upcomingCacheKey)
  );
  const [error, setError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [lastPulseAt, setLastPulseAt] = useState<number>(0);

  const detailCallbackRef = useRef(onLiveGameDetail);
  detailCallbackRef.current = onLiveGameDetail;

  const fetchBoard = useCallback(
    async (targetDate: string, sim: boolean, silent = false) => {
      const key = makeBoardKey(targetDate, sim);
      if (!silent && !boardMemoryCache.has(key)) {
        setLoading(true);
      }
      try {
        const res = await fetch(
          `/api/nba/scoreboard?date=${encodeURIComponent(targetDate)}&simulate=${
            sim ? '1' : '0'
          }`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: ScoreboardResponse = await res.json();
        boardMemoryCache.set(key, json);
        return json;
      } catch (err: any) {
        if (!silent) setError(err?.message || '加载赛程失败');
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  const fetchUpcoming = useCallback(async (sim: boolean, silent = false) => {
    const key = makeUpcomingKey(sim);
    if (!silent && !upcomingMemoryCache.has(key)) {
      setLoading(true);
    }
    try {
      const res = await fetch(`/api/nba/upcoming?simulate=${sim ? '1' : '0'}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: UpcomingScoreboardResponse = await res.json();
      upcomingMemoryCache.set(key, json);
      return json;
    } catch (err: any) {
      if (!silent) setError(err?.message || '加载近期赛程失败');
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Immediate state sync from memory cache + silent prefetch
  useEffect(() => {
    if (!enabled) return;
    setError(null);

    if (isUpcomingMode) {
      const cached = upcomingMemoryCache.get(upcomingCacheKey);
      if (cached) {
        setUpcomingData(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }

      let cancelled = false;
      fetchUpcoming(simulate, Boolean(cached)).then((fresh) => {
        if (!cancelled && fresh) {
          setUpcomingData(fresh);
          setLoading(false);

          // Prefetch recentCompletedDate & today for 0ms date switching
          if (!simulate) {
            const targets = new Set<string>([fresh.todayBeijing]);
            if (fresh.recentCompletedDate) targets.add(fresh.recentCompletedDate);
            window.setTimeout(() => {
              for (const d of targets) {
                if (!boardMemoryCache.has(makeBoardKey(d, false))) {
                  fetchBoard(d, false, true);
                }
              }
            }, 220);
          }
        }
      });

      return () => {
        cancelled = true;
      };
    }

    // Specific Date Filter mode
    const cached = boardMemoryCache.get(dateCacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetchBoard(selectedDate, simulate, Boolean(cached)).then((fresh) => {
      if (!cancelled && fresh) {
        setData(fresh);
        setLoading(false);
      }
    });

    // Prefetch adjacent dates in background for instant 0ms switching
    if (!simulate) {
      const prev = addDays(selectedDate, -1);
      const next = addDays(selectedDate, 1);
      const timer = window.setTimeout(() => {
        if (!boardMemoryCache.has(makeBoardKey(prev, false))) {
          fetchBoard(prev, false, true);
        }
        if (!boardMemoryCache.has(makeBoardKey(next, false))) {
          fetchBoard(next, false, true);
        }
      }, 180);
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
    simulate,
    fetchBoard,
    fetchUpcoming,
  ]);

  const isImmutableDay = !isUpcomingMode && Boolean(data?.immutable) && !simulate;

  // Real-time SSE stream subscription (supports both upcoming mode & date mode)
  useEffect(() => {
    if (!enabled || isImmutableDay) {
      setSseConnected(false);
      return;
    }
    const params = new URLSearchParams({
      simulate: simulate ? '1' : '0',
    });
    if (isUpcomingMode) {
      params.set('mode', 'upcoming');
    } else if (selectedDate) {
      params.set('date', selectedDate);
    }
    if (selectedGameId) {
      params.set('gameId', selectedGameId);
    }

    const es = new EventSource(`/api/nba/stream?${params.toString()}`);

    es.onopen = () => {
      setSseConnected(true);
    };

    es.addEventListener('upcomingScoreboard', (ev: MessageEvent) => {
      try {
        const parsed: UpcomingScoreboardResponse = JSON.parse(ev.data);
        upcomingMemoryCache.set(makeUpcomingKey(simulate), parsed);
        setUpcomingData(parsed);
        setLoading(false);
        setError(null);
        setSseConnected(true);
        setLastPulseAt(Date.now());
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('scoreboard', (ev: MessageEvent) => {
      try {
        const parsed: ScoreboardResponse = JSON.parse(ev.data);
        if (selectedDate) {
          boardMemoryCache.set(makeBoardKey(selectedDate, simulate), parsed);
        }
        setData(parsed);
        setLoading(false);
        setError(null);
        setSseConnected(true);
        setLastPulseAt(Date.now());
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('gameDetail', (ev: MessageEvent) => {
      try {
        const parsed: GameDetailResponse = JSON.parse(ev.data);
        detailMemoryCache.set(`${parsed.game.id}:${simulate ? 'sim' : 'real'}`, parsed);
        detailCallbackRef.current?.(parsed);
      } catch {
        // Ignore malformed frame
      }
    });

    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [enabled, isImmutableDay, isUpcomingMode, selectedDate, simulate, selectedGameId]);

  const manualRefresh = useCallback(async () => {
    if (isUpcomingMode) {
      const fresh = await fetchUpcoming(simulate, false);
      if (fresh) {
        setUpcomingData(fresh);
        setLastPulseAt(Date.now());
      }
    } else if (selectedDate) {
      const fresh = await fetchBoard(selectedDate, simulate, false);
      if (fresh) {
        setData(fresh);
        setLastPulseAt(Date.now());
      }
    }
  }, [isUpcomingMode, selectedDate, simulate, fetchUpcoming, fetchBoard]);

  return {
    data,
    upcomingData,
    loading,
    error,
    sseConnected,
    lastPulseAt,
    manualRefresh,
  };
}

export function useGameDetail(gameId: string | null, simulate: boolean) {
  const cacheKey = gameId ? `${gameId}:${simulate ? 'sim' : 'real'}` : '';
  const [detail, setDetail] = useState<GameDetailResponse | null>(() =>
    cacheKey ? detailMemoryCache.get(cacheKey) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!gameId) {
      setDetail(null);
      setError(null);
      return;
    }

    const cached = detailMemoryCache.get(cacheKey);
    if (cached) {
      setDetail(cached);
      setLoading(false);
    } else {
      setDetail(null);
      setLoading(true);
    }

    let cancelled = false;
    fetch(`/api/nba/game/${encodeURIComponent(gameId)}?simulate=${simulate ? '1' : '0'}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: GameDetailResponse) => {
        if (cancelled) return;
        detailMemoryCache.set(cacheKey, json);
        setDetail(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载技术统计失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [gameId, simulate, cacheKey]);

  return { detail, setDetail, loading, error };
}

export function useStandings(active: boolean) {
  const [data, setData] = useState<StandingsResponse | null>(() => standingsMemoryCache);
  const [loading, setLoading] = useState<boolean>(() => !standingsMemoryCache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    if (standingsMemoryCache) {
      setData(standingsMemoryCache);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetch('/api/nba/standings')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: StandingsResponse) => {
        if (cancelled) return;
        standingsMemoryCache = json;
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载排名失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active]);

  return { data, loading, error };
}

export function useNbaLeaders(active: boolean) {
  const [data, setData] = useState<NbaLeadersResponse | null>(() => leadersMemoryCache);
  const [loading, setLoading] = useState<boolean>(() => !leadersMemoryCache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    if (leadersMemoryCache) {
      setData(leadersMemoryCache);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetch('/api/nba/leaders')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: NbaLeadersResponse) => {
        if (cancelled) return;
        leadersMemoryCache = json;
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载联盟数据榜失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active]);

  return { data, loading, error };
}

export function useNbaTeamHub(teamKey: string | null) {
  const normKey = teamKey ? teamKey.trim().toUpperCase() : '';
  const [data, setData] = useState<NbaTeamHubResponse | null>(() =>
    normKey ? teamHubMemoryCache.get(normKey) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!normKey) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cached = teamHubMemoryCache.get(normKey);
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
    fetch(`/api/nba/team/${encodeURIComponent(normKey)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((json: NbaTeamHubResponse) => {
        if (cancelled) return;
        teamHubMemoryCache.set(normKey, json);
        if (json.team.abbr) {
          teamHubMemoryCache.set(json.team.abbr.toUpperCase(), json);
        }
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载球队主页失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [normKey]);

  return { data, loading, error };
}

export function usePlayerGameLog(playerId: string | null) {
  const [data, setData] = useState<PlayerGameLogResponse | null>(() =>
    playerId ? playerLogMemoryCache.get(playerId) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!playerId) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cached = playerLogMemoryCache.get(playerId);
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
    fetch(`/api/nba/player/${encodeURIComponent(playerId)}/gamelog`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((json: PlayerGameLogResponse) => {
        if (cancelled) return;
        playerLogMemoryCache.set(playerId, json);
        setData(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '暂无该球员近期逐场统计');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [playerId]);

  return { data, loading, error };
}
