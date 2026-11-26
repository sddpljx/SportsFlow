import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  GameDetailResponse,
  PlayerGameLogResponse,
  ScoreboardResponse,
  StandingsResponse,
} from '../types/nba';

const boardMemoryCache = new Map<string, ScoreboardResponse>();
const detailMemoryCache = new Map<string, GameDetailResponse>();
const playerLogMemoryCache = new Map<string, PlayerGameLogResponse>();
let standingsMemoryCache: StandingsResponse | null = null;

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

export function useScoreboard(
  enabled: boolean,
  date: string,
  simulate: boolean,
  selectedGameId: string | null,
  onLiveGameDetail?: (detail: GameDetailResponse) => void
) {
  const cacheKey = makeBoardKey(date, simulate);
  const [data, setData] = useState<ScoreboardResponse | null>(
    () => boardMemoryCache.get(cacheKey) ?? null
  );
  const [loading, setLoading] = useState<boolean>(() => !boardMemoryCache.has(cacheKey));
  const [error, setError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [lastPulseAt, setLastPulseAt] = useState<number>(0);

  const detailCallbackRef = useRef(onLiveGameDetail);
  detailCallbackRef.current = onLiveGameDetail;

  const fetchBoard = useCallback(async (targetDate: string, sim: boolean, silent = false) => {
    const key = makeBoardKey(targetDate, sim);
    if (!silent && !boardMemoryCache.has(key)) {
      setLoading(true);
    }
    try {
      const res = await fetch(
        `/api/nba/scoreboard?date=${encodeURIComponent(targetDate)}&simulate=${sim ? '1' : '0'}`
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
  }, []);

  // Immediate state sync from memory cache + silent prefetch of yesterday & tomorrow (0ms date switch!)
  useEffect(() => {
    if (!enabled) return;
    setError(null);
    const cached = boardMemoryCache.get(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetchBoard(date, simulate, Boolean(cached)).then((fresh) => {
      if (!cancelled && fresh) {
        setData(fresh);
        setLoading(false);
      }
    });

    // Prefetch adjacent dates in background for instant 0ms switching
    if (!simulate) {
      const prev = addDays(date, -1);
      const next = addDays(date, 1);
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
  }, [enabled, cacheKey, date, simulate, fetchBoard]);

  const isImmutableDay = Boolean(data?.immutable) && !simulate;

  // Real-time SSE stream subscription (automatically skipped for immutable historical dates!)
  useEffect(() => {
    if (!enabled || isImmutableDay) {
      setSseConnected(false);
      return;
    }
    const params = new URLSearchParams({
      date,
      simulate: simulate ? '1' : '0',
    });
    if (selectedGameId) {
      params.set('gameId', selectedGameId);
    }

    const es = new EventSource(`/api/nba/stream?${params.toString()}`);

    es.onopen = () => {
      setSseConnected(true);
    };

    es.addEventListener('scoreboard', (ev: MessageEvent) => {
      try {
        const parsed: ScoreboardResponse = JSON.parse(ev.data);
        boardMemoryCache.set(makeBoardKey(date, simulate), parsed);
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
  }, [enabled, isImmutableDay, date, simulate, selectedGameId]);

  const manualRefresh = useCallback(async () => {
    const fresh = await fetchBoard(date, simulate, false);
    if (fresh) {
      setData(fresh);
      setLastPulseAt(Date.now());
    }
  }, [date, simulate, fetchBoard]);

  return { data, loading, error, sseConnected, lastPulseAt, manualRefresh };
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
