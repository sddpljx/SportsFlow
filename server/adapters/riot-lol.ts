import type {
  LolBracketMatch,
  LolBracketRound,
  LolBracketStage,
  LolBracketTeam,
  LolGameNavItem,
  LolGoldDiffPoint,
  LolLeagueStandingsBlock,
  LolLiveRiftOverview,
  LolMatchCardData,
  LolMatchDetailResponse,
  LolMatchState,
  LolPlayerGameStats,
  LolPlayerItem,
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

const DRAGON_NAME_CN: Record<string, string> = {
  infernal: '炼狱火龙',
  mountain: '山脉土龙',
  ocean: '海洋水龙',
  cloud: '云端风龙',
  hextech: '海克斯亚龙',
  chemtech: '炼金亚龙',
  elder: '远古巨龙',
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
// Riot Data Dragon (Latest Patch + Simplified Chinese Champions & Items)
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
  items: Record<
    number,
    {
      nameCn: string;
      descCn?: string;
      totalGold?: number;
    }
  >;
}

async function getDDragonDict(): Promise<DDragonDict> {
  const { data } = await apiCache.getOrFetch(
    'lol:ddragon:zh_CN:v2',
    12 * 3600_000,
    async () => {
      const verRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      const versions: string[] = verRes.ok ? await verRes.json() : ['16.23.1'];
      const version = versions[0] || '16.23.1';

      const [champRes, itemRes] = await Promise.all([
        fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/zh_CN/champion.json`),
        fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/zh_CN/item.json`),
      ]);

      const champJson: any = champRes.ok ? await champRes.json() : { data: {} };
      const rawData = champJson?.data || {};

      const champions: DDragonDict['champions'] = {};
      for (const key of Object.keys(rawData)) {
        const c = rawData[key];
        const id = String(c.id || key);
        const nameCn = String(c.title || c.name || id);
        const avatarUrl = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${
          c.image?.full || `${id}.png`
        }`;
        champions[id] = { id, nameCn, avatarUrl };
        champions[id.toLowerCase()] = { id, nameCn, avatarUrl };
      }

      const itemJson: any = itemRes.ok ? await itemRes.json() : { data: {} };
      const rawItems = itemJson?.data || {};
      const items: DDragonDict['items'] = {};
      for (const idStr of Object.keys(rawItems)) {
        const idNum = Number(idStr);
        if (!Number.isFinite(idNum)) continue;
        const it = rawItems[idStr];
        const nameCn = String(it?.name || '').replace(/<[^>]+>/g, '').trim();
        if (!nameCn) continue;
        const plain = String(it?.plaintext || '').replace(/<[^>]+>/g, '').trim();
        const totalGold = Number(it?.gold?.total || 0);
        items[idNum] = {
          nameCn,
          descCn: plain || undefined,
          totalGold: totalGold > 0 ? totalGold : undefined,
        };
      }

      return { version, champions, items };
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

function cleanSummonerName(rawSummoner: string): string {
  const trimmed = String(rawSummoner || '').trim();
  return trimmed.includes(' ') ? trimmed.split(' ').slice(1).join(' ') : trimmed;
}

function roundTo10SecIso(ms: number): string {
  const rounded = Math.floor(ms / 10_000) * 10_000;
  return new Date(rounded).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// ============================================================
// Schedule Normalization & Real Live Rift HUD Enrichment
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
          return { ttlMs: 10_000, staleMs: 0, persist: false };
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

/**
 * Enrich a genuine live ('inProgress') match card with Riot LiveStats window frames
 * so the real live card displays live kills, gold tug-of-war, objectives, and live action!
 */
async function enrichRealLiveMatch(
  base: LolMatchCardData,
  dd: DDragonDict
): Promise<LolMatchCardData> {
  try {
    const { data: liveExtra } = await apiCache.getOrFetch(
      `lol:liverift:v1:${base.id}`,
      7_500,
      async () => {
        const evJson = await fetchLolGw('getEventDetails', { id: base.id });
        const ev = evJson?.data?.event;
        const rawGames: any[] = Array.isArray(ev?.match?.games) ? ev.match.games : [];
        const rawTeams: any[] = Array.isArray(ev?.match?.teams) ? ev.match.teams : [];

        const teamCodeById = new Map<string, string>();
        let winsA = base.teamA.gameWins;
        let winsB = base.teamB.gameWins;
        for (const t of rawTeams) {
          const tid = String(t?.id || '');
          const code = String(t?.code || '');
          if (tid && code) teamCodeById.set(tid, code);
          if (code === base.teamA.code && typeof t?.result?.gameWins === 'number') {
            winsA = Number(t.result.gameWins);
          }
          if (code === base.teamB.code && typeof t?.result?.gameWins === 'number') {
            winsB = Number(t.result.gameWins);
          }
        }

        const activeRawGame =
          rawGames.find((g) => g?.state === 'inProgress') ||
          [...rawGames].reverse().find((g) => g?.state === 'completed');

        if (!activeRawGame?.id) return null;

        const gameId = String(activeRawGame.id);
        const gameNumber = Number(activeRawGame.number || winsA + winsB + 1);

        const [initWin, liveWin] = await Promise.all([
          fetchLiveStats(`window/${gameId}`),
          fetchLiveStats(`window/${gameId}`, roundTo10SecIso(Date.now() - 30_000)),
        ]);

        const meta = liveWin?.gameMetadata || initWin?.gameMetadata;
        const frames: any[] = liveWin?.frames?.length
          ? liveWin.frames
          : initWin?.frames?.length
          ? initWin.frames
          : [];
        if (!meta || frames.length === 0) {
          return {
            winsA,
            winsB,
            statusText: `第${gameNumber}局 BP / 准备中`,
            liveRift: undefined as LolLiveRiftOverview | undefined,
          };
        }

        const startIso = initWin?.frames?.[0]?.rfc460Timestamp || frames[0].rfc460Timestamp;
        const startMs = Date.parse(startIso);
        const lastFrame = frames[frames.length - 1];
        const prevFrame = frames[0];
        const endMs = Date.parse(lastFrame.rfc460Timestamp);
        const durSec = Number.isFinite(startMs) && Number.isFinite(endMs)
          ? Math.max(0, Math.round((endMs - startMs) / 1000))
          : 0;
        const clockText = `${String(Math.floor(durSec / 60)).padStart(2, '0')}:${String(
          durSec % 60
        ).padStart(2, '0')}`;

        const gTeams: any[] = Array.isArray(activeRawGame.teams) ? activeRawGame.teams : [];
        const blueId = String(
          meta.blueTeamMetadata?.esportsTeamId ||
            gTeams.find((x) => x.side === 'blue')?.id ||
            ''
        );
        const redId = String(
          meta.redTeamMetadata?.esportsTeamId ||
            gTeams.find((x) => x.side === 'red')?.id ||
            ''
        );

        const blueCode = teamCodeById.get(blueId) || base.teamA.code;
        const redCode = teamCodeById.get(redId) || base.teamB.code;

        const bTeam = lastFrame.blueTeam || {};
        const rTeam = lastFrame.redTeam || {};
        const prevB = prevFrame?.blueTeam || bTeam;
        const prevR = prevFrame?.redTeam || rTeam;

        const blueGold = Number(bTeam.totalGold || 0);
        const redGold = Number(rTeam.totalGold || 0);
        const blueKills = Number(bTeam.totalKills || 0);
        const redKills = Number(rTeam.totalKills || 0);
        const blueDragonsArr: string[] = Array.isArray(bTeam.dragons) ? bTeam.dragons : [];
        const redDragonsArr: string[] = Array.isArray(rTeam.dragons) ? rTeam.dragons : [];

        // Derive live ticker action from recent window delta
        let lastAction = `第${gameNumber}局 · ${blueCode} 与 ${redCode} 峡谷实时对抗中`;
        let activeCode: string | undefined;

        const findKillerLabel = (metaParts: any[], currParts: any[], oldParts: any[]): string => {
          const oldMap = new Map<number, number>();
          for (const op of oldParts || []) {
            oldMap.set(Number(op.participantId), Number(op.kills || 0));
          }
          for (const cp of currParts || []) {
            const pid = Number(cp.participantId);
            const diffK = Number(cp.kills || 0) - (oldMap.get(pid) ?? 0);
            if (diffK > 0) {
              const mp = (metaParts || []).find((m: any) => Number(m.participantId) === pid);
              const pName = mp ? cleanSummonerName(mp.summonerName) : '';
              const champ = mp?.championId ? resolveChampion(dd, String(mp.championId)).nameCn : '';
              const label = pName ? `${pName}${champ ? `(${champ})` : ''}` : champ;
              return diffK >= 2 ? `${label} 完成多杀收割！` : `${label} 完成击杀！`;
            }
          }
          return '爆发团战完成击杀！';
        };

        if (Number(bTeam.barons || 0) > Number(prevB.barons || 0)) {
          activeCode = blueCode;
          lastAction = `${blueCode} 击败纳什男爵，开启大龙推进！`;
        } else if (Number(rTeam.barons || 0) > Number(prevR.barons || 0)) {
          activeCode = redCode;
          lastAction = `${redCode} 击败纳什男爵，开启大龙推进！`;
        } else if (blueDragonsArr.length > (Array.isArray(prevB.dragons) ? prevB.dragons.length : 0)) {
          activeCode = blueCode;
          const dType = blueDragonsArr[blueDragonsArr.length - 1];
          lastAction = `${blueCode} 控下${DRAGON_NAME_CN[dType] || '元素亚龙'}`;
        } else if (redDragonsArr.length > (Array.isArray(prevR.dragons) ? prevR.dragons.length : 0)) {
          activeCode = redCode;
          const dType = redDragonsArr[redDragonsArr.length - 1];
          lastAction = `${redCode} 控下${DRAGON_NAME_CN[dType] || '元素亚龙'}`;
        } else if (blueKills > Number(prevB.totalKills || 0)) {
          activeCode = blueCode;
          lastAction = `${blueCode} ${findKillerLabel(
            meta.blueTeamMetadata?.participantMetadata,
            bTeam.participants,
            prevB.participants
          )}`;
        } else if (redKills > Number(prevR.totalKills || 0)) {
          activeCode = redCode;
          lastAction = `${redCode} ${findKillerLabel(
            meta.redTeamMetadata?.participantMetadata,
            rTeam.participants,
            prevR.participants
          )}`;
        } else if (Number(bTeam.towers || 0) > Number(prevB.towers || 0)) {
          activeCode = blueCode;
          lastAction = `${blueCode} 摧毁敌方防御塔，扩大地图视野`;
        } else if (Number(rTeam.towers || 0) > Number(prevR.towers || 0)) {
          activeCode = redCode;
          lastAction = `${redCode} 摧毁敌方防御塔，扩大地图视野`;
        }

        const scoringSide: 'teamA' | 'teamB' | undefined =
          activeCode === base.teamA.code
            ? 'teamA'
            : activeCode === base.teamB.code
            ? 'teamB'
            : undefined;

        const liveRift: LolLiveRiftOverview = {
          gameNumber,
          clockText,
          blueTeamCode: blueCode,
          redTeamCode: redCode,
          blueKills,
          redKills,
          blueGold,
          redGold,
          goldDiff: blueGold - redGold,
          blueTowers: Number(bTeam.towers || 0),
          redTowers: Number(rTeam.towers || 0),
          blueDragons: blueDragonsArr.length,
          redDragons: redDragonsArr.length,
          blueBarons: Number(bTeam.barons || 0),
          redBarons: Number(rTeam.barons || 0),
          blueDragonTypes: blueDragonsArr,
          redDragonTypes: redDragonsArr,
          lastAction,
          scoringSide,
        };

        return {
          winsA,
          winsB,
          statusText: `第${gameNumber}局 ${clockText}`,
          liveRift,
        };
      },
      { staleMs: 15_000, persist: false }
    );

    if (!liveExtra) return base;
    return {
      ...base,
      statusText: liveExtra.statusText || base.statusText,
      teamA: { ...base.teamA, gameWins: liveExtra.winsA },
      teamB: { ...base.teamB, gameWins: liveExtra.winsB },
      liveRift: liveExtra.liveRift,
    };
  } catch {
    return base;
  }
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

    st.blueGold += Math.round(secGain * (28 + Math.random() * 8));
    st.redGold += Math.round(secGain * (28 + Math.random() * 8));

    if (st.clockSec > 41 * 60) {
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
    list = await fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:v2:lpl');
  } else if (region === 'lck') {
    list = await fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:v2:lck');
  } else if (region === 'intl') {
    list = await fetchLeagueEvents(
      `${LEAGUE_IDS.worlds},${LEAGUE_IDS.msi},${LEAGUE_IDS.firstStand},${LEAGUE_IDS.demacia},${LEAGUE_IDS.kespa}`,
      'lol:sched:v2:intl'
    );
  } else {
    const [lplList, lckList, intlList] = await Promise.all([
      fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:v2:lpl'),
      fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:v2:lck'),
      fetchLeagueEvents(
        `${LEAGUE_IDS.worlds},${LEAGUE_IDS.msi},${LEAGUE_IDS.firstStand},${LEAGUE_IDS.demacia}`,
        'lol:sched:v2:intl_core'
      ),
    ]);

    const pickRelevant = (arr: LolMatchCardData[], cap: number) => {
      const liveOrUpcoming = arr.filter((m) => m.state !== 'completed').slice(0, cap);
      const recentCompleted = arr.filter((m) => m.state === 'completed').slice(-cap);
      return [...liveOrUpcoming, ...recentCompleted];
    };

    const seen = new Set<string>();
    const combined = [
      ...pickRelevant(lplList, 16),
      ...pickRelevant(lckList, 16),
      ...pickRelevant(intlList, 18),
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

  let finalMatches = sorted.slice(0, 48);

  if (simulate && finalMatches.length > 0) {
    if (region === 'all') {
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
      finalMatches = [...featured, ...rest].slice(0, 48);
    } else {
      const simTargetCount = Math.min(4, finalMatches.length);
      finalMatches = finalMatches.map((m, idx) =>
        idx < simTargetCount ? stepLolSim(m) : m
      );
    }
  } else if (!simulate) {
    // Enrich real live ('inProgress') matches with live Rift telemetry (kills, gold, dragons, barons)!
    const realLiveIndices = finalMatches
      .map((m, idx) => (m.state === 'inProgress' ? idx : -1))
      .filter((idx) => idx >= 0)
      .slice(0, 6);

    if (realLiveIndices.length > 0) {
      const enriched = await Promise.all(
        realLiveIndices.map((idx) => enrichRealLiveMatch(finalMatches[idx], dd))
      );
      finalMatches = [...finalMatches];
      realLiveIndices.forEach((idx, i) => {
        finalMatches[idx] = enriched[i];
      });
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
    `lol:game:scoreboard:v2:${gameNav.gameId}`,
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

      // 2. Fetch end/latest window + details first so we know exact game duration!
      const targetIso =
        gameNav.state === 'completed'
          ? roundTo10SecIso(startMs + 3 * 3600 * 1000)
          : roundTo10SecIso(Date.now() - 30_000);

      const [endWin, endDet] = await Promise.all([
        fetchLiveStats(`window/${gameNav.gameId}`, targetIso),
        fetchLiveStats(`details/${gameNav.gameId}`, targetIso),
      ]);

      const activeWin = endWin?.frames?.length ? endWin : initWin;
      const lastFrame = activeWin.frames[activeWin.frames.length - 1];
      const endMs = new Date(lastFrame.rfc460Timestamp).getTime();
      const durSec = Math.max(0, Math.round((endMs - startMs) / 1000));
      const durMin = Math.floor(durSec / 60);
      const durRem = durSec % 60;
      const durationText = `${String(durMin).padStart(2, '0')}:${String(durRem).padStart(2, '0')}`;

      // 3. Dynamically sample up to 10 evenly spaced timestamps across the full duration (incl. 35m-50m late games!)
      const sampleMinutes: number[] = [];
      if (durMin >= 4) {
        const stepMin = Math.max(3, Math.ceil((durMin - 1) / 10));
        for (let m = stepMin; m <= durMin - 2; m += stepMin) {
          sampleMinutes.push(m);
        }
      }

      const midWins =
        sampleMinutes.length > 0
          ? await Promise.all(
              sampleMinutes.map((m) =>
                fetchLiveStats(`window/${gameNav.gameId}`, roundTo10SecIso(startMs + m * 60_000))
              )
            )
          : [];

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
          const cleanName = cleanSummonerName(rawSummoner);

          const rawItems: number[] = Array.isArray(dp.items) ? dp.items : [];
          const validItems: LolPlayerItem[] = rawItems
            .filter((id) => id > 0)
            .slice(0, 7)
            .map((id) => {
              const itemMeta = dd.items[id];
              return {
                id,
                iconUrl: `https://ddragon.leagueoflegends.com/cdn/${dd.version}/img/item/${id}.png`,
                nameCn: itemMeta?.nameCn,
                descCn: itemMeta?.descCn,
                totalGold: itemMeta?.totalGold,
              };
            });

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

      // Build dense Gold Lead curve + detect Baron & teamfight swing milestones!
      interface RawFrameSample {
        min: number;
        blueGold: number;
        redGold: number;
        blueBarons: number;
        redBarons: number;
        blueDragons: number;
        redDragons: number;
      }

      const rawSamples: RawFrameSample[] = [
        {
          min: 0,
          blueGold: 2500,
          redGold: 2500,
          blueBarons: 0,
          redBarons: 0,
          blueDragons: 0,
          redDragons: 0,
        },
      ];

      const pushFrameIfValid = (frame: any, fallbackMin?: number) => {
        if (!frame?.blueTeam || !frame?.redTeam) return;
        const fMs = Date.parse(frame.rfc460Timestamp || '');
        const fMin = Number.isFinite(fMs)
          ? Math.max(0, Math.round((fMs - startMs) / 60_000))
          : fallbackMin ?? 0;
        if (fMin <= 0 || fMin >= durMin) return;
        if (rawSamples.some((s) => Math.abs(s.min - fMin) < 2)) return;

        rawSamples.push({
          min: fMin,
          blueGold: Number(frame.blueTeam.totalGold || 0),
          redGold: Number(frame.redTeam.totalGold || 0),
          blueBarons: Number(frame.blueTeam.barons || 0),
          redBarons: Number(frame.redTeam.barons || 0),
          blueDragons: Array.isArray(frame.blueTeam.dragons) ? frame.blueTeam.dragons.length : 0,
          redDragons: Array.isArray(frame.redTeam.dragons) ? frame.redTeam.dragons.length : 0,
        });
      };

      sampleMinutes.forEach((m, idx) => {
        const mw = midWins[idx];
        const frames = mw?.frames;
        if (Array.isArray(frames) && frames.length > 0) {
          pushFrameIfValid(frames[0]);
          pushFrameIfValid(frames[frames.length - 1], m);
        }
      });

      if (Array.isArray(activeWin.frames) && activeWin.frames.length > 1) {
        pushFrameIfValid(activeWin.frames[0]);
      }

      const finalBlueGold = Number(lastFrame.blueTeam?.totalGold || 0);
      const finalRedGold = Number(lastFrame.redTeam?.totalGold || 0);
      rawSamples.push({
        min: Math.max(1, durMin),
        blueGold: finalBlueGold,
        redGold: finalRedGold,
        blueBarons: Number(lastFrame.blueTeam?.barons || 0),
        redBarons: Number(lastFrame.redTeam?.barons || 0),
        blueDragons: Array.isArray(lastFrame.blueTeam?.dragons)
          ? lastFrame.blueTeam.dragons.length
          : 0,
        redDragons: Array.isArray(lastFrame.redTeam?.dragons)
          ? lastFrame.redTeam.dragons.length
          : 0,
      });

      rawSamples.sort((a, b) => a.min - b.min);

      const goldSeries: LolGoldDiffPoint[] = rawSamples.map((s, idx) => {
        const diff = idx === 0 ? 0 : s.blueGold - s.redGold;
        let eventNote: string | undefined;
        let eventSide: 'blue' | 'red' | undefined;

        if (idx > 0) {
          const prev = rawSamples[idx - 1];
          const prevDiff = idx - 1 === 0 ? 0 : prev.blueGold - prev.redGold;
          const swing = diff - prevDiff;

          if (s.blueBarons > prev.blueBarons) {
            eventNote = `${blueSideInfo.code} 拿下大龙`;
            eventSide = 'blue';
          } else if (s.redBarons > prev.redBarons) {
            eventNote = `${redSideInfo.code} 拿下大龙`;
            eventSide = 'red';
          } else if (Math.abs(swing) >= 2400 && idx < rawSamples.length - 1) {
            eventSide = swing > 0 ? 'blue' : 'red';
            const teamCode = swing > 0 ? blueSideInfo.code : redSideInfo.code;
            eventNote = `${teamCode} 节奏爆发 +${(Math.abs(swing) / 1000).toFixed(1)}k`;
          }
        }

        return {
          minute: s.min,
          minuteLabel: `${String(s.min).padStart(2, '0')}'`,
          goldDiff: diff,
          blueGold: s.blueGold,
          redGold: s.redGold,
          eventNote,
          eventSide,
        };
      });

      const summary: LolSingleGameSummary = {
        gameId: gameNav.gameId,
        gameNumber: gameNav.number,
        state: gameNav.state,
        durationText,
        patchVersion: meta.patchVersion
          ? String(meta.patchVersion).split('.').slice(0, 2).join('.')
          : undefined,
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
        return { ttlMs: 7_500, staleMs: 0, persist: false };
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
    `lol:eventDetail:v2:${matchId}`,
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
          return { ttlMs: 8_000, staleMs: 0, persist: false };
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

  const allComplete =
    gamesNav.length > 0 &&
    gamesNav.every((g) => g.state === 'completed' || g.state === 'unneeded');
  const anyLive = gamesNav.some((g) => g.state === 'inProgress');
  let baseCard: LolMatchCardData = {
    id: matchId,
    startTimeIso: ev.startTime || new Date().toISOString(),
    beijingDate: ev.startTime ? SHANGHAI_DATE_FMT.format(new Date(ev.startTime)) : '',
    beijingTime: ev.startTime ? SHANGHAI_TIME_FMT.format(new Date(ev.startTime)) : '',
    state: anyLive ? 'inProgress' : allComplete ? 'completed' : 'unstarted',
    statusText: anyLive ? '进行中' : allComplete ? '已结束' : '未开始',
    leagueSlug: String(ev.league?.slug || 'lol'),
    leagueName: LEAGUE_LABEL_CN[ev.league?.slug] || String(ev.league?.name || 'LOL'),
    leagueLogo: toHttpsUrl(ev.league?.image),
    blockName: String(ev.tournament?.name || ''),
    bestOf: Number(ev.match.strategy?.count || gamesNav.length || 3),
    teamA: rawTeams[0]
      ? teamMetaMap.get(String(rawTeams[0].id))!
      : { id: 'a', code: 'TBD', name: 'TBD', logo: '', gameWins: 0 },
    teamB: rawTeams[1]
      ? teamMetaMap.get(String(rawTeams[1].id))!
      : { id: 'b', code: 'TBD', name: 'TBD', logo: '', gameWins: 0 },
  };

  if (simulate && lolSimStore.has(matchId)) {
    baseCard = stepLolSim(baseCard);
  }

  const targetGame =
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

  if (
    simulate &&
    activeGame &&
    baseCard.liveRift &&
    activeGame.gameNumber === baseCard.liveRift.gameNumber
  ) {
    const lr = baseCard.liveRift;
    const goldRatioB =
      activeGame.blueTeam.totalGold > 0 ? lr.blueGold / activeGame.blueTeam.totalGold : 1;
    const goldRatioR =
      activeGame.redTeam.totalGold > 0 ? lr.redGold / activeGame.redTeam.totalGold : 1;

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
    activeGameNumber: requestedGameNum || targetGame?.number || 1,
    activeGame,
    fetchedAt: new Date().toISOString(),
  };
}

// ============================================================
// LPL, LCK & Worlds Official Standings + Knockout Bracket Stages
// ============================================================
function mapBracketTeam(t: any): LolBracketTeam {
  const code = String(t?.code || 'TBD');
  const rawOutcome = t?.result?.outcome;
  return {
    id: String(t?.id || code),
    code,
    name: String(t?.name || code || '待定'),
    logo: toHttpsUrl(t?.image),
    gameWins: Number(t?.result?.gameWins ?? 0),
    outcome: rawOutcome === 'win' ? 'win' : rawOutcome === 'loss' ? 'loss' : null,
  };
}

function buildBracketRounds(rawMatches: any[], stageName: string): LolBracketRound[] {
  const valid: LolBracketMatch[] = [];
  for (const m of rawMatches) {
    if (!m?.id) continue;
    const teams: any[] = Array.isArray(m.teams) ? m.teams : [];
    const teamA = mapBracketTeam(teams[0]);
    const teamB = mapBracketTeam(teams[1]);
    const rawState = String(m.state || 'unstarted');
    const state: LolMatchState =
      rawState === 'inProgress'
        ? 'inProgress'
        : rawState === 'completed'
        ? 'completed'
        : 'unstarted';
    const maxWins = Math.max(teamA.gameWins, teamB.gameWins);
    const inferredBo = maxWins >= 3 ? 5 : maxWins === 2 ? 3 : 5;

    valid.push({
      id: String(m.id),
      state,
      bestOf: Number(m.strategy?.count || inferredBo),
      previousMatchIds: Array.isArray(m.previousMatchIds)
        ? m.previousMatchIds.map(String)
        : [],
      teamA,
      teamB,
    });
  }

  if (valid.length === 0) return [];

  // Infer round depth via previousMatchIds OR team progression order (handles Riot brackets where previousMatchIds is empty!)
  const byId = new Map<string, LolBracketMatch>();
  for (const m of valid) byId.set(m.id, m);

  const hasExplicitLinks = valid.some((m) => m.previousMatchIds.length > 0);
  const buckets = new Map<number, LolBracketMatch[]>();

  if (hasExplicitLinks) {
    const memoDepth = new Map<string, number>();
    const visiting = new Set<string>();
    const getDepth = (id: string): number => {
      if (memoDepth.has(id)) return memoDepth.get(id)!;
      if (visiting.has(id)) return 0;
      visiting.add(id);
      const node = byId.get(id);
      let d = 0;
      if (node) {
        for (const pid of node.previousMatchIds) {
          if (byId.has(pid)) {
            d = Math.max(d, 1 + getDepth(pid));
          }
        }
      }
      visiting.delete(id);
      memoDepth.set(id, d);
      return d;
    };

    for (const m of valid) {
      const d = getDepth(m.id);
      const arr = buckets.get(d) || [];
      arr.push(m);
      buckets.set(d, arr);
    }
  } else {
    // Track each real team's latest round appearance in Riot's chronological match array
    const lastRoundByTeam = new Map<string, number>();
    let maxAssigned = 0;
    valid.forEach((m, idx) => {
      const codeA = m.teamA.code.toUpperCase();
      const codeB = m.teamB.code.toUpperCase();
      const prevA = codeA !== 'TBD' ? lastRoundByTeam.get(codeA) : undefined;
      const prevB = codeB !== 'TBD' ? lastRoundByTeam.get(codeB) : undefined;

      let d = 0;
      if (prevA !== undefined || prevB !== undefined) {
        d = 1 + Math.max(prevA ?? -1, prevB ?? -1);
      } else if (codeA === 'TBD' && codeB === 'TBD' && idx > 0) {
        // Unstarted future bracket slot at tail of single-elim (e.g. 7-match 4->2->1)
        if (valid.length === 7) d = idx < 4 ? 0 : idx < 6 ? 1 : 2;
        else if (valid.length === 3) d = idx < 2 ? 0 : 1;
        else d = maxAssigned;
      }

      if (codeA !== 'TBD') lastRoundByTeam.set(codeA, d);
      if (codeB !== 'TBD') lastRoundByTeam.set(codeB, d);
      maxAssigned = Math.max(maxAssigned, d);

      const arr = buckets.get(d) || [];
      arr.push(m);
      buckets.set(d, arr);
    });
  }

  const sortedDepths = Array.from(buckets.keys()).sort((a, b) => a - b);

  // Clean human-readable round titles
  const totalRounds = sortedDepths.length;
  const isSwiss = /瑞士|swiss/i.test(stageName);
  const resolveRoundTitle = (idx: number, count: number): string => {
    if (totalRounds === 1) return stageName;
    if (isSwiss) return `瑞士轮 第 ${idx + 1} 轮`;
    if (idx === totalRounds - 1 && count === 1) return '总决赛';
    if (idx === totalRounds - 2 && count === 2 && totalRounds === 3) return '半决赛';
    if (idx === totalRounds - 2 && count === 1 && totalRounds >= 4) return '败者组决赛';
    if (idx === 0 && count === 4 && totalRounds === 3) return '四分之一决赛';
    return `第 ${idx + 1} 轮`;
  };

  return sortedDepths.map((d, idx) => {
    const matches = buckets.get(d)!;
    return {
      roundIndex: idx,
      title: resolveRoundTitle(idx, matches.length),
      matches,
    };
  });
}

function extractStandingsAndBrackets(stObj: any): {
  groups: LolStandingGroup[];
  bracketStages: LolBracketStage[];
} {
  const groups: LolStandingGroup[] = [];
  const bracketStages: LolBracketStage[] = [];

  for (const stage of stObj?.stages || []) {
    const stageName = String(stage?.name || '赛段');
    const stageSlug = String(stage?.slug || '');
    const stageBracketMatches: any[] = [];

    for (const sec of stage?.sections || []) {
      const rankings: any[] = Array.isArray(sec?.rankings) ? sec.rankings : [];
      const matches: any[] = Array.isArray(sec?.matches) ? sec.matches : [];

      if (rankings.length > 0) {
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
            stageName,
            groupName: String(sec.name || stageName || '积分榜'),
            rows,
          });
        }
      } else if (matches.length > 0) {
        stageBracketMatches.push(...matches);
      }
    }

    if (stageBracketMatches.length > 0 && stageBracketMatches.length <= 40) {
      const rounds = buildBracketRounds(stageBracketMatches, stageName);
      if (rounds.length > 0) {
        bracketStages.push({
          stageName,
          stageSlug,
          rounds,
        });
      }
    }
  }

  return { groups, bracketStages };
}

