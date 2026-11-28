import type { ExcitementTier, GameExcitement } from '../../src/types/nba';
import type {
  LolBracketMatch,
  LolBracketRound,
  LolBracketStage,
  LolBracketTeam,
  LolGameNavItem,
  LolGameVod,
  LolGoldDiffPoint,
  LolLeagueStandingsBlock,
  LolLiveRiftOverview,
  LolMatchCardData,
  LolMatchDetailResponse,
  LolMatchState,
  LolPlayerChampionPoolItem,
  LolPlayerCombatStats,
  LolPlayerGameStats,
  LolPlayerItem,
  LolPlayerRunes,
  LolPlayerTrendGameItem,
  LolPlayerTrendResponse,
  LolPregameH2HItem,
  LolPregamePlayerProfile,
  LolPregamePreviewData,
  LolPregameTeamProfile,
  LolRadarAxes,
  LolRegionFilter,
  LolRole,
  LolRunePerkItem,
  LolScheduleResponse,
  LolSignatureChampion,
  LolSingleGameSummary,
  LolStandingGroup,
  LolStandingsResponse,
  LolTeamHubResponse,
  LolTeamRosterMember,
  LolTeamScheduleItem,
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

const TIER1_LEAGUES = new Set(['LPL', 'LCK', 'LEC', 'LCS', 'LTA', 'LCP', 'PCS']);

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

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function toHttpsUrl(url?: string): string {
  if (!url) return '';
  return url.replace(/^http:\/\//i, 'https://');
}

function stripRiotHtml(raw?: string): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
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
// Riot Data Dragon v3 (Simplified Chinese Champions, Items & Runes)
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
  runeStyles: Record<
    number,
    {
      id: number;
      nameCn: string;
      iconUrl: string;
    }
  >;
  runes: Record<
    number,
    {
      id: number;
      nameCn: string;
      descCn?: string;
      iconUrl: string;
    }
  >;
}

async function getDDragonDict(): Promise<DDragonDict> {
  const { data } = await apiCache.getOrFetch(
    'lol:ddragon:zh_CN:v3',
    12 * 3600_000,
    async () => {
      const verRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      const versions: string[] = verRes.ok ? await verRes.json() : ['16.23.1'];
      const version = versions[0] || '16.23.1';

      const [champRes, itemRes, runeRes] = await Promise.all([
        fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/zh_CN/champion.json`),
        fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/zh_CN/item.json`),
        fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/zh_CN/runesReforged.json`),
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
        const nameCn = stripRiotHtml(it?.name);
        if (!nameCn) continue;
        const plain = stripRiotHtml(it?.plaintext);
        const totalGold = Number(it?.gold?.total || 0);
        items[idNum] = {
          nameCn,
          descCn: plain || undefined,
          totalGold: totalGold > 0 ? totalGold : undefined,
        };
      }

      const rawRunes: any[] = runeRes.ok ? await runeRes.json() : [];
      const runeStyles: DDragonDict['runeStyles'] = {};
      const runes: DDragonDict['runes'] = {};

      for (const tree of Array.isArray(rawRunes) ? rawRunes : []) {
        const styleId = Number(tree?.id);
        if (Number.isFinite(styleId) && tree?.name) {
          runeStyles[styleId] = {
            id: styleId,
            nameCn: stripRiotHtml(tree.name),
            iconUrl: tree.icon
              ? `https://ddragon.leagueoflegends.com/cdn/img/${tree.icon}`
              : '',
          };
        }
        for (const slot of Array.isArray(tree?.slots) ? tree.slots : []) {
          for (const rk of Array.isArray(slot?.runes) ? slot.runes : []) {
            const rid = Number(rk?.id);
            if (!Number.isFinite(rid) || !rk?.name) continue;
            runes[rid] = {
              id: rid,
              nameCn: stripRiotHtml(rk.name),
              descCn: stripRiotHtml(rk.shortDesc || rk.longDesc) || undefined,
              iconUrl: rk.icon
                ? `https://ddragon.leagueoflegends.com/cdn/img/${rk.icon}`
                : '',
            };
          }
        }
      }

      return { version, champions, items, runeStyles, runes };
    },
    48 * 3600_000
  );
  return data;
}

// ============================================================
// Global Riot Esports Team & Player Headshot Directory
// ============================================================
interface RiotRosterPlayerMeta {
  id: string;
  summonerName: string;
  fullName?: string;
  headshot?: string;
  role: LolRole;
}

interface RiotTeamDirEntry {
  id: string;
  slug: string;
  code: string;
  name: string;
  logo: string;
  leagueName: string;
  regionCn?: string;
  players: RiotRosterPlayerMeta[];
  qualityScore: number;
}

interface RiotTeamsDirectory {
  playerHeadshotById: Record<string, string>;
  playerFullNameById: Record<string, string>;
  playerHeadshotByName: Record<string, string>;
  teamsById: Record<string, RiotTeamDirEntry>;
  teamsByCode: Record<string, RiotTeamDirEntry>;
}

function isRealHeadshot(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    !lower.includes('default-headshot') &&
    !lower.includes('placeholder') &&
    !lower.endsWith('/default.png')
  );
}

