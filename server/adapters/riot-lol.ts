import type {
  LolGameNavItem,
  LolGoldDiffPoint,
  LolLiveRiftOverview,
  LolMatchCardData,
  LolMatchDetailResponse,
  LolMatchState,
  LolPlayerGameStats,
  LolRegionFilter,
  LolRole,
  LolScheduleResponse,
  LolSingleGameSummary,
  LolStandingGroup,
  LolStandingsResponse,
  LolTeamSide,
} from '../../src/types/lol';
import { apiCache } from '../cache';

const LOL_GW_BASE = 'https://esports-api.lolesports.com/persisted/gw';
const LOL_LIVESTATS_BASE = 'https://feed.lolesports.com/livestats/v1';
const PUBLIC_LOL_API_KEY = '0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z';

const LEAGUE_IDS = {
  lpl: '98767991314006698',
  lck: '98767991310872058',
  worlds: '98767975604431411',
  msi: '98767991325878492',
  firstStand: '113464388705111224',
  demacia: '117126995932274206',
  kespa: '116929044967296666',
};

const LEAGUE_LABEL_CN: Record<string, string> = {
  lpl: 'LPL',
  lck: 'LCK',
  worlds: '全球总决赛',
  msi: 'MSI 季中赛',
  first_stand: '全球先锋赛',
  demacia_cup: '德玛西亚杯',
  kespa_cup: 'KeSPA 杯',
};

const ROLE_CN: Record<LolRole, string> = {
  top: '上单',
  jungle: '打野',
  mid: '中单',
  bottom: '下路',
  support: '辅助',
};

const ROLE_ORDER: LolRole[] = ['top', 'jungle', 'mid', 'bottom', 'support'];