export async function getLolStandings(): Promise<LolStandingsResponse> {
  const { data } = await apiCache.getOrFetch(
    'lol:standings:v3:all',
    300_000,
    async () => {
      const trnJson = await fetchLolGw('getTournamentsForLeague', {
        leagueId: `${LEAGUE_IDS.lpl},${LEAGUE_IDS.lck},${LEAGUE_IDS.worlds}`,
      });
      const leagues: any[] = trnJson?.data?.leagues || [];

      const pickLatestTournament = (fallbackId: string, slugPrefix: string) => {
        for (const lg of leagues) {
          const list: any[] = Array.isArray(lg.tournaments) ? lg.tournaments : [];
          const matching = list
            .filter((t) => String(t.slug || '').startsWith(slugPrefix))
            .sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
          if (matching.length > 0) {
            return { id: String(matching[0].id), slug: String(matching[0].slug || '') };
          }
        }
        return { id: fallbackId, slug: slugPrefix };
      };

      const lplTrn = pickLatestTournament('115616254668930796', 'lpl');
      const lckTrn = pickLatestTournament('115548147890329817', 'lck');
      const worldsTrn = pickLatestTournament('115660540725177488', 'worlds');

      const stJson = await fetchLolGw('getStandings', {
        tournamentId: `${lplTrn.id},${lckTrn.id},${worldsTrn.id}`,
      });
      const standingsArr: any[] = stJson?.data?.standings || [];

      let lplBlock: LolLeagueStandingsBlock = {
        splitTitle: lplTrn.slug.replace(/_/g, ' ').toUpperCase(),
        groups: [],
        bracketStages: [],
      };
      let lckBlock: LolLeagueStandingsBlock = {
        splitTitle: lckTrn.slug.replace(/_/g, ' ').toUpperCase(),
        groups: [],
        bracketStages: [],
      };
      let worldsBlock: LolLeagueStandingsBlock = {
        splitTitle: worldsTrn.slug.replace(/_/g, ' ').toUpperCase(),
        groups: [],
        bracketStages: [],
      };

      for (const stObj of standingsArr) {
        const parsed = extractStandingsAndBrackets(stObj);
        const stageSlugs = new Set(
          (stObj?.stages || []).map((s: any) => String(s?.slug || ''))
        );
        const groupCodes = new Set(
          parsed.groups.flatMap((g) => g.rows.map((r) => r.team.code.toUpperCase()))
        );
        const bracketCodes = new Set(
          parsed.bracketStages.flatMap((b) =>
            b.rounds.flatMap((r) =>
              r.matches.flatMap((m) => [m.teamA.code.toUpperCase(), m.teamB.code.toUpperCase()])
            )
          )
        );

        if (stageSlugs.has('swiss') || stageSlugs.has('knockouts')) {
          // Put Knockout stage first so Quarterfinals -> Semis -> Grand Final shows immediately!
          const orderedBrackets = [...parsed.bracketStages].sort((a, b) =>
            a.stageSlug === 'knockouts' ? -1 : b.stageSlug === 'knockouts' ? 1 : 0
          );
          worldsBlock = {
            ...worldsBlock,
            groups: parsed.groups,
            bracketStages: orderedBrackets,
          };
        } else if (
          groupCodes.has('BLG') ||
          groupCodes.has('TES') ||
          bracketCodes.has('BLG') ||
          bracketCodes.has('TES')
        ) {
          const orderedGroups = [...parsed.groups].sort((a, b) =>
            a.groupName.includes('登峰') ? -1 : b.groupName.includes('登峰') ? 1 : 0
          );
          const orderedBrackets = [...parsed.bracketStages].sort((a, b) =>
            a.stageSlug === 'playoffs' ? -1 : b.stageSlug === 'playoffs' ? 1 : 0
          );
          lplBlock = {
            ...lplBlock,
            groups: orderedGroups,
            bracketStages: orderedBrackets,
          };
        } else if (
          groupCodes.has('GEN') ||
          groupCodes.has('T1') ||
          bracketCodes.has('GEN') ||
          bracketCodes.has('T1')
        ) {
          lckBlock = {
            ...lckBlock,
            groups: parsed.groups,
            bracketStages: parsed.bracketStages,
          };
        }
      }

      return {
        lpl: lplBlock,
        lck: lckBlock,
        worlds: worldsBlock,
        fetchedAt: new Date().toISOString(),
      };
    },
    3600_000
  );

  return data;
}