async function getTeamsDirectory(): Promise<RiotTeamsDirectory> {
  try {
    const { data } = await apiCache.getOrFetch(
      'lol:teams:dir:v1',
      6 * 3600_000,
      async () => {
        const json = await fetchLolGw('getTeams', {});
        const rawTeams: any[] = Array.isArray(json?.data?.teams) ? json.data.teams : [];

        const playerHeadshotById: Record<string, string> = {};
        const playerFullNameById: Record<string, string> = {};
        const playerHeadshotByName: Record<string, string> = {};
        const playerNamePriority: Record<string, number> = {};
        const teamsById: Record<string, RiotTeamDirEntry> = {};
        const teamsByCode: Record<string, RiotTeamDirEntry> = {};

        for (const t of rawTeams) {
          const tid = String(t?.id || '');
          const code = String(t?.code || '').trim().toUpperCase();
          if (!tid || !code || code === 'TBD') continue;

          const leagueName = String(t?.homeLeague?.name || '');
          const regionCn = t?.homeLeague?.region ? String(t.homeLeague.region) : undefined;
          const isActive = t?.status === 'active';
          const isTier1 = TIER1_LEAGUES.has(leagueName.toUpperCase());
          const rawPlayers: any[] = Array.isArray(t?.players) ? t.players : [];

          let headshotCount = 0;
          const players: RiotRosterPlayerMeta[] = [];

          for (const rp of rawPlayers) {
            const pid = String(rp?.id || '');
            const sName = String(rp?.summonerName || '').trim();
            if (!sName) continue;
            const rawImg = toHttpsUrl(rp?.image);
            const headshot = isRealHeadshot(rawImg) ? rawImg : undefined;
            if (headshot) headshotCount += 1;

            const first = String(rp?.firstName || '').trim();
            const last = String(rp?.lastName || '').trim();
            const fullName = [first, last].filter(Boolean).join(' ') || undefined;
            const roleRaw = String(rp?.role || '').toLowerCase();
            const role: LolRole = ROLE_ORDER.includes(roleRaw as LolRole)
              ? (roleRaw as LolRole)
              : 'mid';

            if (pid && headshot) {
              playerHeadshotById[pid] = headshot;
            }
            if (pid && fullName) {
              playerFullNameById[pid] = fullName;
            }

            const nameKey = sName.toLowerCase();
            const prio = (isTier1 ? 10 : 0) + (isActive ? 5 : 0) + (headshot ? 2 : 0);
            if (headshot && prio >= (playerNamePriority[nameKey] ?? -1)) {
              playerHeadshotByName[nameKey] = headshot;
              playerNamePriority[nameKey] = prio;
            }

            players.push({
              id: pid || `${code}-${sName}`,
              summonerName: sName,
              fullName,
              headshot,
              role,
            });
          }

          const qualityScore =
            (isActive ? 100 : 0) +
            (isTier1 ? 60 : 0) +
            Math.min(25, players.length * 2) +
            Math.min(20, headshotCount * 3);

          const entry: RiotTeamDirEntry = {
            id: tid,
            slug: String(t?.slug || code.toLowerCase()),
            code,
            name: String(t?.name || code),
            logo: toHttpsUrl(t?.image),
            leagueName,
            regionCn,
            players,
            qualityScore,
          };

          teamsById[tid] = entry;
          const prev = teamsByCode[code];
          if (!prev || entry.qualityScore > prev.qualityScore) {
            teamsByCode[code] = entry;
          }
        }

        return {
          playerHeadshotById,
          playerFullNameById,
          playerHeadshotByName,
          teamsById,
          teamsByCode,
        };
      },
      48 * 3600_000
    );
    return data;
  } catch {
    return {
      playerHeadshotById: {},
      playerFullNameById: {},
      playerHeadshotByName: {},
      teamsById: {},
      teamsByCode: {},
    };
  }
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
// Role-Calibrated 6-Axis Hexagon Radar & Match Rating Engine
// ============================================================
interface RadarCalcInput {
  role: LolRole;
  kills: number;
  deaths: number;
  assists: number;
  gpm: number;
  cspm: number;
  damageShare: number; // 0..100
  damageConversion: number; // e.g. 125
  killParticipation: number; // 0..100
  visionPerMin: number;
  laneGoldDiff: number; // @15m gold diff if available, else scaled final lane diff
  laneCsDiff: number;
  laneLevelDiff: number;
  durMin: number;
  wonGame?: boolean;
}

export function computePlayerRadarAndRating(inp: RadarCalcInput): {
  radarAxes: LolRadarAxes;
  rating: number;
} {
  const {
    role,
    kills,
    deaths,
    assists,
    gpm,
    cspm,
    damageShare,
    damageConversion,
    killParticipation,
    visionPerMin,
    laneGoldDiff,
    laneCsDiff,
    laneLevelDiff,
    durMin,
    wonGame,
  } = inp;

  // 1. 输出转化 (Output & Damage Conversion)
  const dmgTargetByRole: Record<LolRole, number> = {
    bottom: 29,
    mid: 27,
    top: 23,
    jungle: 17,
    support: 9.5,
  };
  const dmgRatio = damageShare / dmgTargetByRole[role];
  const convScore =
    role === 'support'
      ? clamp(48 + damageShare * 3.1 + assists * 1.2, 20, 96)
      : clamp(24 + dmgRatio * 52 + (damageConversion - 100) * 0.28, 16, 100);
  const axOutput = Math.round(
    damageShare > 0
      ? convScore
      : clamp(35 + (kills * 3.5 + assists * 1.4) / Math.max(1, durMin / 25), 20, 92)
  );

  // 2. 团战参团 (Teamfight Participation)
  const kpTarget = role === 'support' || role === 'jungle' ? 72 : 64;
  const axTeamfight = Math.round(
    killParticipation > 0
      ? clamp(20 + (killParticipation / kpTarget) * 60, 16, 100)
      : clamp(35 + (kills + assists) * 4.2, 18, 95)
  );

  // 3. 生存KDA (Survival & KDA Control)
  const kdaRaw = (kills + assists) / Math.max(1, deaths);
  const deathlessBonus = deaths === 0 && kills + assists >= 3 ? 12 : 0;
  const highDeathPenalty = Math.max(0, deaths - 4) * 4.5;
  const axSurvival = Math.round(
    clamp(26 + Math.sqrt(kdaRaw) * 24 + deathlessBonus - highDeathPenalty, 15, 100)
  );

  // 4. 发育效率 (Farming / Economy Pace)
  let axFarming: number;
  if (role === 'support') {
    const gpmScore = (gpm / 265) * 68;
    const utilPace = ((assists + kills * 1.2) / Math.max(10, durMin)) * 55;
    axFarming = Math.round(clamp(18 + gpmScore * 0.65 + utilPace * 0.45, 22, 98));
  } else if (role === 'jungle') {
    const gpmRatio = gpm / 365;
    const cspmRatio = cspm / 6.3;
    axFarming = Math.round(clamp(16 + gpmRatio * 46 + cspmRatio * 24, 18, 100));
  } else {
    const gpmBench = role === 'top' ? 410 : 435;
    const cspmBench = role === 'top' ? 8.3 : 9.0;
    const gpmRatio = gpm / gpmBench;
    const cspmRatio = cspm / cspmBench;
    axFarming = Math.round(clamp(14 + gpmRatio * 46 + cspmRatio * 26, 18, 100));
  }

  // 5. 对线压制 (Laning Dominance @15m / Counterpart Delta)
  const goldSwingNorm = (laneGoldDiff / 1600) * 34;
  const csSwingNorm = role === 'support' ? 0 : (laneCsDiff / 25) * 8;
  const lvlSwingNorm = laneLevelDiff * 4;
  const axLaning = Math.round(clamp(58 + goldSwingNorm + csSwingNorm + lvlSwingNorm, 16, 99));

  // 6. 视野控制 (Vision Control)
  const visBenchByRole: Record<LolRole, number> = {
    support: 2.35,
    jungle: 1.15,
    mid: 0.78,
    top: 0.68,
    bottom: 0.72,
  };
  const axVision =
    visionPerMin > 0
      ? Math.round(clamp(22 + (visionPerMin / visBenchByRole[role]) * 60, 18, 100))
      : 52;

  const radarAxes: LolRadarAxes = [
    axOutput,
    axTeamfight,
    axSurvival,
    axFarming,
    axLaning,
    axVision,
  ];

  // Role-weighted match rating (4.2 .. 9.9)
  const composite =
    role === 'support'
      ? 0.1 * axOutput +
        0.26 * axTeamfight +
        0.22 * axSurvival +
        0.1 * axFarming +
        0.12 * axLaning +
        0.2 * axVision
      : role === 'jungle'
      ? 0.18 * axOutput +
        0.25 * axTeamfight +
        0.22 * axSurvival +
        0.13 * axFarming +
        0.11 * axLaning +
        0.11 * axVision
      : 0.25 * axOutput +
        0.18 * axTeamfight +
        0.22 * axSurvival +
        0.15 * axFarming +
        0.13 * axLaning +
        0.07 * axVision;

  const winAdj = wonGame === true ? 0.48 : wonGame === false ? -0.18 : 0.12;
  const rawRating = 4.15 + (composite / 100) * 5.35 + winAdj;
  const rating = Math.round(clamp(rawRating, 4.2, 9.9) * 10) / 10;

  return { radarAxes, rating };
}

function finalizeGameWinnerAndMvp(
  summary: LolSingleGameSummary,
  forcedWinnerSide?: 'blue' | 'red'
): LolSingleGameSummary {
  const b = summary.blueTeam;
  const r = summary.redTeam;

  let winnerSide: 'blue' | 'red' | undefined = forcedWinnerSide ?? summary.winnerSide;
  if (!winnerSide && summary.state === 'completed') {
    const bScore =
      b.inhibitors * 4.5 +
      b.towers * 1.5 +
      (b.totalGold - r.totalGold) / 2200 +
      (b.totalKills - r.totalKills) * 0.25;
    const rScore =
      r.inhibitors * 4.5 +
      r.towers * 1.5 +
      (r.totalGold - b.totalGold) / 2200 +
      (r.totalKills - b.totalKills) * 0.25;
    winnerSide = bScore >= rScore ? 'blue' : 'red';
  }

  const durMin = Math.max(1, summary.durationMinutes || 30);

  const recomputeSide = (
    players: LolPlayerGameStats[],
    oppPlayers: LolPlayerGameStats[],
    side: 'blue' | 'red'
  ): LolPlayerGameStats[] => {
    const won =
      summary.state === 'completed' && winnerSide ? winnerSide === side : undefined;

    return players.map((p, idx) => {
      const opp = oppPlayers[idx];
      const laneGoldDiff =
        typeof p.goldDiffAt15 === 'number'
          ? p.goldDiffAt15
          : opp
          ? Math.round((p.totalGold - opp.totalGold) * 0.45)
          : 0;
      const laneCsDiff =
        typeof p.csDiffAt15 === 'number'
          ? p.csDiffAt15
          : opp
          ? Math.round((p.creepScore - opp.creepScore) * 0.45)
          : 0;
      const laneLevelDiff =
        typeof p.levelDiffAt15 === 'number'
          ? p.levelDiffAt15
          : opp
          ? p.level - opp.level
          : 0;

      const { radarAxes, rating } = computePlayerRadarAndRating({
        role: p.role,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        gpm: p.gpm,
        cspm: p.cspm,
        damageShare: p.damageShare,
        damageConversion: p.damageConversion,
        killParticipation: p.killParticipation,
        visionPerMin: p.visionPerMin,
        laneGoldDiff,
        laneCsDiff,
        laneLevelDiff,
        durMin,
        wonGame: won,
      });

      return {
        ...p,
        rating,
        radarAxes,
        isMvp: false,
        isSvp: false,
      };
    });
  };

  const nextBluePlayers = recomputeSide(b.players, r.players, 'blue');
  const nextRedPlayers = recomputeSide(r.players, b.players, 'red');

  const pickBestIdx = (arr: LolPlayerGameStats[]): number => {
    if (arr.length === 0) return -1;
    let best = 0;
    let bestScore = -Infinity;
    arr.forEach((p, idx) => {
      const tieScore = p.rating * 100 + p.killParticipation * 0.25 + p.damageShare * 0.25;
      if (tieScore > bestScore) {
        bestScore = tieScore;
        best = idx;
      }
    });
    return best;
  };

  if (summary.state === 'completed' && winnerSide) {
    const winArr = winnerSide === 'blue' ? nextBluePlayers : nextRedPlayers;
    const loseArr = winnerSide === 'blue' ? nextRedPlayers : nextBluePlayers;
    const mvpIdx = pickBestIdx(winArr);
    const svpIdx = pickBestIdx(loseArr);
    if (mvpIdx >= 0) winArr[mvpIdx] = { ...winArr[mvpIdx], isMvp: true };
    if (svpIdx >= 0) loseArr[svpIdx] = { ...loseArr[svpIdx], isSvp: true };
  }

  return {
    ...summary,
    winnerSide,
    blueTeam: { ...b, players: nextBluePlayers },
    redTeam: { ...r, players: nextRedPlayers },
  };
}

function extractGameVod(
  rawVods: any[],
  meta: { leagueName: string; teamACode: string; teamBCode: string; gameNumber: number }
): LolGameVod {
  const kw = `${meta.leagueName} ${meta.teamACode} vs ${meta.teamBCode} 第${meta.gameNumber}局`;
  const bilibiliSearchUrl = `https://search.bilibili.com/all?keyword=${encodeURIComponent(kw)}`;

  const vods = Array.isArray(rawVods) ? rawVods.filter((v) => v?.parameter) : [];
  const localeRank = (loc?: string): number => {
    const l = String(loc || '').toLowerCase();
    if (l.startsWith('zh-cn')) return 0;
    if (l.startsWith('zh')) return 1;
    if (l.startsWith('en')) return 2;
    if (l.startsWith('ko')) return 3;
    return 4;
  };
  const provRank = (prov?: string): number => {
    const p = String(prov || '').toLowerCase();
    if (p === 'bilibili') return 0;
    if (p === 'youtube') return 1;
    if (p === 'twitch') return 2;
    return 3;
  };

  const sorted = [...vods].sort((a, b) => {
    if (provRank(a.provider) !== provRank(b.provider)) {
      return provRank(a.provider) - provRank(b.provider);
    }
    return localeRank(a.locale) - localeRank(b.locale);
  });

  for (const v of sorted) {
    const prov = String(v.provider || '').toLowerCase();
    const param = String(v.parameter || '').trim();
    const startSec =
      typeof v.startMillis === 'number' && v.startMillis > 0
        ? Math.floor(v.startMillis / 1000)
        : undefined;

    if (prov === 'youtube' && param) {
      return {
        provider: 'YouTube',
        locale: String(v.locale || 'en-US'),
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(param)}${
          startSec ? `&t=${startSec}s` : ''
        }`,
        startSec,
        bilibiliSearchUrl,
      };
    }
    if (prov === 'twitch' && param) {
      return {
        provider: 'Twitch',
        locale: String(v.locale || ''),
        url: `https://www.twitch.tv/videos/${encodeURIComponent(param)}${
          startSec ? `?t=${startSec}s` : ''
        }`,
        startSec,
        bilibiliSearchUrl,
      };
    }
    if (prov === 'bilibili' && param) {
      return {
        provider: 'Bilibili',
        locale: String(v.locale || 'zh-CN'),
        url: `https://www.bilibili.com/video/${encodeURIComponent(param)}`,
        startSec,
        bilibiliSearchUrl,
      };
    }
  }

  return {
    provider: 'Bilibili',
    locale: 'zh-CN',
    url: bilibiliSearchUrl,
    bilibiliSearchUrl,
  };
}

// ============================================================
// Schedule Normalization & Real Live Rift HUD Enrichment
// ============================================================
const MARQUEE_LOL_CODES = new Set([
  'BLG',
  'TES',
  'IG',
  'WBG',
  'JDG',
  'AL',
  'EDG',
  'RNG',
  'LNG',
  'T1',
  'GEN',
  'HLE',
  'DK',
  'KT',
  'G2',
  'FNC',
  'FLY',
  'TL',
]);

/**
 * Compute spoiler-safe excitement badge for completed / live LoL series.
 * Note: `labelCn` and `reasonNoSpoiler` intentionally avoid revealing exact series score or game count!
 */