const SHANGHAI_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const SHANGHAI_TIME_FMT = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function toHttpsUrl(url?: string): string {
  if (!url) return '';
  return url.replace(/^http:\/\//i, 'https://');
}

async function fetchLolGw(endpoint: string, params: Record<string, string>): Promise<any> {
  const qs = new URLSearchParams({ hl: 'zh-CN', ...params }).toString();
  const url = `${LOL_GW_BASE}/${endpoint}?${qs}`;
  const res = await fetch(url, {
    headers: {
      'x-api-key': PUBLIC_LOL_API_KEY,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`LoL GW HTTP ${res.status} on ${endpoint}`);
  }
  return res.json();
}

async function fetchLiveStats(path: string, startingTime?: string): Promise<any | null> {
  const url = startingTime
    ? `${LOL_LIVESTATS_BASE}/${path}?startingTime=${encodeURIComponent(startingTime)}`
    : `${LOL_LIVESTATS_BASE}/${path}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 204) return null;
  if (!res.ok) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ============================================================
// Riot Data Dragon (Latest Patch + Simplified Chinese Champions)
// ============================================================
interface DDragonDict {
  version: string;
  champions: Record<
    string,
    {
      id: string;
      nameCn: string;
      avatarUrl: string;
    }
  >;
}

async function getDDragonDict(): Promise<DDragonDict> {
  const { data } = await apiCache.getOrFetch(
    'lol:ddragon:zh_CN',
    12 * 3600_000,
    async () => {
      const verRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      const versions: string[] = verRes.ok ? await verRes.json() : ['16.23.1'];
      const version = versions[0] || '16.23.1';

      const champRes = await fetch(
        `https://ddragon.leagueoflegends.com/cdn/${version}/data/zh_CN/champion.json`
      );
      const champJson: any = champRes.ok ? await champRes.json() : { data: {} };
      const rawData = champJson?.data || {};

      const champions: DDragonDict['champions'] = {};
      for (const key of Object.keys(rawData)) {
        const c = rawData[key];
        const id = String(c.id || key);
        // In zh_CN Data Dragon: `title` is the champion's proper name (e.g. 阿狸, 奎桑提, 李青), `name` is epithet (九尾妖狐)
        const nameCn = String(c.title || c.name || id);
        const avatarUrl = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${
          c.image?.full || `${id}.png`
        }`;
        champions[id] = { id, nameCn, avatarUrl };
        champions[id.toLowerCase()] = { id, nameCn, avatarUrl };
      }

      return { version, champions };
    },
    48 * 3600_000
  );
  return data;
}

function resolveChampion(dd: DDragonDict, championId: string) {
  const hit = dd.champions[championId] || dd.champions[championId?.toLowerCase()];
  if (hit) return hit;
  return {
    id: championId,
    nameCn: championId,
    avatarUrl: `https://ddragon.leagueoflegends.com/cdn/${dd.version}/img/champion/${championId}.png`,
  };
}

function roundTo10SecIso(ms: number): string {
  const rounded = Math.floor(ms / 10_000) * 10_000;
  return new Date(rounded).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// ============================================================
// Schedule Normalization
// ============================================================
function normalizeMatchEvent(ev: any): LolMatchCardData | null {
  if (!ev?.match?.id) return null;
  const match = ev.match;
  const teams = Array.isArray(match.teams) ? match.teams : [];
  if (teams.length < 2) return null;

  // Skip placeholder TBD vs TBD matches if both are TBD
  if (teams[0]?.code === 'TBD' && teams[1]?.code === 'TBD') return null;

  const startDt = new Date(ev.startTime);
  const beijingDate = SHANGHAI_DATE_FMT.format(startDt);
  const beijingTime = SHANGHAI_TIME_FMT.format(startDt);

  const rawState = String(ev.state || 'unstarted');
  const state: LolMatchState =
    rawState === 'inProgress'
      ? 'inProgress'
      : rawState === 'completed'
      ? 'completed'
      : 'unstarted';

  const bestOf = Number(match.strategy?.count || 3);
  const leagueSlug = String(ev.league?.slug || 'lol');
  const leagueName = LEAGUE_LABEL_CN[leagueSlug] || String(ev.league?.name || 'LOL');
  const leagueLogo = toHttpsUrl(ev.league?.image);

  const mapSide = (t: any): LolTeamSide => ({
    id: String(t?.id || t?.code || ''),
    code: String(t?.code || 'TBD'),
    name: String(t?.name || t?.code || '待定'),
    logo: toHttpsUrl(t?.image),
    gameWins: Number(t?.result?.gameWins ?? 0),
    record:
      t?.record && typeof t.record.wins === 'number'
        ? { wins: t.record.wins, losses: t.record.losses }
        : undefined,
  });

  const teamA = mapSide(teams[0]);
  const teamB = mapSide(teams[1]);

  let statusText = `${beijingTime} 开赛`;
  if (state === 'completed') statusText = '已结束';
  else if (state === 'inProgress') statusText = '进行中';

  return {
    id: String(match.id),
    startTimeIso: ev.startTime,
    beijingDate,
    beijingTime,
    state,
    statusText,
    leagueSlug,
    leagueName,
    leagueLogo,
    blockName: String(ev.blockName || ''),
    bestOf,
    teamA,
    teamB,
  };
}

async function fetchLeagueEvents(leagueIdParam: string, cacheKey: string): Promise<LolMatchCardData[]> {
  const { data } = await apiCache.getOrFetch(
    cacheKey,
    20_000,
    async () => {
      const json = await fetchLolGw('getSchedule', { leagueId: leagueIdParam });
      const events: any[] = json?.data?.schedule?.events || [];
      const list: LolMatchCardData[] = [];
      for (const ev of events) {
        const norm = normalizeMatchEvent(ev);
        if (norm) list.push(norm);
      }
      return list;
    },
    {
      staleMs: 180_000,
      resolvePolicy: (list) => {
        if (list.some((m) => m.state === 'inProgress')) {
          return { ttlMs: 15_000, staleMs: 60_000 };
        }
        const now = Date.now();
        let minDelta = Infinity;
        for (const m of list) {
          if (m.state === 'unstarted') {
            const ms = Date.parse(m.startTimeIso);
            if (Number.isFinite(ms) && ms >= now - 15 * 60_000) {
              minDelta = Math.min(minDelta, Math.max(0, ms - now));
            }
          }
        }
        if (minDelta <= 30 * 60_000) {
          return { ttlMs: 25_000, staleMs: 90_000 };
        }
        return { ttlMs: 300_000, staleMs: 1800_000 };
      },
    }
  );
  return data;
}

// ============================================================
// Live Rift Simulation Engine (for off-season / off-hours demo!)
// ============================================================
interface LolSimState {
  gameNumber: number;
  clockSec: number;
  blueKills: number;
  redKills: number;
  blueGold: number;
  redGold: number;
  blueTowers: number;
  redTowers: number;
  blueDragons: number;
  redDragons: number;
  blueBarons: number;
  redBarons: number;
  seriesWinsA: number;
  seriesWinsB: number;
  lastAction: string;
  scoringSide?: 'teamA' | 'teamB';
  lastTickAt: number;
}

const lolSimStore = new Map<string, LolSimState>();

const TEAM_STARS: Record<string, string[]> = {
  BLG: ['Bin', 'Xun', 'knight', 'Viper', 'ON'],
  TES: ['369', 'Kanavi', 'Creme', 'JackeyLove', 'Crisp'],
  IG: ['TheShy', 'Jiejie', 'Rookie', 'GALA', 'Meiko'],
  AL: ['Flandre', 'Tarzan', 'Shanks', 'Hope', 'Kael'],
  JDG: ['Ale', 'Xun', 'Scout', 'Peyz', 'Missing'],
  WBG: ['Breathe', 'Tian', 'Xiaohu', 'Light', 'Hang'],
  NIP: ['Shanji', 'Aki', 'Rookie', 'Photic', 'Zhuo'],
  WE: ['Cube', 'Heng', 'Karis', 'Taeyoon', 'Vampire'],
  GEN: ['Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro'],
  T1: ['Doran', 'Oner', 'Faker', 'Gumayusi', 'Keria'],
  HLE: ['Zeus', 'Peanut', 'Zeka', 'Viper', 'Delight'],
  DK: ['Siwoo', 'Lucid', 'ShowMaker', 'Aiming', 'BeryL'],
  KT: ['PerfecT', 'Cuzz', 'Bdd', 'deokdam', 'Way'],
};

const KILL_ACTIONS = [
  '河道完美拉扯完成单杀',
  '野区遭遇战果断闪现开团击杀',
  '中路抓机会配合打野越塔强杀',
  '小龙坑团战侧面切入收割双杀',
  '边路单带反杀对手拿到赏金',
];

const OBJ_ACTIONS = [
  { text: '控下元素亚龙，叠加龙魂层数', type: 'dragon' as const, gold: 600 },
  { text: '推掉中路外塔，扩大视野压制', type: 'tower' as const, gold: 850 },
  { text: '团战获胜顺势拿下纳什男爵！', type: 'baron' as const, gold: 1500 },
];

function pickRand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function stepLolSim(base: LolMatchCardData): LolMatchCardData {
  const now = Date.now();
  let st = lolSimStore.get(base.id);

  if (!st) {
    const seed = Number(base.id.slice(-4)) || 1234;
    const maxPrevWins = Math.max(1, Math.ceil(base.bestOf / 2) - 1);
    const winsA = Math.min(maxPrevWins, base.teamA.gameWins);
    const winsB = Math.min(maxPrevWins, base.teamB.gameWins);
    const gNum = Math.min(base.bestOf, winsA + winsB + 1);
    const initMin = 21 + (seed % 9);

    st = {
      gameNumber: gNum,
      clockSec: initMin * 60 + (seed % 50),
      blueKills: 8 + (seed % 7),
      redKills: 7 + ((seed * 3) % 7),
      blueGold: initMin * 1850 + (seed % 2200),
      redGold: initMin * 1830 + ((seed * 7) % 2200),
      blueTowers: 3 + (seed % 4),
      redTowers: 3 + ((seed * 2) % 4),
      blueDragons: 1 + (seed % 3),
      redDragons: 1 + ((seed + 1) % 3),
      blueBarons: seed % 2,
      redBarons: 0,
      seriesWinsA: winsA,
      seriesWinsB: winsB,
      lastAction: `第${gNum}局 · ${base.teamA.code} 与 ${base.teamB.code} 大龙河道视野博弈中`,
      lastTickAt: now,
    };
    lolSimStore.set(base.id, st);
  }

  if (now - st.lastTickAt >= 2000) {
    st.lastTickAt = now;
    const secGain = 8 + Math.floor(Math.random() * 9);
    st.clockSec += secGain;

    // Passive ambient farm gold
    st.blueGold += Math.round(secGain * (28 + Math.random() * 8));
    st.redGold += Math.round(secGain * (28 + Math.random() * 8));

    if (st.clockSec > 41 * 60) {
      // Reset smoothly to mid-game climax
      st.clockSec = 19 * 60 + 20;
      st.blueKills = 6;
      st.redKills = 6;
      st.blueGold = 35200;
      st.redGold = 34900;
      st.blueTowers = 3;
      st.redTowers = 3;
      st.blueDragons = 1;
      st.redDragons = 2;
      st.blueBarons = 0;
      st.redBarons = 0;
    }

    if (Math.random() < 0.78) {
      const isA = Math.random() < 0.51;
      const side: 'teamA' | 'teamB' = isA ? 'teamA' : 'teamB';
      const team = isA ? base.teamA : base.teamB;
      const roster = TEAM_STARS[team.code.toUpperCase()] || [team.code];
      const player = pickRand(roster);

      if (Math.random() < 0.72) {
        const killsGain = Math.random() < 0.22 ? 2 : 1;
        const bounty = killsGain * 350 + Math.floor(Math.random() * 200);
        if (isA) {
          st.blueKills += killsGain;
          st.blueGold += bounty;
        } else {
          st.redKills += killsGain;
          st.redGold += bounty;
        }
        st.lastAction = `${team.code} ${player} ${pickRand(KILL_ACTIONS)} +${bounty}G`;
        st.scoringSide = side;
      } else {
        const obj = pickRand(OBJ_ACTIONS);
        if (isA) {
          st.blueGold += obj.gold;
          if (obj.type === 'tower') st.blueTowers = Math.min(11, st.blueTowers + 1);
          if (obj.type === 'dragon') st.blueDragons = Math.min(4, st.blueDragons + 1);
          if (obj.type === 'baron') st.blueBarons += 1;
        } else {
          st.redGold += obj.gold;
          if (obj.type === 'tower') st.redTowers = Math.min(11, st.redTowers + 1);
          if (obj.type === 'dragon') st.redDragons = Math.min(4, st.redDragons + 1);
          if (obj.type === 'baron') st.redBarons += 1;
        }
        st.lastAction = `${team.code} ${obj.text} +${obj.gold}G`;
        st.scoringSide = side;
      }
    } else {
      st.scoringSide = undefined;
    }
    st.blueBarons = Math.min(3, st.blueBarons);
    st.redBarons = Math.min(3, st.redBarons);
  }

  const mm = String(Math.floor(st.clockSec / 60)).padStart(2, '0');
  const ss = String(st.clockSec % 60).padStart(2, '0');
  const clockText = `${mm}:${ss}`;

  const liveRift: LolLiveRiftOverview = {
    gameNumber: st.gameNumber,
    clockText,
    blueTeamCode: base.teamA.code,
    redTeamCode: base.teamB.code,
    blueKills: st.blueKills,
    redKills: st.redKills,
    blueGold: st.blueGold,
    redGold: st.redGold,
    goldDiff: st.blueGold - st.redGold,
    blueTowers: st.blueTowers,
    redTowers: st.redTowers,
    blueDragons: st.blueDragons,
    redDragons: st.redDragons,
    blueBarons: st.blueBarons,
    redBarons: st.redBarons,
    lastAction: st.lastAction,
    scoringSide: st.scoringSide,
  };

  return {
    ...base,
    state: 'inProgress',
    statusText: `第${st.gameNumber}局 ${clockText}`,
    isSimulated: true,
    teamA: { ...base.teamA, gameWins: st.seriesWinsA },
    teamB: { ...base.teamB, gameWins: st.seriesWinsB },
    liveRift,
  };
}

export async function getLolSchedule(
  region: LolRegionFilter = 'all',
  simulate = false
): Promise<LolScheduleResponse> {
  const dd = await getDDragonDict();

  let list: LolMatchCardData[] = [];
  if (region === 'lpl') {
    list = await fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:lpl');
  } else if (region === 'lck') {
    list = await fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:lck');
  } else if (region === 'intl') {
    list = await fetchLeagueEvents(
      `${LEAGUE_IDS.worlds},${LEAGUE_IDS.msi},${LEAGUE_IDS.firstStand},${LEAGUE_IDS.demacia}`,
      'lol:sched:intl'
    );
  } else {
    // 'all': combine latest highlights from LPL, LCK, and Worlds/International so user sees all focal battles
    const [lplList, lckList, intlList] = await Promise.all([
      fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:lpl'),
      fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:lck'),
      fetchLeagueEvents(
        `${LEAGUE_IDS.worlds},${LEAGUE_IDS.demacia}`,
        'lol:sched:intl_core'
      ),
    ]);

    const seen = new Set<string>();
    const combined = [
      ...lplList.slice(-14),
      ...lckList.slice(-14),
      ...intlList.slice(-16),
    ];
    for (const item of combined) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    }
  }

  // Sort: inProgress first -> unstarted ascending -> completed newest first!
  const sorted = [...list].sort((a, b) => {
    const rank = (s: LolMatchState) => (s === 'inProgress' ? 0 : s === 'unstarted' ? 1 : 2);
    if (rank(a.state) !== rank(b.state)) return rank(a.state) - rank(b.state);
    if (a.state === 'unstarted') {
      return a.startTimeIso.localeCompare(b.startTimeIso);
    }
    return b.startTimeIso.localeCompare(a.startTimeIso);
  });

  let finalMatches = sorted.slice(0, 36);

  if (simulate && finalMatches.length > 0) {
    if (region === 'all') {
      // Showcase a balanced mix of LPL, LCK, and Worlds focal series in Live Simulation!
      const pickTop = (slug: string, n: number) =>
        sorted.filter((m) => m.leagueSlug === slug).slice(0, n);
      const featuredIds = new Set([
        ...pickTop('lpl', 2).map((m) => m.id),
        ...pickTop('lck', 1).map((m) => m.id),
        ...pickTop('worlds', 1).map((m) => m.id),
      ]);
      const featured = sorted
        .filter((m) => featuredIds.has(m.id))
        .map((m) => stepLolSim(m));
      const rest = finalMatches.filter((m) => !featuredIds.has(m.id));
      finalMatches = [...featured, ...rest].slice(0, 36);
    } else {
      const simTargetCount = Math.min(4, finalMatches.length);
      finalMatches = finalMatches.map((m, idx) =>
        idx < simTargetCount ? stepLolSim(m) : m
      );
    }
  }

  const liveCount = finalMatches.filter((m) => m.state === 'inProgress').length;

  return {
    region,
    matches: finalMatches,
    liveCount,
    simulate,
    ddVersion: dd.version,
    fetchedAt: new Date().toISOString(),
  };
}

// ============================================================
// Single Match & Per-Game 5v5 Lane Detail (Riot LiveStats + DDragon)
// ============================================================
async function fetchSingleGameScoreboard(
  gameNav: LolGameNavItem,
  teamMetaMap: Map<string, LolTeamSide>,
  dd: DDragonDict
): Promise<LolSingleGameSummary | null> {
  if (gameNav.state === 'unstarted' || gameNav.state === 'unneeded') {
    return null;
  }

  const cacheTtl = gameNav.state === 'completed' ? 600_000 : 8_000;

  const { data } = await apiCache.getOrFetch(
    `lol:game:scoreboard:${gameNav.gameId}`,
    cacheTtl,
    async () => {
      // 1. Fetch initial window to obtain gameMetadata + game start timestamp
      const initWin = await fetchLiveStats(`window/${gameNav.gameId}`);
      if (!initWin?.gameMetadata || !Array.isArray(initWin?.frames) || initWin.frames.length === 0) {
        return null;
      }

      const meta = initWin.gameMetadata;
      const startIso: string = initWin.frames[0].rfc460Timestamp;
      const startMs = new Date(startIso).getTime();

      // 2. Determine target timestamp: for completed games, +3 hours clamps to exact end-of-game frame!
      const targetIso =
        gameNav.state === 'completed'
          ? roundTo10SecIso(startMs + 3 * 3600 * 1000)
          : roundTo10SecIso(Date.now() - 30_000);

      // Sample 4 intermediate timestamps in parallel to build a genuine Gold Lead curve!
      const sampleMinutes = [6, 13, 20, 27];
      const [endWin, endDet, ...midWins] = await Promise.all([
        fetchLiveStats(`window/${gameNav.gameId}`, targetIso),
        fetchLiveStats(`details/${gameNav.gameId}`, targetIso),
        ...sampleMinutes.map((m) =>
          fetchLiveStats(`window/${gameNav.gameId}`, roundTo10SecIso(startMs + m * 60_000))
        ),
      ]);

      const activeWin = endWin?.frames?.length ? endWin : initWin;
      const lastFrame = activeWin.frames[activeWin.frames.length - 1];
      const endMs = new Date(lastFrame.rfc460Timestamp).getTime();
      const durSec = Math.max(0, Math.round((endMs - startMs) / 1000));
      const durMin = Math.floor(durSec / 60);
      const durRem = durSec % 60;
      const durationText = `${String(durMin).padStart(2, '0')}:${String(durRem).padStart(2, '0')}`;

      const detFrame = endDet?.frames?.[endDet.frames.length - 1];
      const detByPid = new Map<number, any>();
      for (const dp of detFrame?.participants || []) {
        detByPid.set(Number(dp.participantId), dp);
      }

      const buildPlayers = (
        metaParticipants: any[],
        frameParticipants: any[]
      ): LolPlayerGameStats[] => {
        const frameByPid = new Map<number, any>();
        for (const fp of frameParticipants || []) {
          frameByPid.set(Number(fp.participantId), fp);
        }

        const list: LolPlayerGameStats[] = (metaParticipants || []).map((mp) => {
          const pid = Number(mp.participantId);
          const fp = frameByPid.get(pid) || {};
          const dp = detByPid.get(pid) || {};
          const champ = resolveChampion(dd, String(mp.championId || ''));
          const role = (ROLE_ORDER.includes(mp.role) ? mp.role : 'mid') as LolRole;
          const rawSummoner = String(mp.summonerName || '');
          const cleanName = rawSummoner.includes(' ')
            ? rawSummoner.split(' ').slice(1).join(' ')
            : rawSummoner;

          // Filter duplicate/consumable trinket overflow to max 6 core items + 1 trinket
          const rawItems: number[] = Array.isArray(dp.items) ? dp.items : [];
          const validItems = rawItems
            .filter((id) => id > 0)
            .slice(0, 7)
            .map((id) => ({
              id,
              iconUrl: `https://ddragon.leagueoflegends.com/cdn/${dd.version}/img/item/${id}.png`,
            }));

          return {
            participantId: pid,
            summonerName: rawSummoner,
            displayName: cleanName || rawSummoner,
            role,
            roleCn: ROLE_CN[role] || '选手',
            championId: champ.id,
            championNameCn: champ.nameCn,
            championAvatar: champ.avatarUrl,
            level: Number(fp.level || dp.level || 1),
            kills: Number(fp.kills ?? dp.kills ?? 0),
            deaths: Number(fp.deaths ?? dp.deaths ?? 0),
            assists: Number(fp.assists ?? dp.assists ?? 0),
            creepScore: Number(fp.creepScore ?? dp.creepScore ?? 0),
            totalGold: Number(fp.totalGold ?? dp.totalGoldEarned ?? 0),
            damageShare: Math.round(Number(dp.championDamageShare ?? 0) * 1000) / 10,
            killParticipation: Math.round(Number(dp.killParticipation ?? 0) * 1000) / 10,
            items: validItems,
          };
        });

        list.sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
        return list;
      };

      const blueMetaId = String(meta.blueTeamMetadata?.esportsTeamId || gameNav.blueTeamId);
      const redMetaId = String(meta.redTeamMetadata?.esportsTeamId || gameNav.redTeamId);

      const blueSideInfo = teamMetaMap.get(blueMetaId) || {
        id: blueMetaId,
        code: 'BLUE',
        name: '蓝色方',
        logo: '',
        gameWins: 0,
      };
      const redSideInfo = teamMetaMap.get(redMetaId) || {
        id: redMetaId,
        code: 'RED',
        name: '红色方',
        logo: '',
        gameWins: 0,
      };

      // Build Gold Lead series from start -> mid samples -> end
      const goldSeries: LolGoldDiffPoint[] = [{ minuteLabel: "00'", goldDiff: 0 }];
      sampleMinutes.forEach((m, idx) => {
        if (m * 60 >= durSec - 60) return;
        const mw = midWins[idx];
        const mf = mw?.frames?.[mw.frames.length - 1];
        if (mf?.blueTeam && mf?.redTeam) {
          const diff = Number(mf.blueTeam.totalGold || 0) - Number(mf.redTeam.totalGold || 0);
          goldSeries.push({ minuteLabel: `${String(m).padStart(2, '0')}'`, goldDiff: diff });
        }
      });

      const finalBlueGold = Number(lastFrame.blueTeam?.totalGold || 0);
      const finalRedGold = Number(lastFrame.redTeam?.totalGold || 0);
      goldSeries.push({
        minuteLabel: `${durMin}'`,
        goldDiff: finalBlueGold - finalRedGold,
      });

      const summary: LolSingleGameSummary = {
        gameId: gameNav.gameId,
        gameNumber: gameNav.number,
        state: gameNav.state,
        durationText,
        patchVersion: meta.patchVersion ? String(meta.patchVersion).split('.').slice(0, 2).join('.') : undefined,
        blueTeam: {
          id: blueSideInfo.id,
          code: blueSideInfo.code,
          name: blueSideInfo.name,
          logo: blueSideInfo.logo,
          totalGold: finalBlueGold,
          totalKills: Number(lastFrame.blueTeam?.totalKills || 0),
          towers: Number(lastFrame.blueTeam?.towers || 0),
          inhibitors: Number(lastFrame.blueTeam?.inhibitors || 0),
          barons: Number(lastFrame.blueTeam?.barons || 0),
          dragons: Array.isArray(lastFrame.blueTeam?.dragons) ? lastFrame.blueTeam.dragons : [],
          players: buildPlayers(
            meta.blueTeamMetadata?.participantMetadata,
            lastFrame.blueTeam?.participants
          ),
        },
        redTeam: {
          id: redSideInfo.id,
          code: redSideInfo.code,
          name: redSideInfo.name,
          logo: redSideInfo.logo,
          totalGold: finalRedGold,
          totalKills: Number(lastFrame.redTeam?.totalKills || 0),
          towers: Number(lastFrame.redTeam?.towers || 0),
          inhibitors: Number(lastFrame.redTeam?.inhibitors || 0),
          barons: Number(lastFrame.redTeam?.barons || 0),
          dragons: Array.isArray(lastFrame.redTeam?.dragons) ? lastFrame.redTeam.dragons : [],
          players: buildPlayers(
            meta.redTeamMetadata?.participantMetadata,
            lastFrame.redTeam?.participants
          ),
        },
        goldSeries,
      };

      return summary;
    },
    {
      staleMs: 1800_000,
      resolvePolicy: (summary) => {
        if (!summary) {
          return { ttlMs: 15_000, staleMs: 30_000, persist: false };
        }
        if (gameNav.state === 'completed') {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        return { ttlMs: 8_000, staleMs: 30_000 };
      },
    }
  );

  return data;
}

export async function getLolMatchDetail(
  matchId: string,
  requestedGameNum?: number,
  simulate = false
): Promise<LolMatchDetailResponse> {
  const dd = await getDDragonDict();

  const { data: evData } = await apiCache.getOrFetch(
    `lol:eventDetail:${matchId}`,
    30_000,
    () => fetchLolGw('getEventDetails', { id: matchId }),
    {
      staleMs: 300_000,
      resolvePolicy: (rawEv) => {
        const games: any[] = rawEv?.data?.event?.match?.games || [];
        if (
          games.length > 0 &&
          games.every((g) => g?.state === 'completed' || g?.state === 'unneeded')
        ) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (games.some((g) => g?.state === 'inProgress')) {
          return { ttlMs: 12_000, staleMs: 60_000 };
        }
        return { ttlMs: 180_000, staleMs: 900_000 };
      },
    }
  );

  const ev = evData?.data?.event;
  if (!ev?.match) {
    throw new Error(`LoL Match ${matchId} not found`);
  }

  const rawTeams: any[] = Array.isArray(ev.match.teams) ? ev.match.teams : [];
  const teamMetaMap = new Map<string, LolTeamSide>();
  for (const t of rawTeams) {
    const side: LolTeamSide = {
      id: String(t.id),
      code: String(t.code || 'TBD'),
      name: String(t.name || t.code || ''),
      logo: toHttpsUrl(t.image),
      gameWins: Number(t.result?.gameWins ?? 0),
    };
    teamMetaMap.set(side.id, side);
  }

  const rawGames: any[] = Array.isArray(ev.match.games) ? ev.match.games : [];
  const gamesNav: LolGameNavItem[] = rawGames.map((g) => {
    const gTeams: any[] = Array.isArray(g.teams) ? g.teams : [];
    const blue = gTeams.find((x) => x.side === 'blue') || gTeams[0];
    const red = gTeams.find((x) => x.side === 'red') || gTeams[1];
    return {
      gameId: String(g.id),
      number: Number(g.number),
      state: g.state,
      blueTeamId: String(blue?.id || ''),
      redTeamId: String(red?.id || ''),
    };
  });

  const playableGames = gamesNav.filter(
    (g) => g.state === 'completed' || g.state === 'inProgress'
  );

  // Build base match card
  const allComplete = gamesNav.length > 0 && gamesNav.every((g) => g.state === 'completed' || g.state === 'unneeded');
  const anyLive = gamesNav.some((g) => g.state === 'inProgress');
  let baseCard: LolMatchCardData = {
    id: matchId,
    startTimeIso: new Date().toISOString(),
    beijingDate: '',
    beijingTime: '',
    state: anyLive ? 'inProgress' : allComplete ? 'completed' : 'unstarted',
    statusText: anyLive ? '进行中' : allComplete ? '已结束' : '未开始',
    leagueSlug: String(ev.league?.slug || 'lol'),
    leagueName: LEAGUE_LABEL_CN[ev.league?.slug] || String(ev.league?.name || 'LOL'),
    leagueLogo: toHttpsUrl(ev.league?.image),
    blockName: String(ev.tournament?.name || ''),
    bestOf: Number(ev.match.strategy?.count || gamesNav.length || 3),
    teamA: rawTeams[0] ? teamMetaMap.get(String(rawTeams[0].id))! : { id: 'a', code: 'TBD', name: 'TBD', logo: '', gameWins: 0 },
    teamB: rawTeams[1] ? teamMetaMap.get(String(rawTeams[1].id))! : { id: 'b', code: 'TBD', name: 'TBD', logo: '', gameWins: 0 },
  };

  if (simulate && lolSimStore.has(matchId)) {
    baseCard = stepLolSim(baseCard);
  }

  let targetGame =
    (requestedGameNum ? gamesNav.find((g) => g.number === requestedGameNum) : undefined) ||
    (simulate && baseCard.liveRift
      ? playableGames.find((g) => g.number === baseCard.liveRift!.gameNumber)
      : undefined) ||
    playableGames.find((g) => g.state === 'inProgress') ||
    playableGames[playableGames.length - 1] ||
    gamesNav[0];

  let activeGame = targetGame
    ? await fetchSingleGameScoreboard(targetGame, teamMetaMap, dd)
    : null;

  // Overlay live Rift simulation values onto the active game when simulating!
  if (simulate && activeGame && baseCard.liveRift && activeGame.gameNumber === baseCard.liveRift.gameNumber) {
    const lr = baseCard.liveRift;
    const goldRatioB = activeGame.blueTeam.totalGold > 0 ? lr.blueGold / activeGame.blueTeam.totalGold : 1;
    const goldRatioR = activeGame.redTeam.totalGold > 0 ? lr.redGold / activeGame.redTeam.totalGold : 1;

    activeGame = {
      ...activeGame,
      state: 'inProgress',
      durationText: lr.clockText,
      blueTeam: {
        ...activeGame.blueTeam,
        totalGold: lr.blueGold,
        totalKills: lr.blueKills,
        towers: lr.blueTowers,
        barons: lr.blueBarons,
        players: activeGame.blueTeam.players.map((p) => ({
          ...p,
          totalGold: Math.round(p.totalGold * goldRatioB),
        })),
      },
      redTeam: {
        ...activeGame.redTeam,
        totalGold: lr.redGold,
        totalKills: lr.redKills,
        towers: lr.redTowers,
        barons: lr.redBarons,
        players: activeGame.redTeam.players.map((p) => ({
          ...p,
          totalGold: Math.round(p.totalGold * goldRatioR),
        })),
      },
      goldSeries: [
        ...activeGame.goldSeries.slice(0, -1),
        { minuteLabel: '实时', goldDiff: lr.goldDiff },
      ],
    };
  }

  return {
    match: baseCard,
    gamesNav,
    activeGameNumber: targetGame?.number || 1,
    activeGame,
    fetchedAt: new Date().toISOString(),
  };
}

// ============================================================
// LPL & LCK Official Standings
// ============================================================
export async function getLolStandings(): Promise<LolStandingsResponse> {
  const { data } = await apiCache.getOrFetch(
    'lol:standings:lpl_lck',
    300_000,
    async () => {
      // Discover latest tournament IDs for LPL & LCK dynamically (with verified fallbacks)
      const trnJson = await fetchLolGw('getTournamentsForLeague', {
        leagueId: `${LEAGUE_IDS.lpl},${LEAGUE_IDS.lck}`,
      });
      const leagues: any[] = trnJson?.data?.leagues || [];

      const pickLatestTournament = (fallbackId: string, slugPrefix: string) => {
        for (const lg of leagues) {
          const list: any[] = Array.isArray(lg.tournaments) ? lg.tournaments : [];
          const matching = list
            .filter((t) => String(t.slug || '').startsWith(slugPrefix))
            .sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
          if (matching.length > 0) {
            const latest = matching[matching.length - 1];
            return { id: String(latest.id), slug: String(latest.slug || '') };
          }
        }
        return { id: fallbackId, slug: slugPrefix };
      };

      const lplTrn = pickLatestTournament('115616254668930796', 'lpl');
      const lckTrn = pickLatestTournament('115548147890329817', 'lck');

      const stJson = await fetchLolGw('getStandings', {
        tournamentId: `${lplTrn.id},${lckTrn.id}`,
      });
      const standingsArr: any[] = stJson?.data?.standings || [];

      const extractGroups = (stObj: any): LolStandingGroup[] => {
        const groups: LolStandingGroup[] = [];
        for (const stage of stObj?.stages || []) {
          for (const sec of stage?.sections || []) {
            const rankings: any[] = Array.isArray(sec?.rankings) ? sec.rankings : [];
            if (rankings.length === 0) continue;

            const rows: LolStandingGroup['rows'] = [];
            for (const r of rankings) {
              const ordinal = Number(r.ordinal || rows.length + 1);
              for (const t of r.teams || []) {
                const wins = Number(t.record?.wins ?? 0);
                const losses = Number(t.record?.losses ?? 0);
                const total = wins + losses;
                const pct = total > 0 ? `${Math.round((wins / total) * 100)}%` : '0%';
                rows.push({
                  ordinal,
                  team: {
                    id: String(t.id || t.code),
                    code: String(t.code || ''),
                    name: String(t.name || t.code || ''),
                    logo: toHttpsUrl(t.image),
                  },
                  wins,
                  losses,
                  winPct: pct,
                });
              }
            }

            if (rows.length > 0) {
              groups.push({
                stageName: String(stage.name || '常规赛'),
                groupName: String(sec.name || stage.name || '积分榜'),
                rows,
              });
            }
          }
        }
        return groups;
      };

      // Identify which standing belongs to LPL vs LCK by checking known team codes (BLG/TES vs GEN/T1)
      let lplGroups: LolStandingGroup[] = [];
      let lckGroups: LolStandingGroup[] = [];

      for (const stObj of standingsArr) {
        const groups = extractGroups(stObj);
        const codes = new Set(
          groups.flatMap((g) => g.rows.map((r) => r.team.code.toUpperCase()))
        );
        if (codes.has('GEN') || codes.has('T1') || codes.has('HLE') || codes.has('DK')) {
          lckGroups = groups;
        } else if (codes.has('BLG') || codes.has('TES') || codes.has('IG') || codes.has('JDG')) {
          // Put 登峰组 (Ascend Group) before 涅槃组 (Nirvana Group)
          lplGroups = groups.sort((a, b) =>
            a.groupName.includes('登峰') ? -1 : b.groupName.includes('登峰') ? 1 : 0
          );
        }
      }

      return {
        lpl: {
          splitTitle: lplTrn.slug.replace(/_/g, ' ').toUpperCase(),
          groups: lplGroups,
        },
        lck: {
          splitTitle: lckTrn.slug.replace(/_/g, ' ').toUpperCase(),
          groups: lckGroups,
        },
        fetchedAt: new Date().toISOString(),
      };
    },
    3600_000
  );

  return data;
}
