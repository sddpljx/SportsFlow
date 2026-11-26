import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LolMatchDetailResponse,
  LolRegionFilter,
  LolScheduleResponse,
  LolStandingsResponse,
} from '../types/lol';

const lolSchedCache = new Map<string, LolScheduleResponse>();
const lolDetailCache = new Map<string, LolMatchDetailResponse>();
let lolStandingsCache: LolStandingsResponse | null = null;

function schedKey(region: LolRegionFilter, simulate: boolean) {
  return `${region}:${simulate ? 'sim' : 'real'}`;
}

function detailKey(matchId: string, gameNum: number | undefined, simulate: boolean) {
  return `${matchId}:g${gameNum ?? 'auto'}:${simulate ? 'sim' : 'real'}`;
}

export function useLolSchedule(
  enabled: boolean,
  region: LolRegionFilter,
  simulate: boolean,
  selectedMatchId: string | null,
  selectedGameNum: number | undefined,
  onLiveDetail?: (detail: LolMatchDetailResponse) => void
) {
  const key = schedKey(region, simulate);
  const [data, setData] = useState<LolScheduleResponse | null>(
    () => lolSchedCache.get(key) ?? null
  );
  const [loading, setLoading] = useState<boolean>(() => !lolSchedCache.has(key));
  const [error, setError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [lastPulseAt, setLastPulseAt] = useState<number>(0);

  const detailCbRef = useRef(onLiveDetail);
  detailCbRef.current = onLiveDetail;

  const fetchSchedule = useCallback(
    async (targetRegion: LolRegionFilter, sim: boolean, silent = false) => {
      const k = schedKey(targetRegion, sim);
      if (!silent && !lolSchedCache.has(k)) {
        setLoading(true);
      }
      try {
        const res = await fetch(
          `/api/lol/schedule?region=${encodeURIComponent(targetRegion)}&simulate=${sim ? '1' : '0'}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: LolScheduleResponse = await res.json();
        lolSchedCache.set(k, json);
        return json;
      } catch (err: any) {
        if (!silent) setError(err?.message || '加载 LOL 赛程失败');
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
    const cached = lolSchedCache.get(key);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetchSchedule(region, simulate, Boolean(cached)).then((fresh) => {
      if (!cancelled && fresh) {
        setData(fresh);
        setLoading(false);
      }
    });

    // Silently prefetch LPL & LCK tabs so switching regions is 0ms!
    if (!simulate) {
      const others: LolRegionFilter[] = (['all', 'lpl', 'lck', 'intl'] as const).filter(
        (r) => r !== region
      );
      const timer = window.setTimeout(() => {
        for (const r of others) {
          if (!lolSchedCache.has(schedKey(r, false))) {
            fetchSchedule(r, false, true);
          }
        }
      }, 250);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [enabled, key, region, simulate, fetchSchedule]);

  // Real-time SSE connection when LOL tab is active
  useEffect(() => {
    if (!enabled) {
      setSseConnected(false);
      return;
    }

    const params = new URLSearchParams({
      region,
      simulate: simulate ? '1' : '0',
    });
    if (selectedMatchId) {
      params.set('matchId', selectedMatchId);
      if (selectedGameNum) {
        params.set('game', String(selectedGameNum));
      }
    }

    const es = new EventSource(`/api/lol/stream?${params.toString()}`);

    es.onopen = () => setSseConnected(true);

    es.addEventListener('lolSchedule', (ev: MessageEvent) => {
      try {
        const parsed: LolScheduleResponse = JSON.parse(ev.data);
        lolSchedCache.set(schedKey(region, simulate), parsed);
        setData(parsed);
        setLoading(false);
        setError(null);
        setSseConnected(true);
        setLastPulseAt(Date.now());
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('lolMatchDetail', (ev: MessageEvent) => {
      try {
        const parsed: LolMatchDetailResponse = JSON.parse(ev.data);
        lolDetailCache.set(
          detailKey(parsed.match.id, parsed.activeGameNumber, simulate),
          parsed
        );
        detailCbRef.current?.(parsed);
      } catch {
        // Ignore malformed frame
      }
    });

    es.onerror = () => setSseConnected(false);

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [enabled, region, simulate, selectedMatchId, selectedGameNum]);

  const manualRefresh = useCallback(async () => {
    const fresh = await fetchSchedule(region, simulate, false);
    if (fresh) {
      setData(fresh);
      setLastPulseAt(Date.now());
    }
  }, [region, simulate, fetchSchedule]);

  return { data, loading, error, sseConnected, lastPulseAt, manualRefresh };
}

export function useLolMatchDetail(
  matchId: string | null,
  gameNum: number | undefined,
  simulate: boolean
) {
  const k = matchId ? detailKey(matchId, gameNum, simulate) : '';
  const [detail, setDetail] = useState<LolMatchDetailResponse | null>(() =>
    k ? lolDetailCache.get(k) ?? null : null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!matchId) {
      setDetail(null);
      setError(null);
      return;
    }

    const cached = lolDetailCache.get(k);
    if (cached) {
      setDetail(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    const qs = new URLSearchParams({ simulate: simulate ? '1' : '0' });
    if (gameNum) qs.set('game', String(gameNum));

    fetch(`/api/lol/match/${encodeURIComponent(matchId)}?${qs.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: LolMatchDetailResponse) => {
        if (cancelled) return;
        lolDetailCache.set(k, json);
        lolDetailCache.set(detailKey(matchId, json.activeGameNumber, simulate), json);
        setDetail(json);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || '加载对局详情失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, gameNum, simulate, k]);

  return { detail, setDetail, loading, error };
}

export function useLolStandings(active: boolean) {
  const [data, setData] = useState<LolStandingsResponse | null>(() => lolStandingsCache);
  const [loading, setLoading] = useState<boolean>(() => !lolStandingsCache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    if (lolStandingsCache) {
      setData(lolStandingsCache);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let cancelled = false;
    fetch('/api/lol/standings')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: LolStandingsResponse) => {
        if (cancelled) return;
        lolStandingsCache = json;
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
  }, [active]);

  return { data, loading, error };
}