function computeLolExcitement(
  card: {
    state: LolMatchState;
    leagueSlug: string;
    blockName: string;
    bestOf: number;
    teamA: LolTeamSide;
    teamB: LolTeamSide;
  },
  seriesGames?: LolSingleGameSummary[]
): GameExcitement | undefined {
  if (card.state === 'unstarted') return undefined;
  const totalWins = card.teamA.gameWins + card.teamB.gameWins;
  if (card.state === 'completed' && totalWins === 0) return undefined;

  const margin = Math.abs(card.teamA.gameWins - card.teamB.gameWins);
  const maxPossibleGames = Math.max(1, card.bestOf);
  const wentDistance = card.bestOf >= 3 && totalWins === maxPossibleGames && margin <= 1;
  const bothMarquee =
    MARQUEE_LOL_CODES.has(card.teamA.code.toUpperCase()) &&
    MARQUEE_LOL_CODES.has(card.teamB.code.toUpperCase());
  const oneMarquee =
    MARQUEE_LOL_CODES.has(card.teamA.code.toUpperCase()) ||
    MARQUEE_LOL_CODES.has(card.teamB.code.toUpperCase());
  const isHighStakes =
    card.leagueSlug === 'worlds' ||
    card.leagueSlug === 'msi' ||
    /playoff|knockout|final|淘汰|季后|决赛|胜者|败者/i.test(card.blockName);

  let raw = 56;
  if (wentDistance) raw += card.bestOf >= 5 ? 24 : 18;
  else if (card.bestOf >= 5 && totalWins >= 4) raw += 12;
  if (bothMarquee) raw += 11;
  else if (oneMarquee) raw += 4;
  if (isHighStakes) raw += 8;

  let maxComebackGold = 0;
  let maxGameMin = 0;
  let highKillIntensity = false;
  if (seriesGames && seriesGames.length > 0) {
    for (const g of seriesGames) {
      if (g.durationMinutes && g.durationMinutes > maxGameMin) {
        maxGameMin = g.durationMinutes;
      }
      const dur = Math.max(18, g.durationMinutes || 30);
      const kpm = (g.blueTeam.totalKills + g.redTeam.totalKills) / dur;
      if (kpm >= 0.95) highKillIntensity = true;

      if (g.winnerSide && g.goldSeries.length > 2) {
        for (const pt of g.goldSeries) {
          const deficit = g.winnerSide === 'blue' ? -pt.goldDiff : pt.goldDiff;
          if (deficit > maxComebackGold) maxComebackGold = deficit;
        }
      }
    }
    if (maxComebackGold >= 5000) raw += 14;
    else if (maxComebackGold >= 3200) raw += 8;
    if (maxGameMin >= 39) raw += 7;
    if (highKillIntensity) raw += 6;
  }

  const score = Math.min(99, Math.max(45, Math.round(raw)));

  let tier: ExcitementTier | null = null;
  let labelCn = '';
  let reasonNoSpoiler = '';

  if (maxComebackGold >= 5000 || score >= 89) {
    tier = 'classic';
    labelCn = '神仙打架';
    reasonNoSpoiler = '团战博弈拉满 · 强烈推荐回看';
  } else if (wentDistance || score >= 80) {
    tier = 'clutch';
    labelCn = '悬念拉满';
    reasonNoSpoiler = '局势跌宕起伏 · 节奏紧绷';
  } else if (highKillIntensity || (bothMarquee && score >= 73)) {
    tier = 'shootout';
    labelCn = '高能对攻';
    reasonNoSpoiler = '峡谷对抗激烈 · 看点十足';
  } else if (score >= 70) {
    tier = 'solid';
    labelCn = '焦点交锋';
    reasonNoSpoiler = '强队正面碰撞 · 值得一看';
  }

  if (!tier) return undefined;
  return {
    score: tier === 'classic' ? Math.max(89, score) : score,
    tier,
    labelCn,
    reasonNoSpoiler,
  };
}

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

  const baseCard: LolMatchCardData = {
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
  baseCard.excitement = computeLolExcitement(baseCard);
  return baseCard;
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
  T1: ['Doran', 'Oner', 'Faker', 'Peyz', 'Keria'],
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
    list = await fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:v3:lpl');
  } else if (region === 'lck') {
    list = await fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:v3:lck');
  } else if (region === 'intl') {
    list = await fetchLeagueEvents(
      `${LEAGUE_IDS.worlds},${LEAGUE_IDS.msi},${LEAGUE_IDS.firstStand},${LEAGUE_IDS.demacia},${LEAGUE_IDS.kespa}`,
      'lol:sched:v3:intl'
    );
  } else {
    const [lplList, lckList, intlList] = await Promise.all([
      fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:v3:lpl'),
      fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:v3:lck'),
      fetchLeagueEvents(
        `${LEAGUE_IDS.worlds},${LEAGUE_IDS.msi},${LEAGUE_IDS.firstStand},${LEAGUE_IDS.demacia}`,
        'lol:sched:v3:intl_core'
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
// Single Match & Per-Game 5v5 Deep Telemetry (v3)
// ============================================================
async function fetchSingleGameScoreboard(
  gameNav: LolGameNavItem,
  teamMetaMap: Map<string, LolTeamSide>,
  dd: DDragonDict,
  teamsDir: RiotTeamsDirectory,
  vodInfo?: LolGameVod
): Promise<LolSingleGameSummary | null> {
  if (gameNav.state === 'unstarted' || gameNav.state === 'unneeded') {
    return null;
  }

  const cacheTtl = gameNav.state === 'completed' ? 600_000 : 8_000;

  const { data } = await apiCache.getOrFetch(
    `lol:game:scoreboard:v3:${gameNav.gameId}`,
    cacheTtl,
    async () => {
      const initWin = await fetchLiveStats(`window/${gameNav.gameId}`);
      if (!initWin?.gameMetadata || !Array.isArray(initWin?.frames) || initWin.frames.length === 0) {
        return null;
      }

      const meta = initWin.gameMetadata;
      const startIso: string = initWin.frames[0].rfc460Timestamp;
      const startMs = new Date(startIso).getTime();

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
      const durationMinutes = Math.max(1, Math.round((durSec / 60) * 10) / 10);
      const durationText = `${String(durMin).padStart(2, '0')}:${String(durRem).padStart(2, '0')}`;

      // Sample evenly spaced timestamps across game + ALWAYS pin 15:00 for exact @15min laning stats!
      const sampleMinutes: number[] = [];
      if (durMin >= 4) {
        const stepMin = Math.max(3, Math.ceil((durMin - 1) / 10));
        for (let m = stepMin; m <= durMin - 2; m += stepMin) {
          sampleMinutes.push(m);
        }
      }
      const need15 = durMin >= 15 && !sampleMinutes.includes(15);
      if (need15) {
        sampleMinutes.push(15);
        sampleMinutes.sort((a, b) => a - b);
      }

      const midWins =
        sampleMinutes.length > 0
          ? await Promise.all(
              sampleMinutes.map((m) =>
                fetchLiveStats(`window/${gameNav.gameId}`, roundTo10SecIso(startMs + m * 60_000))
              )
            )
          : [];

      // Locate frame closest to 15:00 (within ±90s)
      let frameAt15: any = null;
      if (durMin >= 15) {
        const target15Ms = startMs + 15 * 60_000;
        let bestDelta = Infinity;
        const candidateWindows = [...midWins, activeWin];
        for (const w of candidateWindows) {
          for (const f of w?.frames || []) {
            const fMs = Date.parse(f?.rfc460Timestamp || '');
            if (!Number.isFinite(fMs)) continue;
            const d = Math.abs(fMs - target15Ms);
            if (d < bestDelta && d <= 95_000) {
              bestDelta = d;
              frameAt15 = f;
            }
          }
        }
      }

      const at15ByPid = new Map<number, { gold: number; cs: number; level: number }>();
      if (frameAt15) {
        for (const p15 of [
          ...(frameAt15.blueTeam?.participants || []),
          ...(frameAt15.redTeam?.participants || []),
        ]) {
          at15ByPid.set(Number(p15.participantId), {
            gold: Number(p15.totalGold || 0),
            cs: Number(p15.creepScore || 0),
            level: Number(p15.level || 1),
          });
        }
      }

      const detFrame = endDet?.frames?.[endDet.frames.length - 1];
      const detByPid = new Map<number, any>();
      for (const dp of detFrame?.participants || []) {
        detByPid.set(Number(dp.participantId), dp);
      }

      const finalBlueGold = Number(lastFrame.blueTeam?.totalGold || 0);
      const finalRedGold = Number(lastFrame.redTeam?.totalGold || 0);

      const parseRunes = (perkMeta: any): LolPlayerRunes | undefined => {
        if (!perkMeta || !Array.isArray(perkMeta.perks) || perkMeta.perks.length === 0) {
          return undefined;
        }
        const styleId = Number(perkMeta.styleId || 0);
        const subStyleId = Number(perkMeta.subStyleId || 0);
        const primaryStyle = dd.runeStyles[styleId];
        const subStyle = dd.runeStyles[subStyleId];

        const resolvedPerks: LolRunePerkItem[] = [];
        for (const rawId of perkMeta.perks) {
          const rk = dd.runes[Number(rawId)];
          if (rk) {
            resolvedPerks.push({
              id: rk.id,
              nameCn: rk.nameCn,
              descCn: rk.descCn,
              iconUrl: rk.iconUrl,
            });
          }
        }

        const keystone = resolvedPerks[0];
        if (!keystone) return undefined;

        return {
          keystoneId: keystone.id,
          keystoneNameCn: keystone.nameCn,
          keystoneDescCn: keystone.descCn,
          keystoneIcon: keystone.iconUrl,
          primaryStyleNameCn: primaryStyle?.nameCn || '主系',
          primaryStyleIcon: primaryStyle?.iconUrl || '',
          subStyleNameCn: subStyle?.nameCn,
          subStyleIcon: subStyle?.iconUrl,
          perks: resolvedPerks,
        };
      };

      const buildPlayers = (
        metaParticipants: any[],
        frameParticipants: any[],
        teamTotalGold: number
      ): LolPlayerGameStats[] => {
        const frameByPid = new Map<number, any>();
        for (const fp of frameParticipants || []) {
          frameByPid.set(Number(fp.participantId), fp);
        }

        const list: LolPlayerGameStats[] = (metaParticipants || []).map((mp) => {
          const pid = Number(mp.participantId);
          const esportsPlayerId = mp?.esportsPlayerId ? String(mp.esportsPlayerId) : undefined;
          const fp = frameByPid.get(pid) || {};
          const dp = detByPid.get(pid) || {};
          const champ = resolveChampion(dd, String(mp.championId || ''));
          const role = (ROLE_ORDER.includes(mp.role) ? mp.role : 'mid') as LolRole;
          const rawSummoner = String(mp.summonerName || '');
          const cleanName = cleanSummonerName(rawSummoner) || rawSummoner;

          const playerHeadshot =
            (esportsPlayerId ? teamsDir.playerHeadshotById[esportsPlayerId] : undefined) ||
            teamsDir.playerHeadshotByName[cleanName.toLowerCase()];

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

          const kills = Number(fp.kills ?? dp.kills ?? 0);
          const deaths = Number(fp.deaths ?? dp.deaths ?? 0);
          const assists = Number(fp.assists ?? dp.assists ?? 0);
          const creepScore = Number(fp.creepScore ?? dp.creepScore ?? 0);
          const totalGold = Number(fp.totalGold ?? dp.totalGoldEarned ?? 0);
          const gpm = Math.round(totalGold / durationMinutes);
          const cspm = Math.round((creepScore / durationMinutes) * 10) / 10;
          const goldShare =
            teamTotalGold > 0 ? Math.round((totalGold / teamTotalGold) * 1000) / 10 : 20;
          const damageShare = Math.round(Number(dp.championDamageShare ?? 0) * 1000) / 10;
          const damageConversion =
            goldShare > 0 && damageShare > 0
              ? Math.round((damageShare / goldShare) * 100)
              : 100;
          const killParticipation = Math.round(Number(dp.killParticipation ?? 0) * 1000) / 10;

          const wardsPlaced = Number(dp.wardsPlaced ?? 0);
          const wardsDestroyed = Number(dp.wardsDestroyed ?? 0);
          const visionPerMin =
            Math.round(((wardsPlaced + wardsDestroyed * 1.65) / durationMinutes) * 100) / 100;

          const snap15 = at15ByPid.get(pid);
          const abilities: ('Q' | 'W' | 'E' | 'R')[] = Array.isArray(dp.abilities)
            ? dp.abilities
                .map((x: any) => String(x).toUpperCase())
                .filter((x: string): x is 'Q' | 'W' | 'E' | 'R' =>
                  x === 'Q' || x === 'W' || x === 'E' || x === 'R'
                )
                .slice(0, 18)
            : [];

          const combatStats: LolPlayerCombatStats | undefined =
            dp.attackDamage !== undefined || dp.abilityPower !== undefined
              ? {
                  attackDamage: Number(dp.attackDamage || 0),
                  abilityPower: Number(dp.abilityPower || 0),
                  armor: Number(dp.armor || 0),
                  magicResistance: Number(dp.magicResistance || 0),
                  attackSpeed: Number(dp.attackSpeed || 0),
                  criticalChance: Math.round(Number(dp.criticalChance || 0) * 100),
                  lifeSteal: Number(dp.lifeSteal || 0),
                  tenacity: Math.round(Number(dp.tenacity || 0) * 100),
                }
              : undefined;

          return {
            participantId: pid,
            esportsPlayerId,
            summonerName: rawSummoner,
            displayName: cleanName,
            playerHeadshot,
            role,
            roleCn: ROLE_CN[role] || '选手',
            championId: champ.id,
            championNameCn: champ.nameCn,
            championAvatar: champ.avatarUrl,
            level: Number(fp.level || dp.level || 1),
            kills,
            deaths,
            assists,
            creepScore,
            totalGold,
            gpm,
            cspm,
            goldShare,
            damageShare,
            damageConversion,
            killParticipation,
            wardsPlaced,
            wardsDestroyed,
            visionPerMin,
            goldAt15: snap15?.gold,
            csAt15: snap15?.cs,
            rating: 6.5,
            radarAxes: [60, 60, 60, 60, 60, 60],
            items: validItems,
            runes: parseRunes(dp.perkMetadata),
            abilities: abilities.length > 0 ? abilities : undefined,
            combatStats,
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

      const bluePlayers = buildPlayers(
        meta.blueTeamMetadata?.participantMetadata,
        lastFrame.blueTeam?.participants,
        finalBlueGold
      );
      const redPlayers = buildPlayers(
        meta.redTeamMetadata?.participantMetadata,
        lastFrame.redTeam?.participants,
        finalRedGold
      );

      // Pair @15min lane differentials across Blue & Red counterparts
      bluePlayers.forEach((bp, idx) => {
        const rp = redPlayers[idx];
        if (!rp) return;
        const b15 = at15ByPid.get(bp.participantId);
        const r15 = at15ByPid.get(rp.participantId);
        if (b15 && r15) {
          bp.goldDiffAt15 = b15.gold - r15.gold;
          rp.goldDiffAt15 = r15.gold - b15.gold;
          bp.csDiffAt15 = b15.cs - r15.cs;
          rp.csDiffAt15 = r15.cs - b15.cs;
          bp.levelDiffAt15 = b15.level - r15.level;
          rp.levelDiffAt15 = r15.level - b15.level;
        }
      });

      // Build dense Gold Lead curve + detect Baron & teamfight swing milestones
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

      const baseSummary: LolSingleGameSummary = {
        gameId: gameNav.gameId,
        gameNumber: gameNav.number,
        state: gameNav.state,
        durationText,
        durationMinutes,
        patchVersion: meta.patchVersion
          ? String(meta.patchVersion).split('.').slice(0, 2).join('.')
          : undefined,
        vod: vodInfo,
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
          players: bluePlayers,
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
          players: redPlayers,
        },
        goldSeries,
      };

      return finalizeGameWinnerAndMvp(baseSummary);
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

  if (data && vodInfo && !data.vod) {
    return { ...data, vod: vodInfo };
  }
  return data;
}

/**
 * Reconcile per-game winnerSide across a completed/ongoing series so that per-game
 * outcomes match official series `teamA.gameWins` and `teamB.gameWins` 100%.
 */
function reconcileSeriesGameWinners(
  games: LolSingleGameSummary[],
  teamA: LolTeamSide,
  teamB: LolTeamSide
): LolSingleGameSummary[] {
  const completed = games.filter((g) => g.state === 'completed');
  const expectedTotal = teamA.gameWins + teamB.gameWins;
  if (completed.length === 0 || completed.length !== expectedTotal) {
    return games;
  }

  // Score how strongly Team A won each completed game
  const scored = completed.map((g) => {
    const aIsBlue =
      g.blueTeam.id === teamA.id ||
      g.blueTeam.code.toUpperCase() === teamA.code.toUpperCase();
    const b = g.blueTeam;
    const r = g.redTeam;
    const blueAdv =
      (b.inhibitors - r.inhibitors) * 4.5 +
      (b.towers - r.towers) * 1.5 +
      (b.totalGold - r.totalGold) / 2200 +
      (b.totalKills - r.totalKills) * 0.25;
    return {
      gameId: g.gameId,
      aIsBlue,
      aAdvantage: aIsBlue ? blueAdv : -blueAdv,
    };
  });

  scored.sort((x, y) => y.aAdvantage - x.aAdvantage);
  const aWonIds = new Set(scored.slice(0, teamA.gameWins).map((s) => s.gameId));

  return games.map((g) => {
    if (g.state !== 'completed') return g;
    const aIsBlue =
      g.blueTeam.id === teamA.id ||
      g.blueTeam.code.toUpperCase() === teamA.code.toUpperCase();
    const aWon = aWonIds.has(g.gameId);
    const exactWinner: 'blue' | 'red' = aWon
      ? aIsBlue
        ? 'blue'
        : 'red'
      : aIsBlue
      ? 'red'
      : 'blue';
    if (g.winnerSide === exactWinner) return g;
    return finalizeGameWinnerAndMvp(g, exactWinner);
  });
}

export async function getLolMatchDetail(
  matchId: string,
  requestedGameNum?: number,
  simulate = false
): Promise<LolMatchDetailResponse> {
  const [dd, teamsDir] = await Promise.all([getDDragonDict(), getTeamsDirectory()]);

  const { data: evData } = await apiCache.getOrFetch(
    `lol:eventDetail:v3:${matchId}`,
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

  const leagueSlug = String(ev.league?.slug || 'lol');
  const leagueName = LEAGUE_LABEL_CN[leagueSlug] || String(ev.league?.name || 'LOL');
  const teamASide: LolTeamSide = rawTeams[0]
    ? teamMetaMap.get(String(rawTeams[0].id))!
    : { id: 'a', code: 'TBD', name: 'TBD', logo: '', gameWins: 0 };
  const teamBSide: LolTeamSide = rawTeams[1]
    ? teamMetaMap.get(String(rawTeams[1].id))!
    : { id: 'b', code: 'TBD', name: 'TBD', logo: '', gameWins: 0 };

  const rawGames: any[] = Array.isArray(ev.match.games) ? ev.match.games : [];
  const vodByGameId = new Map<string, LolGameVod>();
  const gamesNav: LolGameNavItem[] = rawGames.map((g) => {
    const gTeams: any[] = Array.isArray(g.teams) ? g.teams : [];
    const blue = gTeams.find((x) => x.side === 'blue') || gTeams[0];
    const red = gTeams.find((x) => x.side === 'red') || gTeams[1];
    const gameId = String(g.id);
    const number = Number(g.number);
    vodByGameId.set(
      gameId,
      extractGameVod(g.vods, {
        leagueName,
        teamACode: teamASide.code,
        teamBCode: teamBSide.code,
        gameNumber: number,
      })
    );
    return {
      gameId,
      number,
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
    leagueSlug,
    leagueName,
    leagueLogo: toHttpsUrl(ev.league?.image),
    blockName: String(ev.tournament?.name || ''),
    bestOf: Number(ev.match.strategy?.count || gamesNav.length || 3),
    teamA: teamASide,
    teamB: teamBSide,
  };

  if (simulate && lolSimStore.has(matchId)) {
    baseCard = stepLolSim(baseCard);
  }

  // Fetch all playable games in parallel (completed ones hit immutable L1/L2 cache in <1ms!)
  const fetchedGamesRaw = await Promise.all(
    playableGames.map((gNav) =>
      fetchSingleGameScoreboard(gNav, teamMetaMap, dd, teamsDir, vodByGameId.get(gNav.gameId))
    )
  );
  let seriesGames = reconcileSeriesGameWinners(
    fetchedGamesRaw.filter((g): g is LolSingleGameSummary => Boolean(g)),
    teamASide,
    teamBSide
  );

  const targetGameNav =
    (requestedGameNum ? gamesNav.find((g) => g.number === requestedGameNum) : undefined) ||
    (simulate && baseCard.liveRift
      ? playableGames.find((g) => g.number === baseCard.liveRift!.gameNumber)
      : undefined) ||
    playableGames.find((g) => g.state === 'inProgress') ||
    playableGames[playableGames.length - 1] ||
    gamesNav[0];

  let activeGame =
    (targetGameNav
      ? seriesGames.find((g) => g.gameNumber === targetGameNav.number)
      : undefined) ?? null;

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

    const simGame: LolSingleGameSummary = finalizeGameWinnerAndMvp({
      ...activeGame,
      state: 'inProgress',
      winnerSide: undefined,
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
    });
    activeGame = simGame;
    seriesGames = seriesGames.map((g) => (g.gameNumber === simGame.gameNumber ? simGame : g));
  }

  baseCard.excitement = computeLolExcitement(baseCard, seriesGames);

  const pregame =
    teamASide.code !== 'TBD' && teamBSide.code !== 'TBD'
      ? await buildLolPregamePreview(baseCard, teamsDir).catch(() => undefined)
      : undefined;

  return {
    match: baseCard,
    gamesNav,
    activeGameNumber: requestedGameNum || targetGameNav?.number || 1,
    activeGame,
    seriesGames,
    pregame,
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

// ============================================================
// Helper: All Cached Regional Events Pool
// ============================================================
async function getAllLolEventsPool(): Promise<LolMatchCardData[]> {
  const [lplList, lckList, intlList] = await Promise.all([
    fetchLeagueEvents(LEAGUE_IDS.lpl, 'lol:sched:v3:lpl'),
    fetchLeagueEvents(LEAGUE_IDS.lck, 'lol:sched:v3:lck'),
    fetchLeagueEvents(
      `${LEAGUE_IDS.worlds},${LEAGUE_IDS.msi},${LEAGUE_IDS.firstStand},${LEAGUE_IDS.demacia},${LEAGUE_IDS.kespa}`,
      'lol:sched:v3:intl'
    ),
  ]);

  const byId = new Map<string, LolMatchCardData>();
  for (const m of [...lplList, ...lckList, ...intlList]) {
    if (!byId.has(m.id)) byId.set(m.id, m);
  }
  return Array.from(byId.values());
}

// ============================================================
// LOL Team Hub (Roster + Signature Champions + Schedule & Form)
// ============================================================
export async function getLolTeamHub(teamKey: string): Promise<LolTeamHubResponse> {
  const cleanKey = String(teamKey || '').trim().toUpperCase();
  if (!cleanKey) {
    throw new Error('Missing LoL team key');
  }

  const { data } = await apiCache.getOrFetch(
    `lol:team:hub:v1:${cleanKey}`,
    300_000,
    async () => {
      const [teamsDir, allMatches, standings] = await Promise.all([
        getTeamsDirectory(),
        getAllLolEventsPool(),
        getLolStandings().catch(() => null),
      ]);

      const dirEntry =
        teamsDir.teamsByCode[cleanKey] ||
        teamsDir.teamsById[teamKey] ||
        Object.values(teamsDir.teamsByCode).find(
          (t) => t.slug.toUpperCase() === cleanKey
        );

      const targetCode = dirEntry?.code || cleanKey;
      const targetId = dirEntry?.id || '';

      const teamMatches = allMatches.filter((m) => {
        const aMatch =
          m.teamA.code.toUpperCase() === targetCode ||
          (targetId && m.teamA.id === targetId);
        const bMatch =
          m.teamB.code.toUpperCase() === targetCode ||
          (targetId && m.teamB.id === targetId);
        return aMatch || bMatch;
      });

      const sampleSide = teamMatches
        .map((m) =>
          m.teamA.code.toUpperCase() === targetCode || m.teamA.id === targetId
            ? m.teamA
            : m.teamB
        )
        .find(Boolean);

      // Extract standing summary from LPL / LCK / Worlds standings
      let standingSummary: string | undefined;
      let recordSummary: string | undefined;
      if (standings) {
        const blocks: Array<{ label: string; block: LolLeagueStandingsBlock }> = [
          { label: 'LPL', block: standings.lpl },
          { label: 'LCK', block: standings.lck },
          { label: '全球总决赛', block: standings.worlds },
        ];
        for (const { label, block } of blocks) {
          for (const grp of block.groups) {
            const hit = grp.rows.find(
              (r) => r.team.code.toUpperCase() === targetCode
            );
            if (hit) {
              standingSummary = `${label} ${grp.groupName} #${hit.ordinal}`;
              recordSummary = `${hit.wins}胜 ${hit.losses}负 (${hit.winPct})`;
              break;
            }
          }
          if (standingSummary) break;
        }
      }

      const toSchedItem = (m: LolMatchCardData): LolTeamScheduleItem => {
        const isA =
          m.teamA.code.toUpperCase() === targetCode ||
          (Boolean(targetId) && m.teamA.id === targetId);
        const mySide = isA ? m.teamA : m.teamB;
        const oppSide = isA ? m.teamB : m.teamA;
        const result: 'W' | 'L' | undefined =
          m.state === 'completed'
            ? mySide.gameWins > oppSide.gameWins
              ? 'W'
              : 'L'
            : undefined;
        return {
          id: m.id,
          beijingDate: m.beijingDate,
          beijingTime: m.beijingTime,
          state: m.state,
          leagueName: m.leagueName,
          blockName: m.blockName,
          bestOf: m.bestOf,
          opponentCode: oppSide.code,
          opponentName: oppSide.name,
          opponentLogo: oppSide.logo,
          teamWins: mySide.gameWins,
          oppWins: oppSide.gameWins,
          result,
        };
      };

      const recentMatches = teamMatches
        .filter((m) => m.state === 'completed')
        .sort((a, b) => b.startTimeIso.localeCompare(a.startTimeIso))
        .slice(0, 12)
        .map(toSchedItem);

      const upcomingMatches = teamMatches
        .filter((m) => m.state !== 'completed')
        .sort((a, b) => a.startTimeIso.localeCompare(b.startTimeIso))
        .slice(0, 8)
        .map(toSchedItem);

      // Inspect latest 3 completed matches to identify real active starters + signature champions!
      interface AggPlayer {
        id: string;
        summonerName: string;
        headshot?: string;
        role: LolRole;
        games: number;
        kills: number;
        deaths: number;
        assists: number;
        ratingSum: number;
        champs: Map<string, LolSignatureChampion>;
      }

      const aggByName = new Map<string, AggPlayer>();
      const sampleRecentIds = recentMatches.slice(0, 3).map((m) => m.id);
      const details = await Promise.all(
        sampleRecentIds.map((id) => getLolMatchDetail(id).catch(() => null))
      );

      for (const det of details) {
        for (const g of det?.seriesGames || []) {
          if (g.state !== 'completed') continue;
          const isBlue =
            g.blueTeam.code.toUpperCase() === targetCode ||
            (Boolean(targetId) && g.blueTeam.id === targetId);
          const isRed =
            g.redTeam.code.toUpperCase() === targetCode ||
            (Boolean(targetId) && g.redTeam.id === targetId);
          if (!isBlue && !isRed) continue;

          const mySideSide: 'blue' | 'red' = isBlue ? 'blue' : 'red';
          const won = g.winnerSide === mySideSide;
          const myPlayers = isBlue ? g.blueTeam.players : g.redTeam.players;

          for (const p of myPlayers) {
            const key = p.displayName.toLowerCase();
            let rec = aggByName.get(key);
            if (!rec) {
              rec = {
                id: p.esportsPlayerId || `${targetCode}-${p.displayName}`,
                summonerName: p.displayName,
                headshot: p.playerHeadshot,
                role: p.role,
                games: 0,
                kills: 0,
                deaths: 0,
                assists: 0,
                ratingSum: 0,
                champs: new Map(),
              };
              aggByName.set(key, rec);
            }
            rec.games += 1;
            rec.kills += p.kills;
            rec.deaths += p.deaths;
            rec.assists += p.assists;
            rec.ratingSum += p.rating;
            if (!rec.headshot && p.playerHeadshot) rec.headshot = p.playerHeadshot;

            const ch = rec.champs.get(p.championId) || {
              championId: p.championId,
              championNameCn: p.championNameCn,
              championAvatar: p.championAvatar,
              games: 0,
              wins: 0,
            };
            ch.games += 1;
            if (won) ch.wins += 1;
            rec.champs.set(p.championId, ch);
          }
        }
      }

      const dirByName = new Map<string, RiotRosterPlayerMeta>();
      for (const dp of dirEntry?.players || []) {
        dirByName.set(dp.summonerName.trim().toLowerCase(), dp);
      }

      const starters: LolTeamRosterMember[] = [];
      const usedNames = new Set<string>();

      // Pick primary starter per role from recent matches first, then directory / TEAM_STARS fallback
      const starHints = new Set(
        (TEAM_STARS[targetCode] || []).map((s) => s.toLowerCase())
      );

      for (const role of ROLE_ORDER) {
        const playedInRole = Array.from(aggByName.values())
          .filter((a) => a.role === role && !usedNames.has(a.summonerName.toLowerCase()))
          .sort((a, b) => b.games - a.games);

        if (playedInRole.length > 0) {
          const top = playedInRole[0];
          const nKey = top.summonerName.toLowerCase();
          usedNames.add(nKey);
          const dp = dirByName.get(nKey);
          const kdaVal = ((top.kills + top.assists) / Math.max(1, top.deaths)).toFixed(2);
          starters.push({
            id: dp?.id || top.id,
            summonerName: dp?.summonerName || top.summonerName,
            fullName: dp?.fullName,
            headshot: dp?.headshot || top.headshot,
            role,
            roleCn: ROLE_CN[role],
            isStarter: true,
            recentGames: top.games,
            recentKda: `${kdaVal} KDA`,
            recentAvgRating: Math.round((top.ratingSum / top.games) * 10) / 10,
            signatureChampions: Array.from(top.champs.values())
              .sort((a, b) => b.games - a.games || b.wins - a.wins)
              .slice(0, 3),
          });
          continue;
        }

        const dirRoleCandidates = (dirEntry?.players || [])
          .filter((p) => p.role === role && !usedNames.has(p.summonerName.trim().toLowerCase()))
          .sort((a, b) => {
            const aStar = starHints.has(a.summonerName.trim().toLowerCase()) ? 1 : 0;
            const bStar = starHints.has(b.summonerName.trim().toLowerCase()) ? 1 : 0;
            if (aStar !== bStar) return bStar - aStar;
            return (b.headshot ? 1 : 0) - (a.headshot ? 1 : 0);
          });

        if (dirRoleCandidates.length > 0) {
          const pick = dirRoleCandidates[0];
          usedNames.add(pick.summonerName.trim().toLowerCase());
          starters.push({
            id: pick.id,
            summonerName: pick.summonerName.trim(),
            fullName: pick.fullName,
            headshot: pick.headshot,
            role,
            roleCn: ROLE_CN[role],
            isStarter: true,
          });
        }
      }

      const subs: LolTeamRosterMember[] = [];
      for (const a of aggByName.values()) {
        const nKey = a.summonerName.toLowerCase();
        if (usedNames.has(nKey)) continue;
        usedNames.add(nKey);
        const dp = dirByName.get(nKey);
        subs.push({
          id: dp?.id || a.id,
          summonerName: dp?.summonerName || a.summonerName,
          fullName: dp?.fullName,
          headshot: dp?.headshot || a.headshot,
          role: a.role,
          roleCn: ROLE_CN[a.role],
          isStarter: false,
          recentGames: a.games,
          recentKda: `${((a.kills + a.assists) / Math.max(1, a.deaths)).toFixed(2)} KDA`,
          recentAvgRating: Math.round((a.ratingSum / a.games) * 10) / 10,
          signatureChampions: Array.from(a.champs.values())
            .sort((x, y) => y.games - x.games)
            .slice(0, 3),
        });
      }

      for (const dp of dirEntry?.players || []) {
        const nKey = dp.summonerName.trim().toLowerCase();
        if (usedNames.has(nKey)) continue;
        usedNames.add(nKey);
        subs.push({
          id: dp.id,
          summonerName: dp.summonerName.trim(),
          fullName: dp.fullName,
          headshot: dp.headshot,
          role: dp.role,
          roleCn: ROLE_CN[dp.role],
          isStarter: false,
        });
        if (subs.length >= 10) break;
      }

      const inferredLeague =
        dirEntry?.leagueName ||
        teamMatches.find((m) => m.leagueSlug === 'lpl' || m.leagueSlug === 'lck')?.leagueName ||
        teamMatches[0]?.leagueName ||
        'LOL 职业赛事';

      return {
        team: {
          id: dirEntry?.id || sampleSide?.id || targetCode,
          code: targetCode,
          name: dirEntry?.name || sampleSide?.name || targetCode,
          logo: dirEntry?.logo || sampleSide?.logo || '',
          leagueName: inferredLeague,
          regionCn: dirEntry?.regionCn,
          standingSummary,
          recordSummary,
        },
        starters,
        subs,
        recentMatches,
        upcomingMatches,
        fetchedAt: new Date().toISOString(),
      };
    },
    3600_000
  );

  return data;
}

// ============================================================
// LOL Player Recent Trend & Multi-Game Hexagon Profile
// ============================================================
export async function getLolPlayerTrend(params: {
  displayName: string;
  teamCode?: string;
  playerId?: string;
  role?: string;
}): Promise<LolPlayerTrendResponse> {
  const cleanName = String(params.displayName || '').trim();
  const cleanTeam = String(params.teamCode || '').trim().toUpperCase();
  const nameLower = cleanName.toLowerCase();
  const cacheKey = `lol:player:trend:v1:${cleanTeam || 'any'}:${params.playerId || nameLower}`;

  const { data } = await apiCache.getOrFetch(
    cacheKey,
    300_000,
    async () => {
      const [teamsDir, allMatches] = await Promise.all([
        getTeamsDirectory(),
        getAllLolEventsPool(),
      ]);

      // Resolve player's team if not supplied
      let resolvedTeamCode = cleanTeam;
      if (!resolvedTeamCode) {
        const hitTeam = Object.values(teamsDir.teamsByCode).find((t) =>
          t.players.some(
            (p) =>
              (params.playerId && p.id === params.playerId) ||
              p.summonerName.trim().toLowerCase() === nameLower
          )
        );
        if (hitTeam) resolvedTeamCode = hitTeam.code;
      }

      const candidateMatches = allMatches
        .filter((m) => {
          if (m.state !== 'completed') return false;
          if (!resolvedTeamCode) return true;
          return (
            m.teamA.code.toUpperCase() === resolvedTeamCode ||
            m.teamB.code.toUpperCase() === resolvedTeamCode
          );
        })
        .sort((a, b) => b.startTimeIso.localeCompare(a.startTimeIso))
        .slice(0, 6);

      const details = await Promise.all(
        candidateMatches.map((m) => getLolMatchDetail(m.id).catch(() => null))
      );

      const gamesChrono: LolPlayerTrendGameItem[] = [];
      let detectedRole: LolRole = ROLE_ORDER.includes(params.role as LolRole)
        ? (params.role as LolRole)
        : 'mid';
      let detectedHeadshot: string | undefined =
        (params.playerId ? teamsDir.playerHeadshotById[params.playerId] : undefined) ||
        teamsDir.playerHeadshotByName[nameLower];
      let detectedPlayerId: string | undefined = params.playerId;
      let detectedTeamName = resolvedTeamCode;
      let detectedTeamLogo = '';

      // Traverse oldest -> newest series so chart reads chronologically left -> right
      for (const det of [...details].reverse()) {
        if (!det?.seriesGames) continue;
        const m = det.match;

        for (const g of det.seriesGames) {
          if (g.state !== 'completed') continue;

          const findIn = (arr: LolPlayerGameStats[]) =>
            arr.find(
              (p) =>
                (params.playerId && p.esportsPlayerId === params.playerId) ||
                p.displayName.toLowerCase() === nameLower
            );

          const inBlue = findIn(g.blueTeam.players);
          const inRed = !inBlue ? findIn(g.redTeam.players) : undefined;
          const p = inBlue || inRed;
          if (!p) continue;

          const side: 'blue' | 'red' = inBlue ? 'blue' : 'red';
          const myTeam = inBlue ? g.blueTeam : g.redTeam;
          const oppTeam = inBlue ? g.redTeam : g.blueTeam;
          const win = g.winnerSide === side;

          detectedRole = p.role;
          if (p.playerHeadshot) detectedHeadshot = p.playerHeadshot;
          if (p.esportsPlayerId) detectedPlayerId = p.esportsPlayerId;
          resolvedTeamCode = myTeam.code;
          detectedTeamName = myTeam.name;
          detectedTeamLogo = myTeam.logo;

          gamesChrono.push({
            matchId: m.id,
            gameId: g.gameId,
            gameNumber: g.gameNumber,
            beijingDate: m.beijingDate,
            leagueName: m.leagueName,
            opponentCode: oppTeam.code,
            opponentLogo: oppTeam.logo,
            side,
            win,
            durationText: g.durationText,
            championId: p.championId,
            championNameCn: p.championNameCn,
            championAvatar: p.championAvatar,
            kills: p.kills,
            deaths: p.deaths,
            assists: p.assists,
            kda: Math.round(((p.kills + p.assists) / Math.max(1, p.deaths)) * 100) / 100,
            gpm: p.gpm,
            cspm: p.cspm,
            damageShare: p.damageShare,
            killParticipation: p.killParticipation,
            goldDiffAt15: p.goldDiffAt15,
            wardsPlaced: p.wardsPlaced,
            wardsDestroyed: p.wardsDestroyed,
            rating: p.rating,
            isMvp: p.isMvp,
            isSvp: p.isSvp,
            keystoneIcon: p.runes?.keystoneIcon,
            keystoneNameCn: p.runes?.keystoneNameCn,
            items: p.items,
          });
        }
      }

      const recentGames = gamesChrono.slice(-12);
      const dirTeam = resolvedTeamCode ? teamsDir.teamsByCode[resolvedTeamCode] : undefined;
      const fullName = detectedPlayerId
        ? teamsDir.playerFullNameById[detectedPlayerId]
        : dirTeam?.players.find((x) => x.summonerName.trim().toLowerCase() === nameLower)
            ?.fullName;

      const n = recentGames.length;
      let wins = 0;
      let sumK = 0;
      let sumD = 0;
      let sumA = 0;
      let sumGpm = 0;
      let sumCspm = 0;
      let sumDmg = 0;
      let sumKp = 0;
      let sumGd15 = 0;
      let cntGd15 = 0;
      let sumVisPerMin = 0;
      let sumRating = 0;
      let mvpCount = 0;
      let svpCount = 0;
      const axesSum: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];

      const champMap = new Map<
        string,
        {
          championId: string;
          championNameCn: string;
          championAvatar: string;
          games: number;
          wins: number;
          kills: number;
          deaths: number;
          assists: number;
          ratingSum: number;
        }
      >();

      for (const g of recentGames) {
        if (g.win) wins += 1;
        sumK += g.kills;
        sumD += g.deaths;
        sumA += g.assists;
        sumGpm += g.gpm;
        sumCspm += g.cspm;
        sumDmg += g.damageShare;
        sumKp += g.killParticipation;
        if (typeof g.goldDiffAt15 === 'number') {
          sumGd15 += g.goldDiffAt15;
          cntGd15 += 1;
        }
        const durMin = Math.max(15, Number(g.durationText.split(':')[0]) || 30);
        const vpm = (g.wardsPlaced + g.wardsDestroyed * 1.65) / durMin;
        sumVisPerMin += vpm;
        sumRating += g.rating;
        if (g.isMvp) mvpCount += 1;
        if (g.isSvp) svpCount += 1;

        const { radarAxes } = computePlayerRadarAndRating({
          role: detectedRole,
          kills: g.kills,
          deaths: g.deaths,
          assists: g.assists,
          gpm: g.gpm,
          cspm: g.cspm,
          damageShare: g.damageShare,
          damageConversion: 105,
          killParticipation: g.killParticipation,
          visionPerMin: vpm,
          laneGoldDiff: g.goldDiffAt15 ?? 0,
          laneCsDiff: 0,
          laneLevelDiff: 0,
          durMin,
          wonGame: g.win,
        });
        radarAxes.forEach((val, i) => {
          axesSum[i] += val;
        });

        const ch = champMap.get(g.championId) || {
          championId: g.championId,
          championNameCn: g.championNameCn,
          championAvatar: g.championAvatar,
          games: 0,
          wins: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
          ratingSum: 0,
        };
        ch.games += 1;
        if (g.win) ch.wins += 1;
        ch.kills += g.kills;
        ch.deaths += g.deaths;
        ch.assists += g.assists;
        ch.ratingSum += g.rating;
        champMap.set(g.championId, ch);
      }

      const championPool: LolPlayerChampionPoolItem[] = Array.from(champMap.values())
        .map((c) => ({
          championId: c.championId,
          championNameCn: c.championNameCn,
          championAvatar: c.championAvatar,
          games: c.games,
          wins: c.wins,
          avgKda:
            Math.round(((c.kills + c.assists) / Math.max(1, c.deaths)) * 100) / 100,
          avgRating: Math.round((c.ratingSum / c.games) * 10) / 10,
        }))
        .sort((a, b) => b.games - a.games || b.wins - a.wins || b.avgRating - a.avgRating);

      const radarAxes: LolRadarAxes =
        n > 0
          ? [
              Math.round(axesSum[0] / n),
              Math.round(axesSum[1] / n),
              Math.round(axesSum[2] / n),
              Math.round(axesSum[3] / n),
              Math.round(axesSum[4] / n),
              Math.round(axesSum[5] / n),
            ]
          : [60, 60, 60, 60, 60, 60];

      return {
        player: {
          id: detectedPlayerId,
          displayName: cleanName || '选手',
          fullName,
          headshot: detectedHeadshot,
          teamCode: resolvedTeamCode || cleanTeam || 'LOL',
          teamName: dirTeam?.name || detectedTeamName || resolvedTeamCode,
          teamLogo: dirTeam?.logo || detectedTeamLogo,
          role: detectedRole,
          roleCn: ROLE_CN[detectedRole] || '选手',
        },
        summary: {
          gamesCount: n,
          wins,
          winPct: n > 0 ? Math.round((wins / n) * 1000) / 10 : 0,
          avgKills: n > 0 ? Math.round((sumK / n) * 10) / 10 : 0,
          avgDeaths: n > 0 ? Math.round((sumD / n) * 10) / 10 : 0,
          avgAssists: n > 0 ? Math.round((sumA / n) * 10) / 10 : 0,
          avgKda: n > 0 ? Math.round(((sumK + sumA) / Math.max(1, sumD)) * 100) / 100 : 0,
          avgGpm: n > 0 ? Math.round(sumGpm / n) : 0,
          avgCspm: n > 0 ? Math.round((sumCspm / n) * 10) / 10 : 0,
          avgDamageShare: n > 0 ? Math.round((sumDmg / n) * 10) / 10 : 0,
          avgKillParticipation: n > 0 ? Math.round((sumKp / n) * 10) / 10 : 0,
          avgGoldDiffAt15: cntGd15 > 0 ? Math.round(sumGd15 / cntGd15) : null,
          avgVisionPerMin: n > 0 ? Math.round((sumVisPerMin / n) * 100) / 100 : 0,
          avgRating: n > 0 ? Math.round((sumRating / n) * 10) / 10 : 0,
          mvpCount,
          svpCount,
          radarAxes,
        },
        championPool,
        games: recentGames,
        fetchedAt: new Date().toISOString(),
      };
    },
    3600_000
  );

  return data;
}

// ============================================================
// LOL Series Pre-Match H2H, 5-Lane Radar & Signature Pool Preview
// ============================================================
async function buildSingleTeamPregameProfile(
  side: LolTeamSide,
  excludeMatchId: string,
  allMatches: LolMatchCardData[],
  teamsDir: RiotTeamsDirectory,
  standings: LolStandingsResponse | null
): Promise<LolPregameTeamProfile> {
  const targetCode = side.code.trim().toUpperCase();
  const dirEntry =
    teamsDir.teamsByCode[targetCode] ||
    teamsDir.teamsById[side.id] ||
    Object.values(teamsDir.teamsByCode).find((t) => t.slug.toUpperCase() === targetCode);
  const targetId = dirEntry?.id || side.id;

  let standingSummary: string | undefined;
  let recordSummary: string | undefined;
  let standingWinPct: number | null = null;

  if (standings) {
    const blocks: Array<{ label: string; block: LolLeagueStandingsBlock }> = [
      { label: 'LPL', block: standings.lpl },
      { label: 'LCK', block: standings.lck },
      { label: '全球总决赛', block: standings.worlds },
    ];
    for (const { label, block } of blocks) {
      for (const grp of block.groups) {
        const hit = grp.rows.find((r) => r.team.code.toUpperCase() === targetCode);
        if (hit) {
          standingSummary = `${label} ${grp.groupName} #${hit.ordinal}`;
          recordSummary = `${hit.wins}胜 ${hit.losses}负 (${hit.winPct})`;
          const tot = hit.wins + hit.losses;
          if (tot > 0) standingWinPct = Math.round((hit.wins / tot) * 100);
          break;
        }
      }
      if (standingSummary) break;
    }
  }

  const completedSeries = allMatches
    .filter((m) => {
      if (m.state !== 'completed' || m.id === excludeMatchId) return false;
      return (
        m.teamA.code.toUpperCase() === targetCode ||
        m.teamB.code.toUpperCase() === targetCode ||
        (Boolean(targetId) && (m.teamA.id === targetId || m.teamB.id === targetId))
      );
    })
    .sort((a, b) => b.startTimeIso.localeCompare(a.startTimeIso));

  const recentSeriesSlice = completedSeries.slice(0, 5);
  const recentMatches: LolTeamScheduleItem[] = recentSeriesSlice.map((m) => {
    const isA =
      m.teamA.code.toUpperCase() === targetCode ||
      (Boolean(targetId) && m.teamA.id === targetId);
    const mySide = isA ? m.teamA : m.teamB;
    const oppSide = isA ? m.teamB : m.teamA;
    const result: 'W' | 'L' = mySide.gameWins > oppSide.gameWins ? 'W' : 'L';
    return {
      id: m.id,
      beijingDate: m.beijingDate,
      beijingTime: m.beijingTime,
      state: m.state,
      leagueName: m.leagueName,
      blockName: m.blockName,
      bestOf: m.bestOf,
      opponentCode: oppSide.code,
      opponentName: oppSide.name,
      opponentLogo: oppSide.logo,
      teamWins: mySide.gameWins,
      oppWins: oppSide.gameWins,
      result,
    };
  });

  const recentForm: ('W' | 'L')[] = recentMatches
    .map((m) => m.result!)
    .filter(Boolean);

  // Sample latest 2 completed series (NOT calling getLolMatchDetail recursively with pregame!)
  // Instead use fetchLolGw + fetchSingleGameScoreboard via a lightweight helper so there is ZERO recursion!
  const sampleSeriesIds = recentSeriesSlice.slice(0, 2).map((m) => m.id);
  const dd = await getDDragonDict();
  const sampledGames: LolSingleGameSummary[] = [];

  await Promise.all(
    sampleSeriesIds.map(async (sId) => {
      try {
        const { data: rawEv } = await apiCache.getOrFetch(
          `lol:eventDetail:v3:${sId}`,
          300_000,
          () => fetchLolGw('getEventDetails', { id: sId }),
          { staleMs: 3600_000 }
        );
        const ev = rawEv?.data?.event;
        const rTeams: any[] = Array.isArray(ev?.match?.teams) ? ev.match.teams : [];
        const tMap = new Map<string, LolTeamSide>();
        for (const t of rTeams) {
          tMap.set(String(t.id), {
            id: String(t.id),
            code: String(t.code || 'TBD'),
            name: String(t.name || t.code || ''),
            logo: toHttpsUrl(t.image),
            gameWins: Number(t.result?.gameWins ?? 0),
          });
        }
        const rGames: any[] = Array.isArray(ev?.match?.games) ? ev.match.games : [];
        const navs: LolGameNavItem[] = rGames
          .filter((g) => g?.state === 'completed')
          .slice(0, 3)
          .map((g) => {
            const gt: any[] = Array.isArray(g.teams) ? g.teams : [];
            const bl = gt.find((x) => x.side === 'blue') || gt[0];
            const rd = gt.find((x) => x.side === 'red') || gt[1];
            return {
              gameId: String(g.id),
              number: Number(g.number),
              state: 'completed' as const,
              blueTeamId: String(bl?.id || ''),
              redTeamId: String(rd?.id || ''),
            };
          });

        const loaded = await Promise.all(
          navs.map((gn) => fetchSingleGameScoreboard(gn, tMap, dd, teamsDir))
        );
        for (const g of loaded) {
          if (g) sampledGames.push(g);
        }
      } catch {
        // Ignore upstream error on historical sample
      }
    })
  );

  interface PlayerAgg {
    id?: string;
    displayName: string;
    headshot?: string;
    role: LolRole;
    games: number;
    kills: number;
    deaths: number;
    assists: number;
    gpmSum: number;
    dmgSum: number;
    kpSum: number;
    gd15Sum: number;
    gd15Cnt: number;
    ratingSum: number;
    axesSum: [number, number, number, number, number, number];
    champs: Map<string, LolSignatureChampion>;
  }

  const aggMap = new Map<string, PlayerAgg>();
  let totalDurMin = 0;
  let durCount = 0;
  let totalTeamKills = 0;
  let teamGameCount = 0;

  for (const g of sampledGames) {
    const isBlue =
      g.blueTeam.code.toUpperCase() === targetCode ||
      (Boolean(targetId) && g.blueTeam.id === targetId);
    const isRed =
      g.redTeam.code.toUpperCase() === targetCode ||
      (Boolean(targetId) && g.redTeam.id === targetId);
    if (!isBlue && !isRed) continue;

    const myTeam = isBlue ? g.blueTeam : g.redTeam;
    const won = g.winnerSide === (isBlue ? 'blue' : 'red');

    teamGameCount += 1;
    totalTeamKills += myTeam.totalKills;
    if (g.durationMinutes && g.durationMinutes > 10) {
      totalDurMin += g.durationMinutes;
      durCount += 1;
    }

    for (const p of myTeam.players) {
      const k = p.displayName.toLowerCase();
      let rec = aggMap.get(k);
      if (!rec) {
        rec = {
          id: p.esportsPlayerId,
          displayName: p.displayName,
          headshot: p.playerHeadshot,
          role: p.role,
          games: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
          gpmSum: 0,
          dmgSum: 0,
          kpSum: 0,
          gd15Sum: 0,
          gd15Cnt: 0,
          ratingSum: 0,
          axesSum: [0, 0, 0, 0, 0, 0],
          champs: new Map(),
        };
        aggMap.set(k, rec);
      }
      rec.games += 1;
      rec.kills += p.kills;
      rec.deaths += p.deaths;
      rec.assists += p.assists;
      rec.gpmSum += p.gpm;
      rec.dmgSum += p.damageShare;
      rec.kpSum += p.killParticipation;
      if (typeof p.goldDiffAt15 === 'number') {
        rec.gd15Sum += p.goldDiffAt15;
        rec.gd15Cnt += 1;
      }
      rec.ratingSum += p.rating;
      p.radarAxes.forEach((v, idx) => {
        rec!.axesSum[idx] += v;
      });
      if (!rec.headshot && p.playerHeadshot) rec.headshot = p.playerHeadshot;

      const ch = rec.champs.get(p.championId) || {
        championId: p.championId,
        championNameCn: p.championNameCn,
        championAvatar: p.championAvatar,
        games: 0,
        wins: 0,
      };
      ch.games += 1;
      if (won) ch.wins += 1;
      rec.champs.set(p.championId, ch);
    }
  }

  const starHints = new Set(
    (TEAM_STARS[targetCode] || []).map((s) => s.toLowerCase())
  );
  const starters: LolPregamePlayerProfile[] = [];
  const usedNames = new Set<string>();

  for (const role of ROLE_ORDER) {
    const candidates = Array.from(aggMap.values())
      .filter((a) => a.role === role && !usedNames.has(a.displayName.toLowerCase()))
      .sort((a, b) => b.games - a.games);

    if (candidates.length > 0) {
      const top = candidates[0];
      const n = top.games;
      usedNames.add(top.displayName.toLowerCase());
      starters.push({
        id: top.id,
        displayName: top.displayName,
        headshot:
          top.headshot || teamsDir.playerHeadshotByName[top.displayName.toLowerCase()],
        role,
        roleCn: ROLE_CN[role],
        games: n,
        kda: Math.round(((top.kills + top.assists) / Math.max(1, top.deaths)) * 100) / 100,
        avgKills: Math.round((top.kills / n) * 10) / 10,
        avgDeaths: Math.round((top.deaths / n) * 10) / 10,
        avgAssists: Math.round((top.assists / n) * 10) / 10,
        avgGpm: Math.round(top.gpmSum / n),
        avgDamageShare: Math.round((top.dmgSum / n) * 10) / 10,
        avgKillParticipation: Math.round((top.kpSum / n) * 10) / 10,
        avgGoldDiffAt15: top.gd15Cnt > 0 ? Math.round(top.gd15Sum / top.gd15Cnt) : null,
        avgRating: Math.round((top.ratingSum / n) * 10) / 10,
        radarAxes: [
          Math.round(top.axesSum[0] / n),
          Math.round(top.axesSum[1] / n),
          Math.round(top.axesSum[2] / n),
          Math.round(top.axesSum[3] / n),
          Math.round(top.axesSum[4] / n),
          Math.round(top.axesSum[5] / n),
        ],
        signatureChampions: Array.from(top.champs.values())
          .sort((a, b) => b.games - a.games || b.wins - a.wins)
          .slice(0, 3),
      });
      continue;
    }

    const dirCandidates = (dirEntry?.players || [])
      .filter((p) => p.role === role && !usedNames.has(p.summonerName.trim().toLowerCase()))
      .sort((a, b) => {
        const aS = starHints.has(a.summonerName.trim().toLowerCase()) ? 1 : 0;
        const bS = starHints.has(b.summonerName.trim().toLowerCase()) ? 1 : 0;
        if (aS !== bS) return bS - aS;
        return (b.headshot ? 1 : 0) - (a.headshot ? 1 : 0);
      });

    const fallbackName =
      dirCandidates[0]?.summonerName.trim() ||
      TEAM_STARS[targetCode]?.[ROLE_ORDER.indexOf(role)] ||
      `${targetCode} ${ROLE_CN[role]}`;
    usedNames.add(fallbackName.toLowerCase());

    starters.push({
      id: dirCandidates[0]?.id,
      displayName: fallbackName,
      headshot:
        dirCandidates[0]?.headshot ||
        teamsDir.playerHeadshotByName[fallbackName.toLowerCase()],
      role,
      roleCn: ROLE_CN[role],
      games: 0,
      kda: 4.0,
      avgKills: 3.2,
      avgDeaths: 2.1,
      avgAssists: 5.4,
      avgGpm: role === 'support' ? 265 : 415,
      avgDamageShare: role === 'support' ? 8.5 : role === 'jungle' ? 16.5 : 25.0,
      avgKillParticipation: 68.0,
      avgGoldDiffAt15: null,
      avgRating: 7.4,
      radarAxes: [66, 68, 66, 65, 64, 65],
      signatureChampions: [],
    });
  }

  const teamRadarAxes: LolRadarAxes = [0, 1, 2, 3, 4, 5].map((axisIdx) =>
    Math.round(
      starters.reduce((acc, st) => acc + (st.radarAxes[axisIdx] || 64), 0) /
        Math.max(1, starters.length)
    )
  ) as LolRadarAxes;

  const formWins = recentForm.filter((r) => r === 'W').length;
  const computedWinPct =
    standingWinPct !== null
      ? standingWinPct
      : recentForm.length > 0
      ? Math.round((formWins / recentForm.length) * 100)
      : 50;

  return {
    id: dirEntry?.id || side.id,
    code: targetCode,
    name: dirEntry?.name || side.name || targetCode,
    logo: side.logo || dirEntry?.logo || '',
    standingSummary,
    recordSummary,
    winRatePct: computedWinPct,
    recentForm,
    recentMatches,
    avgGameDurationMin:
      durCount > 0 ? Math.round((totalDurMin / durCount) * 10) / 10 : null,
    avgKillsPerGame:
      teamGameCount > 0
        ? Math.round((totalTeamKills / teamGameCount) * 10) / 10
        : null,
    teamRadarAxes,
    starters,
  };
}

async function buildLolPregamePreview(
  baseCard: LolMatchCardData,
  teamsDir: RiotTeamsDirectory
): Promise<LolPregamePreviewData> {
  const codeA = baseCard.teamA.code.toUpperCase();
  const codeB = baseCard.teamB.code.toUpperCase();
  const cacheKey = `lol:pregame:v1:${codeA}:${codeB}:${baseCard.id}`;

  const { data } = await apiCache.getOrFetch(
    cacheKey,
    600_000,
    async () => {
      const [allMatches, standings] = await Promise.all([
        getAllLolEventsPool(),
        getLolStandings().catch(() => null),
      ]);

      const [teamA, teamB] = await Promise.all([
        buildSingleTeamPregameProfile(
          baseCard.teamA,
          baseCard.id,
          allMatches,
          teamsDir,
          standings
        ),
        buildSingleTeamPregameProfile(
          baseCard.teamB,
          baseCard.id,
          allMatches,
          teamsDir,
          standings
        ),
      ]);

      // Head-to-Head completed series
      const h2hMatchesRaw = allMatches
        .filter((m) => {
          if (m.state !== 'completed' || m.id === baseCard.id) return false;
          const codes = new Set([
            m.teamA.code.toUpperCase(),
            m.teamB.code.toUpperCase(),
          ]);
          return codes.has(codeA) && codes.has(codeB);
        })
        .sort((a, b) => b.startTimeIso.localeCompare(a.startTimeIso))
        .slice(0, 6);

      let h2hAWins = 0;
      let h2hBWins = 0;
      const h2hItems: LolPregameH2HItem[] = h2hMatchesRaw.map((m) => {
        const aFirst = m.teamA.code.toUpperCase() === codeA;
        const aW = aFirst ? m.teamA.gameWins : m.teamB.gameWins;
        const bW = aFirst ? m.teamB.gameWins : m.teamA.gameWins;
        const winnerCode = aW >= bW ? codeA : codeB;
        if (winnerCode === codeA) h2hAWins += 1;
        else h2hBWins += 1;
        return {
          id: m.id,
          beijingDate: m.beijingDate,
          leagueName: m.leagueName,
          bestOf: m.bestOf,
          teamAWins: aW,
          teamBWins: bW,
          winnerCode,
        };
      });

      const avgRatingA =
        teamA.starters.reduce((s, p) => s + p.avgRating, 0) /
        Math.max(1, teamA.starters.length);
      const avgRatingB =
        teamB.starters.reduce((s, p) => s + p.avgRating, 0) /
        Math.max(1, teamB.starters.length);

      const ratingDelta = (avgRatingA - avgRatingB) * 14;
      const winPctDelta = (teamA.winRatePct - teamB.winRatePct) * 0.35;
      const h2hDelta = (h2hAWins - h2hBWins) * 4.5;
      const teamAPct = clamp(
        Math.round(50 + ratingDelta + winPctDelta + h2hDelta),
        20,
        80
      );

      return {
        winPredictor: {
          teamAPct,
          teamBPct: 100 - teamAPct,
        },
        teamA,
        teamB,
        h2h: {
          teamAWins: h2hAWins,
          teamBWins: h2hBWins,
          matches: h2hItems,
        },
      } satisfies LolPregamePreviewData;
    },
    3600_000
  );

  return data;
}

export async function getLolSearchEntities(): Promise<{
  teams: Array<{
    id: string;
    code: string;
    name: string;
    logo: string;
    leagueName: string;
    priority: number;
  }>;
  players: Array<{
    id: string;
    summonerName: string;
    fullName?: string;
    headshot?: string;
    role: LolRole;
    roleCn: string;
    teamCode: string;
    teamName: string;
    teamLogo: string;
    priority: number;
  }>;
}> {
  const [teamsDir, standings] = await Promise.all([
    getTeamsDirectory(),
    getLolStandings().catch(() => null),
  ]);

  const activeCodes = new Set<string>(MARQUEE_LOL_CODES);
  if (standings) {
    for (const blk of [standings.lpl, standings.lck, standings.worlds]) {
      for (const g of blk.groups) {
        for (const r of g.rows) activeCodes.add(r.team.code.toUpperCase());
      }
      for (const b of blk.bracketStages) {
        for (const rd of b.rounds) {
          for (const m of rd.matches) {
            if (m.teamA.code !== 'TBD') activeCodes.add(m.teamA.code.toUpperCase());
            if (m.teamB.code !== 'TBD') activeCodes.add(m.teamB.code.toUpperCase());
          }
        }
      }
    }
  }

  const teams: Array<{
    id: string;
    code: string;
    name: string;
    logo: string;
    leagueName: string;
    priority: number;
  }> = [];
  const players: Array<{
    id: string;
    summonerName: string;
    fullName?: string;
    headshot?: string;
    role: LolRole;
    roleCn: string;
    teamCode: string;
    teamName: string;
    teamLogo: string;
    priority: number;
  }> = [];

  for (const entry of Object.values(teamsDir.teamsByCode)) {
    const upper = entry.code.toUpperCase();
    const isTier1 = TIER1_LEAGUES.has(entry.leagueName.toUpperCase());
    if (!isTier1 && !activeCodes.has(upper)) continue;

    const isMarquee = MARQUEE_LOL_CODES.has(upper);
    const priority = isMarquee ? 92 : activeCodes.has(upper) ? 80 : 62;
    teams.push({
      id: entry.id,
      code: upper,
      name: entry.name,
      logo: entry.logo,
      leagueName: entry.leagueName || 'LOL',
      priority,
    });

    const starSet = new Set((TEAM_STARS[upper] || []).map((s) => s.toLowerCase()));
    for (const p of entry.players) {
      const isStar = starSet.has(p.summonerName.trim().toLowerCase());
      players.push({
        id: p.id,
        summonerName: p.summonerName.trim(),
        fullName: p.fullName,
        headshot: p.headshot,
        role: p.role,
        roleCn: ROLE_CN[p.role],
        teamCode: upper,
        teamName: entry.name,
        teamLogo: entry.logo,
        priority: isStar ? 90 : isMarquee ? 74 : 58,
      });
    }
  }

  return { teams, players };
}
