import { useCallback, useEffect, useState } from 'react';
import type { NormalizedGame } from '../types/nba';
import type { LolMatchCardData } from '../types/lol';
import type { NormalizedSoccerMatch } from '../types/soccer';
import type {
  CrossSportPulseResponse,
  SearchDirectoryItem,
  SearchDirectoryResponse,
} from '../types/search';

let cachedDirectory: SearchDirectoryItem[] | null = null;
let directoryInflight: Promise<SearchDirectoryItem[]> | null = null;
const pulseCache = new Map<string, CrossSportPulseResponse>();

async function loadDirectoryOnce(): Promise<SearchDirectoryItem[]> {
  if (cachedDirectory) return cachedDirectory;
  if (directoryInflight) return directoryInflight;

  directoryInflight = fetch('/api/search/directory')
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: SearchDirectoryResponse = await res.json();
      cachedDirectory = json.items || [];
      return cachedDirectory;
    })
    .finally(() => {
      directoryInflight = null;
    });

  return directoryInflight;
}

export function useSearchDirectory(modalOpen: boolean) {
  const [items, setItems] = useState<SearchDirectoryItem[]>(
    () => cachedDirectory ?? []
  );
  const [loading, setLoading] = useState<boolean>(false);

  // Warm directory gently in background after initial page paint
  useEffect(() => {
    if (cachedDirectory) return;
    const timer = window.setTimeout(() => {
      loadDirectoryOnce()
        .then((list) => setItems(list))
        .catch(() => {});
    }, 1400);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    if (cachedDirectory) {
      setItems(cachedDirectory);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadDirectoryOnce()
      .then((list) => {
        if (!cancelled) setItems(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [modalOpen]);

  return { items, loading };
}

export function useCrossSportPulse(enabled: boolean, simulate: boolean) {
  const key = simulate ? 'sim' : 'real';
  const [data, setData] = useState<CrossSportPulseResponse | null>(
    () => pulseCache.get(key) ?? null
  );
  const [loading, setLoading] = useState<boolean>(() => !pulseCache.has(key));
  const [lastPulseAt, setLastPulseAt] = useState<number>(0);

  const fetchPulse = useCallback(async (sim: boolean, silent = false) => {
    const k = sim ? 'sim' : 'real';
    if (!silent && !pulseCache.has(k)) setLoading(true);
    try {
      const res = await fetch(`/api/pulse?simulate=${sim ? '1' : '0'}`);
      if (!res.ok) return null;
      const json: CrossSportPulseResponse = await res.json();
      pulseCache.set(k, json);
      setData(json);
      setLastPulseAt(Date.now());
      return json;
    } catch {
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const hit = pulseCache.get(key);
    if (hit) {
      setData(hit);
      setLoading(false);
    }
    void fetchPulse(simulate, Boolean(hit));
  }, [enabled, key, simulate, fetchPulse]);

  useEffect(() => {
    if (!enabled) return;
    const es = new EventSource(
      `/api/pulse/stream?simulate=${simulate ? '1' : '0'}`
    );
    es.addEventListener('crossSportPulse', (ev: MessageEvent) => {
      try {
        const parsed: CrossSportPulseResponse = JSON.parse(ev.data);
        pulseCache.set(key, parsed);
        setData(parsed);
        setLoading(false);
        setLastPulseAt(Date.now());
      } catch {
        // Ignore malformed SSE payload
      }
    });
    return () => {
      es.close();
    };
  }, [enabled, key, simulate]);

  const manualRefresh = useCallback(async () => {
    await fetchPulse(simulate, false);
  }, [fetchPulse, simulate]);

  return { data, loading, lastPulseAt, manualRefresh };
}

export interface ClutchAlertItem {
  key: string;
  sport: 'nba' | 'soccer' | 'lol';
  severity: 'critical' | 'high';
  badgeCn: string;
  headlineCn: string;
  subCn: string;
  isFavorite: boolean;
  nbaGame?: NormalizedGame;
  soccerMatch?: NormalizedSoccerMatch;
  lolMatch?: LolMatchCardData;
}

function parseNbaRemSec(clock: string): number {
  const clean = String(clock || '').trim();
  if (!clean) return 720;
  if (clean.includes(':')) {
    const [m, s] = clean.split(':');
    return (Number(m) || 0) * 60 + (parseFloat(s || '0') || 0);
  }
  return parseFloat(clean) || 0;
}

function parseMinuteInt(clock: string): number {
  const m = String(clock || '').match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

export function computeClutchAlerts(params: {
  pulse: CrossSportPulseResponse | null;
  noSpoiler: boolean;
  isFavNba: (abbr: string) => boolean;
  isFavSoccer: (id: string) => boolean;
  isFavLol: (code: string) => boolean;
}): ClutchAlertItem[] {
  const { pulse, noSpoiler, isFavNba, isFavSoccer, isFavLol } = params;
  if (!pulse) return [];

  const alerts: ClutchAlertItem[] = [];

  // 1. NBA Clutch (Q4/OT <= 3:30 & margin <= 6) + 40pt Eruption
  for (const g of pulse.nba.liveGames) {
    const remSec = parseNbaRemSec(g.displayClock);
    const margin = Math.abs((g.away.score ?? 0) - (g.home.score ?? 0));
    const isFav = isFavNba(g.away.abbr) || isFavNba(g.home.abbr);

    if (g.period >= 4 && remSec <= 210 && margin <= 6) {
      const pTag = g.period > 4 ? `OT${g.period - 4}` : '末节';
      alerts.push({
        key: `nba:clutch:${g.id}:p${g.period}`,
        sport: 'nba',
        severity: 'critical',
        badgeCn: g.period > 4 ? '加时决战' : '末节决胜',
        headlineCn: noSpoiler
          ? `${g.away.nameCn} vs ${g.home.nameCn} · ${pTag}关键时刻`
          : `${g.away.nameCn} ${g.away.score ?? 0}-${g.home.score ?? 0} ${
              g.home.nameCn
            } · ${g.statusText}`,
        subCn: noSpoiler
          ? '比赛进入最后读秒决战阶段，点击切入无剧透直播'
          : g.lastAction || '分差紧咬悬念拉满，点击直达文字实况与进球特效',
        isFavorite: isFav,
        nbaGame: g,
      });
      continue;
    }

    const star40 = [...g.away.topPerformers, ...g.home.topPerformers].find(
      (tp) => tp.category === 'points' && parseInt(tp.value, 10) >= 40
    );
    if (star40) {
      alerts.push({
        key: `nba:40pt:${g.id}:${star40.id || star40.nameCn}`,
        sport: 'nba',
        severity: 'high',
        badgeCn: '高分爆发',
        headlineCn: noSpoiler
          ? `${g.away.nameCn} vs ${g.home.nameCn} · 球星高能飙分夜`
          : `${star40.nameCn} 已轰下 ${star40.value} 分 · ${g.away.nameCn} ${
              g.away.score ?? 0
            }-${g.home.score ?? 0} ${g.home.nameCn}`,
        subCn: '点击进入实时投篮落点与文字直播',
        isFavorite: isFav,
        nbaGame: g,
      });
    }
  }

  // 2. Football Late-Game Thriller (78'+ & margin <= 1, or Shootout / Red Card)
  for (const m of pulse.soccer.liveMatches) {
    const min = parseMinuteInt(m.displayClock || m.statusText);
    const margin = Math.abs((m.home.score ?? 0) - (m.away.score ?? 0));
    const isFav = isFavSoccer(m.home.id) || isFavSoccer(m.away.id);
    const isShootout = /点球/.test(m.statusText);

    if (isShootout || (min >= 78 && margin <= 1)) {
      alerts.push({
        key: `soccer:clutch:${m.id}`,
        sport: 'soccer',
        severity: 'critical',
        badgeCn: isShootout ? '点球大战' : min >= 90 ? '伤停补时' : '终场悬念',
        headlineCn: noSpoiler
          ? `${m.leagueShortCn} · ${m.home.nameCn} vs ${m.away.nameCn} 终场读秒博弈`
          : `${m.leagueShortCn} · ${m.home.nameCn} ${m.home.score ?? 0}:${
              m.away.score ?? 0
            } ${m.away.nameCn} (${m.statusText})`,
        subCn: noSpoiler
          ? '悬念保留至最后阶段，点击切入绿茵实况'
          : m.lastAction || '随时可能诞生绝杀进球，点击查看实时攻势轴',
        isFavorite: isFav,
        soccerMatch: m,
      });
    } else if (m.home.redCards + m.away.redCards > 0) {
      alerts.push({
        key: `soccer:red:${m.id}`,
        sport: 'soccer',
        severity: 'high',
        badgeCn: '红牌风云',
        headlineCn: noSpoiler
          ? `${m.leagueShortCn} · ${m.home.nameCn} vs ${m.away.nameCn} 场上风云突变`
          : `${m.leagueShortCn} · ${m.home.nameCn} ${m.home.score ?? 0}:${
              m.away.score ?? 0
            } ${m.away.nameCn} 出现红牌判罚`,
        subCn: '点击查看场上首发阵型与关键事件轴',
        isFavorite: isFav,
        soccerMatch: m,
      });
    }
  }

  // 3. LOL Decider Game ("战歌局") or Late-Game Rift Clash (>= 28:00 & close gold / Baron)
  for (const m of pulse.lol.liveMatches) {
    const winsNeeded = Math.ceil(m.bestOf / 2);
    const isDecider =
      m.bestOf >= 3 &&
      m.teamA.gameWins === winsNeeded - 1 &&
      m.teamB.gameWins === winsNeeded - 1;
    const isFav = isFavLol(m.teamA.code) || isFavLol(m.teamB.code);
    const riftMin = m.liveRift ? parseMinuteInt(m.liveRift.clockText) : 0;
    const isLateClose =
      Boolean(m.liveRift) &&
      riftMin >= 28 &&
      Math.abs(m.liveRift!.goldDiff) <= 3800;

    if (isDecider || isLateClose) {
      alerts.push({
        key: `lol:clutch:${m.id}:g${m.liveRift?.gameNumber || 1}`,
        sport: 'lol',
        severity: isDecider ? 'critical' : 'high',
        badgeCn:
          isDecider && m.bestOf === 5
            ? '战歌响起'
            : isDecider
            ? '决胜生死局'
            : '后期龙团',
        headlineCn: noSpoiler
          ? `${m.leagueName} · ${m.teamA.code} vs ${m.teamB.code} 白热化激战中`
          : `${m.leagueName} · ${m.teamA.code} ${m.teamA.gameWins}:${m.teamB.gameWins} ${m.teamB.code} (${m.statusText})`,
        subCn: noSpoiler
          ? '点击切入无剧透对局面板'
          : m.liveRift?.lastAction || '大龙与远古龙视野决战一触即发，点击查看实时经济与出装',
        isFavorite: isFav,
        lolMatch: m,
      });
    }
  }

  alerts.sort((a, b) => {
    if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return 0;
  });

  return alerts;
}
