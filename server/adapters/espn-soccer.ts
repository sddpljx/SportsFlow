import type { ExcitementTier, GameExcitement } from '../../src/types/nba';
import type {
  NormalizedSoccerMatch,
  SoccerCommentaryItem,
  SoccerComparisonStat,
  SoccerGameState,
  SoccerGoalSummaryItem,
  SoccerKeyEventItem,
  SoccerKeyEventKind,
  SoccerLeaderRow,
  SoccerLeagueFilter,
  SoccerLeagueKey,
  SoccerLineupPlayer,
  SoccerLiveMiniStats,
  SoccerMatchDetailResponse,
  SoccerPlayerCompetitionSplit,
  SoccerPlayerMatchLogItem,
  SoccerPlayerProfileResponse,
  SoccerRecentFormMatch,
  SoccerScoreboardResponse,
  SoccerStandingRow,
  SoccerStandingsResponse,
  SoccerTeamHubResponse,
  SoccerTeamLineup,
  SoccerTeamScheduleItem,
  SoccerTeamSide,
  SoccerTeamSquadMember,
  SoccerUpcomingDateGroup,
  SoccerUpcomingResponse,
} from '../../src/types/soccer';
import { apiCache } from '../cache';
import {
  resolveCountryCn,
  resolveLeagueByUidOrSlug,
  resolvePositionInfo,
  resolveSoccerClubMeta,
  resolveSoccerPlayerCn,
  resolveStandingZone,
  SOCCER_LEAGUE_ORDER,
  SOCCER_LEAGUES,
  translateCompetitionNameCn,
  translateSoccerStageNoteCn,
} from '../soccer-dict';

const ESPN_SOCCER_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_SOCCER_V2_BASE = 'https://site.api.espn.com/apis/v2/sports/soccer';

const TARGET_ESPN_LEAGUE_IDS = new Set(
  Object.values(SOCCER_LEAGUES).map((d) => d.espnLeagueId)
);

const LEAGUE_SORT_RANK: Record<string, number> = {
  ucl: 0,
  epl: 1,
  laliga: 2,
  seriea: 3,
  bundesliga: 4,
  ligue1: 5,
  other: 9,
};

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

export function getTodayBeijingSoccerDate(): string {
  return SHANGHAI_DATE_FMT.format(new Date());
}

function shiftDate(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function toCompactDate(ymd: string): string {
  return ymd.replace(/-/g, '');
}

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 Newsflow/1.8',
    },
  });
  if (!res.ok) {
    throw new Error(`Upstream HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

function parseMinuteNumber(clockStr?: string): number {
  if (!clockStr) return 0;
  const m = String(clockStr).match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

function formatSoccerStatusText(
  state: SoccerGameState,
  statusName: string,
  shortDetail: string,
  period: number,
  displayClock: string,
  beijingTime: string
): string {
  if (state === 'pre') {
    if (/POSTPONED/i.test(statusName)) return '比赛推迟';
    if (/CANCELED|ABANDONED/i.test(statusName)) return '比赛取消';
    return `${beijingTime} 开球`;
  }

  if (state === 'post') {
    if (/FINAL_PEN|SHOOTOUT/i.test(statusName) || /pen/i.test(shortDetail)) {
      return '点球决胜';
    }
    if (/FINAL_AET|FULL_AET/i.test(statusName) || /aet/i.test(shortDetail)) {
      return '加时完赛';
    }
    return '全场结束';
  }

  // Live ('in')
  if (/HALFTIME/i.test(statusName) || /^HT$/i.test(shortDetail)) {
    return '中场休息';
  }
  if (/SHOOTOUT/i.test(statusName)) {
    return '点球大战';
  }
  if (/END_OF_REGULATION|END_PERIOD/i.test(statusName)) {
    return '常规时间结束';
  }
  const clk = displayClock || shortDetail || "进行中";
  if (period === 1) return `上半场 ${clk}`;
  if (period === 2) return `下半场 ${clk}`;
  if (period >= 3) return `加时 ${clk}`;
  return clk;
}

function normalizeTeamSide(
  compSide: any,
  state: SoccerGameState,
  detailRedCards: number
): SoccerTeamSide {
  const team = compSide?.team || {};
  const teamId = String(team.id || compSide?.id || '');
  const meta = resolveSoccerClubMeta(
    teamId,
    team.displayName || team.name || '',
    team.shortDisplayName || '',
    team.abbreviation || '',
    team.color || ''
  );

  const rawScore =
    typeof compSide?.score === 'object'
      ? compSide?.score?.value ?? compSide?.score?.displayValue
      : compSide?.score;
  const parsedScore =
    rawScore !== undefined && rawScore !== null && rawScore !== ''
      ? Number(rawScore)
      : null;

  const rawShootout =
    typeof compSide?.shootoutScore === 'object'
      ? compSide?.shootoutScore?.value
      : compSide?.shootoutScore;
  const shootoutScore =
    rawShootout !== undefined && rawShootout !== null && Number(rawShootout) > 0
      ? Number(rawShootout)
      : null;

  const rawAgg =
    typeof compSide?.aggregateScore === 'object'
      ? compSide?.aggregateScore?.value
      : compSide?.aggregateScore;
  const aggregateScore =
    rawAgg !== undefined && rawAgg !== null && rawAgg !== ''
      ? Number(rawAgg)
      : null;

  const records = Array.isArray(compSide?.records)
    ? compSide.records
    : Array.isArray(compSide?.record)
    ? compSide.record
    : [];
  const totalRec =
    records.find((r: any) => r?.type === 'total' || r?.name === 'overall')?.summary ||
    records[0]?.summary ||
    records[0]?.displayValue ||
    '';

  const statsArr: any[] = Array.isArray(compSide?.statistics) ? compSide.statistics : [];
  const rcStat = statsArr.find((s) => s?.name === 'redCards');
  const statRedCards = rcStat ? Number(rcStat.displayValue || rcStat.value || 0) : 0;

  const logo =
    team.logo ||
    team.logos?.[0]?.href ||
    (teamId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${teamId}.png` : '');

  return {
    id: teamId,
    abbr: meta.abbr,
    nameCn: meta.nameCn,
    fullNameCn: meta.fullNameCn,
    nameEn: team.displayName || team.shortDisplayName || meta.abbr,
    logo,
    color: meta.color,
    record: totalRec,
    form: typeof compSide?.form === 'string' ? compSide.form.toUpperCase() : undefined,
    score: state === 'pre' || !Number.isFinite(parsedScore) ? null : parsedScore,
    shootoutScore,
    aggregateScore: Number.isFinite(aggregateScore) ? aggregateScore : null,
    winner: Boolean(compSide?.winner),
    redCards: Math.max(detailRedCards, statRedCards),
  };
}

function computeSoccerExcitement(
  state: SoccerGameState,
  leagueKey: SoccerLeagueKey | 'other',
  home: SoccerTeamSide,
  away: SoccerTeamSide,
  goals: SoccerGoalSummaryItem[],
  statusName: string
): GameExcitement | undefined {
  if (state === 'pre') return undefined;
  if (home.score === null || away.score === null) return undefined;

  const totalGoals = home.score + away.score;
  const margin = Math.abs(home.score - away.score);
  const hasShootout =
    /FINAL_PEN|SHOOTOUT/i.test(statusName) ||
    home.shootoutScore !== null ||
    away.shootoutScore !== null;
  const hasExtraTime = /AET|OVERTIME/i.test(statusName);
  const lateGoals85 = goals.filter((g) => parseMinuteNumber(g.minute) >= 85).length;
  const lateGoals80 = goals.filter((g) => parseMinuteNumber(g.minute) >= 80).length;
  const bothScored = home.score > 0 && away.score > 0;
  const uclBonus = leagueKey === 'ucl' ? 5 : 0;

  let raw = 50 + uclBonus;
  raw += Math.min(28, totalGoals * 6.5);
  if (bothScored) raw += 6;
  if (margin === 0 && totalGoals >= 4) raw += 14;
  else if (margin === 1 && totalGoals >= 3) raw += 12;
  else if (margin >= 4) raw -= 6;
  if (lateGoals85 > 0 && margin <= 1) raw += 14;
  else if (lateGoals80 > 0 && margin <= 1) raw += 9;
  if (hasShootout) raw += 20;
  else if (hasExtraTime) raw += 10;

  const score = Math.min(99, Math.max(35, Math.round(raw)));

  let tier: ExcitementTier | null = null;
  let labelCn = '';
  let reasonNoSpoiler = '';

  if (
    hasShootout ||
    (totalGoals >= 5 && margin <= 1) ||
    (lateGoals85 > 0 && margin <= 1 && totalGoals >= 3) ||
    score >= 89
  ) {
    tier = 'classic';
    labelCn = '史诗名局';
    reasonNoSpoiler = '跌宕起伏 · 强烈推荐回看';
  } else if (
    (lateGoals80 > 0 && margin <= 1) ||
    (margin <= 1 && totalGoals >= 3 && score >= 76)
  ) {
    tier = 'clutch';
    labelCn = '读秒悬念';
    reasonNoSpoiler = '悬念留到最后 · 节奏紧绷';
  } else if (totalGoals >= 4 && score >= 72) {
    tier = 'shootout';
    labelCn = '进球盛宴';
    reasonNoSpoiler = '攻势如潮 · 场面大开大合';
  } else if (score >= 70 && totalGoals >= 2 && margin <= 1) {
    tier = 'solid';
    labelCn = '激烈交锋';
    reasonNoSpoiler = '攻防对抗激烈 · 值得一看';
  }

  if (!tier) return undefined;

  return {
    score: tier === 'classic' ? Math.max(89, score) : score,
    tier,
    labelCn,
    reasonNoSpoiler,
  };
}

function extractLiveMiniStats(homeComp: any, awayComp: any): SoccerLiveMiniStats | undefined {
  const getStat = (comp: any, name: string): number | null => {
    const arr: any[] = Array.isArray(comp?.statistics) ? comp.statistics : [];
    const hit = arr.find((s) => s?.name === name);
    if (!hit) return null;
    const v = parseFloat(String(hit.displayValue ?? hit.value ?? ''));
    return Number.isFinite(v) ? v : null;
  };

  const hp = getStat(homeComp, 'possessionPct');
  const ap = getStat(awayComp, 'possessionPct');
  const hs = getStat(homeComp, 'totalShots');
  const as = getStat(awayComp, 'totalShots');
  if (hp === null && hs === null) return undefined;

  const homePoss = hp !== null ? Math.round(hp) : 50;
  const awayPoss = ap !== null ? Math.round(ap) : 100 - homePoss;

  return {
    homePossession: homePoss,
    awayPossession: awayPoss,
    homeShots: hs ?? 0,
    awayShots: as ?? 0,
    homeShotsOnTarget: getStat(homeComp, 'shotsOnTarget') ?? 0,
    awayShotsOnTarget: getStat(awayComp, 'shotsOnTarget') ?? 0,
  };
}

export function normalizeSoccerEvent(
  ev: any,
  fallbackLeagueSlug?: string
): NormalizedSoccerMatch | null {
  const comp = ev?.competitions?.[0];
  if (!comp) return null;

  const leagueInfo = resolveLeagueByUidOrSlug(
    ev.uid || comp.uid,
    ev.league?.slug || comp.league?.slug || fallbackLeagueSlug || ev.season?.slug,
    ev.league?.name || comp.league?.name || ev.season?.displayName
  );

  const startDate = new Date(ev.date || comp.date);
  if (Number.isNaN(startDate.getTime())) return null;

  const beijingDate = SHANGHAI_DATE_FMT.format(startDate);
  const beijingTime = SHANGHAI_TIME_FMT.format(startDate);

  const statusObj = comp.status || ev.status || {};
  const statusType = statusObj.type || {};
  const rawState = String(statusType.state || 'pre');
  const state: SoccerGameState =
    rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';

  const statusName = String(statusType.name || '');
  const shortDetail = String(statusType.shortDetail || '');
  const period = Number(statusObj.period || 0);
  const displayClock = String(statusObj.displayClock || '');

  const competitors: any[] = Array.isArray(comp.competitors) ? comp.competitors : [];
  const homeComp =
    competitors.find((c) => c.homeAway === 'home') || competitors[0] || {};
  const awayComp =
    competitors.find((c) => c.homeAway === 'away') || competitors[1] || {};

  const homeId = String(homeComp?.team?.id || homeComp?.id || '');
  const awayId = String(awayComp?.team?.id || awayComp?.id || '');

  const details: any[] = Array.isArray(comp.details) ? comp.details : [];
  let homeRed = 0;
  let awayRed = 0;
  const goals: SoccerGoalSummaryItem[] = [];
  let p1HomeGoals = 0;
  let p1AwayGoals = 0;

  for (const d of details) {
    if (d?.shootout) continue;
    const tId = String(d?.team?.id || '');
    const side: 'home' | 'away' | undefined =
      tId === homeId ? 'home' : tId === awayId ? 'away' : undefined;

    if (d?.redCard && side) {
      if (side === 'home') homeRed += 1;
      else awayRed += 1;
    }

    if (d?.scoringPlay && side) {
      const ath = d?.athletesInvolved?.[0];
      const playerId = ath?.id ? String(ath.id) : undefined;
      const playerNameCn = ath
        ? resolveSoccerPlayerCn(ath.displayName || ath.fullName, ath.shortName)
        : '进球';
      const minute = String(d?.clock?.displayValue || '');
      goals.push({
        minute,
        playerId,
        playerNameCn,
        teamSide: side,
        isPenalty: Boolean(d?.penaltyKick),
        isOwnGoal: Boolean(d?.ownGoal),
      });
      const minNum = parseMinuteNumber(minute);
      if (minNum > 0 && minNum <= 45 && !minute.startsWith('46')) {
        if (side === 'home') p1HomeGoals += 1;
        else p1AwayGoals += 1;
      }
    }
  }

  const home = normalizeTeamSide(homeComp, state, homeRed);
  const away = normalizeTeamSide(awayComp, state, awayRed);

  // Derive halftime score if past 1st half
  let halftimeScore: string | undefined;
  const homeLs = homeComp?.linescores?.[0]?.value;
  const awayLs = awayComp?.linescores?.[0]?.value;
  if ((state === 'post' || (state === 'in' && period >= 2)) && home.score !== null && away.score !== null) {
    if (homeLs !== undefined && awayLs !== undefined) {
      halftimeScore = `${Number(homeLs)}-${Number(awayLs)}`;
    } else if (details.length > 0 || (home.score === 0 && away.score === 0)) {
      halftimeScore = `${p1HomeGoals}-${p1AwayGoals}`;
    }
  }

  let lastAction: string | undefined;
  let scoringSide: 'home' | 'away' | undefined;
  if (state === 'in' && goals.length > 0) {
    const latestGoal = goals[goals.length - 1];
    const teamCn = latestGoal.teamSide === 'home' ? home.nameCn : away.nameCn;
    const tag = latestGoal.isPenalty ? '点球破门' : latestGoal.isOwnGoal ? '乌龙球' : '破门得分';
    lastAction = `${latestGoal.minute} ${teamCn} · ${latestGoal.playerNameCn}${tag}`;
    scoringSide = latestGoal.teamSide;
  }

  const rawHeadline = Array.isArray(comp.notes) ? comp.notes[0]?.headline : undefined;
  const legNum = comp.leg?.value ? Number(comp.leg.value) : undefined;
  const stageNoteCn = translateSoccerStageNoteCn(rawHeadline, legNum);

  const liveStats = state !== 'pre' ? extractLiveMiniStats(homeComp, awayComp) : undefined;
  const excitement = computeSoccerExcitement(
    state,
    leagueInfo.key,
    home,
    away,
    goals,
    statusName
  );

  return {
    id: String(ev.id),
    leagueKey: leagueInfo.key,
    leagueSlug: leagueInfo.espnSlug,
    leagueNameCn: leagueInfo.nameCn,
    leagueShortCn: leagueInfo.shortCn,
    stageNoteCn,
    startTimeIso: startDate.toISOString(),
    beijingDate,
    beijingTime,
    state,
    statusText: formatSoccerStatusText(
      state,
      statusName,
      shortDetail,
      period,
      displayClock,
      beijingTime
    ),
    period,
    displayClock,
    home,
    away,
    venue: comp.venue?.fullName,
    halftimeScore,
    goals,
    liveStats,
    lastAction,
    scoringSide,
    excitement,
  };
}

// ============================================================
// Cached Upstream Fetchers (1 global request per UTC day!)
// ============================================================
async function fetchUtcDayTargetEvents(
  compactUtcDate: string,
  allowStale = true
): Promise<any[]> {
  const safeCutoffUtc = toCompactDate(shiftDate(getTodayBeijingSoccerDate(), -2));
  const { data } = await apiCache.getOrFetch(
    `espn:soccer:day:v1:${compactUtcDate}`,
    8_000,
    async () => {
      const json = await fetchJson(
        `${ESPN_SOCCER_BASE}/all/scoreboard?dates=${compactUtcDate}&limit=400`
      );
      const allEvents: any[] = Array.isArray(json?.events) ? json.events : [];
      return allEvents.filter((ev) => {
        const m = String(ev?.uid || '').match(/~l:(\d+)/);
        return Boolean(m && TARGET_ESPN_LEAGUE_IDS.has(m[1]));
      });
    },
    {
      staleMs: 120_000,
      allowStale,
      resolvePolicy: (events) => {
        const states = events.map((e: any) =>
          String(
            e?.competitions?.[0]?.status?.type?.state || e?.status?.type?.state || ''
          )
        );
        if (states.includes('in')) {
          return { ttlMs: 8_000, staleMs: 25_000, persist: false };
        }
        const allPost = events.length > 0 && states.every((s) => s === 'post');
        if (compactUtcDate <= safeCutoffUtc && (allPost || events.length === 0)) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (allPost) {
          return { ttlMs: 300_000, staleMs: 1800_000 };
        }
        const now = Date.now();
        let minKickoffDelta = Infinity;
        for (const ev of events) {
          const ms = Date.parse(ev?.date || '');
          if (Number.isFinite(ms) && ms > now) {
            minKickoffDelta = Math.min(minKickoffDelta, ms - now);
          }
        }
        if (minKickoffDelta <= 30 * 60_000) {
          return { ttlMs: 20_000, staleMs: 60_000 };
        }
        return { ttlMs: 300_000, staleMs: 1800_000 };
      },
    }
  );
  return data;
}

async function fetchLeagueDefaultEvents(
  leagueKey: SoccerLeagueKey,
  allowStale = true
): Promise<any[]> {
  const def = SOCCER_LEAGUES[leagueKey];
  const { data } = await apiCache.getOrFetch(
    `espn:soccer:lgdefault:v1:${leagueKey}`,
    60_000,
    async () => {
      const json = await fetchJson(`${ESPN_SOCCER_BASE}/${def.espnSlug}/scoreboard`);
      return Array.isArray(json?.events) ? json.events : [];
    },
    {
      staleMs: 600_000,
      allowStale,
    }
  );
  return data;
}

// ============================================================
// Live Replay Simulation for Football (?debug=1)
// ============================================================
interface SoccerSimState {
  minute: number;
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homePoss: number;
  goals: SoccerGoalSummaryItem[];
  lastAction: string;
  scoringSide?: 'home' | 'away';
  lastTickAt: number;
}

const soccerSimStore = new Map<string, SoccerSimState>();

const SIM_SOCCER_SCORERS = ['前场核心', '边路尖刀', '中路包抄', '禁区抢点'];

function stepSimForSoccerMatch(base: NormalizedSoccerMatch): NormalizedSoccerMatch {
  const now = Date.now();
  let st = soccerSimStore.get(base.id);

  if (!st) {
    const seed = Number(base.id.slice(-4)) || 1024;
    const hInit = base.home.score !== null ? Math.min(2, base.home.score) : seed % 2;
    const aInit = base.away.score !== null ? Math.min(2, base.away.score) : (seed >> 1) % 2;
    st = {
      minute: 62 + (seed % 20),
      homeGoals: hInit,
      awayGoals: aInit,
      homeShots: 9 + (seed % 6),
      awayShots: 7 + ((seed * 3) % 6),
      homePoss: 46 + (seed % 14),
      goals: [...base.goals.slice(0, hInit + aInit)],
      lastAction: `${base.home.nameCn} vs ${base.away.nameCn} 下半场激烈攻防`,
      lastTickAt: now,
    };
    soccerSimStore.set(base.id, st);
  }

  if (now - st.lastTickAt >= 2000) {
    st.lastTickAt = now;
    st.minute += 1;
    if (st.minute > 94) {
      st.minute = 58;
      st.homeGoals = 1;
      st.awayGoals = 1;
      st.goals = st.goals.slice(0, 2);
    }

    const roll = Math.random();
    if (roll < 0.34) {
      const isHome = Math.random() < 0.54;
      const side: 'home' | 'away' = isHome ? 'home' : 'away';
      const club = isHome ? base.home : base.away;
      if (isHome) {
        st.homeGoals += 1;
        st.homeShots += 1;
      } else {
        st.awayGoals += 1;
        st.awayShots += 1;
      }
      const minLabel = st.minute > 90 ? `90'+${st.minute - 90}'` : `${st.minute}'`;
      const scorer =
        SIM_SOCCER_SCORERS[Math.floor(Math.random() * SIM_SOCCER_SCORERS.length)];
      st.goals.push({
        minute: minLabel,
        playerNameCn: scorer,
        teamSide: side,
      });
      st.lastAction = `⚽ GOAL! ${minLabel} ${club.nameCn} · ${scorer}劲射破门！`;
      st.scoringSide = side;
    } else {
      if (Math.random() < 0.5) st.homeShots += 1;
      else st.awayShots += 1;
      st.scoringSide = undefined;
      const club = Math.random() < 0.5 ? base.home.nameCn : base.away.nameCn;
      st.lastAction = `${st.minute}' ${club} 禁区前沿极具威胁射门`;
    }
  }

  const clockLabel = st.minute > 90 ? `90'+${st.minute - 90}'` : `${st.minute}'`;
  return {
    ...base,
    state: 'in',
    period: 2,
    displayClock: clockLabel,
    statusText: `下半场 ${clockLabel}`,
    home: {
      ...base.home,
      score: st.homeGoals,
      winner: false,
    },
    away: {
      ...base.away,
      score: st.awayGoals,
      winner: false,
    },
    goals: [...st.goals],
    liveStats: {
      homePossession: st.homePoss,
      awayPossession: 100 - st.homePoss,
      homeShots: st.homeShots,
      awayShots: st.awayShots,
      homeShotsOnTarget: Math.max(st.homeGoals, Math.round(st.homeShots * 0.42)),
      awayShotsOnTarget: Math.max(st.awayGoals, Math.round(st.awayShots * 0.4)),
    },
    lastAction: st.lastAction,
    scoringSide: st.scoringSide,
    isSimulated: true,
  };
}

function sortSoccerMatches(list: NormalizedSoccerMatch[]): NormalizedSoccerMatch[] {
  const stateOrder: Record<SoccerGameState, number> = { in: 0, pre: 1, post: 2 };
  return [...list].sort((a, b) => {
    if (stateOrder[a.state] !== stateOrder[b.state]) {
      return stateOrder[a.state] - stateOrder[b.state];
    }
    const timeCmp = a.startTimeIso.localeCompare(b.startTimeIso);
    if (timeCmp !== 0) return timeCmp;
    return (
      (LEAGUE_SORT_RANK[a.leagueKey] ?? 9) - (LEAGUE_SORT_RANK[b.leagueKey] ?? 9)
    );
  });
}

// ============================================================
// Public Scoreboard & Upcoming Functions
// ============================================================
export async function getSoccerScoreboardByBeijingDate(
  beijingDate: string,
  league: SoccerLeagueFilter = 'all',
  simulate = false,
  opts?: { allowStale?: boolean }
): Promise<SoccerScoreboardResponse> {
  const allowStale = opts?.allowStale ?? true;
  const prevUtc = toCompactDate(shiftDate(beijingDate, -1));
  const sameUtc = toCompactDate(beijingDate);

  const [prevEvents, sameEvents] = await Promise.all([
    fetchUtcDayTargetEvents(prevUtc, allowStale),
    fetchUtcDayTargetEvents(sameUtc, allowStale),
  ]);

  const dedup = new Map<string, any>();
  for (const ev of [...prevEvents, ...sameEvents]) {
    if (ev?.id) dedup.set(String(ev.id), ev);
  }

  let matches = Array.from(dedup.values())
    .map((ev) => normalizeSoccerEvent(ev))
    .filter((m): m is NormalizedSoccerMatch => Boolean(m && m.beijingDate === beijingDate))
    .filter((m) => (league === 'all' ? true : m.leagueKey === league));

  matches = sortSoccerMatches(matches);

  if (simulate && matches.length > 0) {
    matches = matches.map((m, idx) => (idx < 3 ? stepSimForSoccerMatch(m) : m));
  }

  const liveCount = matches.filter((m) => m.state === 'in').length;
  const safeCutoff = shiftDate(getTodayBeijingSoccerDate(), -2);
  const allPost = matches.length > 0 && matches.every((m) => m.state === 'post');
  const immutable =
    !simulate && beijingDate <= safeCutoff && (allPost || matches.length === 0);

  return {
    date: beijingDate,
    league,
    fetchedAt: new Date().toISOString(),
    immutable,
    liveCount,
    matches,
  };
}

export async function getSoccerUpcoming(
  league: SoccerLeagueFilter = 'all',
  simulate = false,
  opts?: { allowStale?: boolean }
): Promise<SoccerUpcomingResponse> {
  const allowStale = opts?.allowStale ?? true;
  const todayBeijing = getTodayBeijingSoccerDate();

  // Scan -2 to +6 UTC days (9 days, cached globally in L1/L2) to cover live, upcoming & recent completed
  const utcDays: string[] = [];
  for (let offset = -2; offset <= 6; offset++) {
    utcDays.push(toCompactDate(shiftDate(todayBeijing, offset)));
  }

  const dayBatches = await Promise.all(
    utcDays.map((d) => fetchUtcDayTargetEvents(d, allowStale))
  );

  const dedup = new Map<string, NormalizedSoccerMatch>();
  for (const batch of dayBatches) {
    for (const ev of batch) {
      if (!ev?.id || dedup.has(String(ev.id))) continue;
      const norm = normalizeSoccerEvent(ev);
      if (!norm) continue;
      if (league !== 'all' && norm.leagueKey !== league) continue;
      dedup.set(norm.id, norm);
    }
  }

  // Fallback for tournament leagues (e.g. UCL between bi-weekly matchdays):
  // merge ESPN's default active/nearest matchday scoreboard for that competition!
  const hasActiveOrUpcoming = Array.from(dedup.values()).some(
    (m) => m.state === 'in' || m.state === 'pre'
  );
  if (league !== 'all' && (!hasActiveOrUpcoming || dedup.size === 0)) {
    try {
      const defEvents = await fetchLeagueDefaultEvents(league, allowStale);
      const slug = SOCCER_LEAGUES[league].espnSlug;
      for (const ev of defEvents) {
        if (!ev?.id || dedup.has(String(ev.id))) continue;
        const norm = normalizeSoccerEvent(ev, slug);
        if (norm) dedup.set(norm.id, norm);
      }
    } catch {
      // Ignore fallback error
    }
  }

  const allMatches = Array.from(dedup.values());
  let liveMatches = sortSoccerMatches(allMatches.filter((m) => m.state === 'in'));
  let preMatches = sortSoccerMatches(
    allMatches.filter((m) => m.state === 'pre' && m.beijingDate >= todayBeijing)
  );
  const postMatches = allMatches
    .filter((m) => m.state === 'post')
    .sort((a, b) => b.startTimeIso.localeCompare(a.startTimeIso));

  if (simulate) {
    const simPool = liveMatches.length > 0 ? liveMatches : preMatches.slice(0, 3);
    const simIds = new Set(simPool.slice(0, 3).map((m) => m.id));
    const stepped = simPool.slice(0, 3).map((m) => stepSimForSoccerMatch(m));
    liveMatches = [
      ...stepped,
      ...liveMatches.filter((m) => !simIds.has(m.id)),
    ];
    preMatches = preMatches.filter((m) => !simIds.has(m.id));
  }

  const groupMap = new Map<string, NormalizedSoccerMatch[]>();
  for (const m of preMatches) {
    const list = groupMap.get(m.beijingDate) || [];
    list.push(m);
    groupMap.set(m.beijingDate, list);
  }

  const upcomingGroups: SoccerUpcomingDateGroup[] = Array.from(groupMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, matches]) => ({ date, matches }));

  // Latest completed matchday summary for instant upward history / tournament recap
  let recentCompletedDate: string | null = null;
  let recentCompletedMatches: NormalizedSoccerMatch[] = [];
  if (postMatches.length > 0) {
    recentCompletedDate = postMatches[0].beijingDate;
    recentCompletedMatches = sortSoccerMatches(
      postMatches.filter((m) => m.beijingDate === recentCompletedDate)
    );
  }

  return {
    todayBeijing,
    league,
    fetchedAt: new Date().toISOString(),
    liveCount: liveMatches.length,
    totalUpcoming: preMatches.length,
    liveMatches,
    upcomingGroups,
    recentCompletedDate,
    recentCompletedCount: recentCompletedMatches.length,
    recentCompletedMatches,
  };
}

// ============================================================
// Match Detail (Pitch Lineups, Key Events Timeline, Stats, Form)
// ============================================================
function parseRosterSide(rawRosterObj: any): SoccerTeamLineup {
  const formation = String(rawRosterObj?.formation || '');
  const list: any[] = Array.isArray(rawRosterObj?.roster) ? rawRosterObj.roster : [];

  const getStatNum = (stats: any[], name: string): number => {
    if (!Array.isArray(stats)) return 0;
    const hit = stats.find((s) => s?.name === name);
    return hit ? Number(hit.value ?? hit.displayValue ?? 0) || 0 : 0;
  };

  const parsed: SoccerLineupPlayer[] = list.map((item, idx) => {
    const ath = item?.athlete || {};
    const pos = resolvePositionInfo(
      item?.position?.abbreviation,
      item?.position?.displayName || item?.position?.name
    );
    const stats: any[] = Array.isArray(item?.stats) ? item.stats : [];
    const place = Number(item?.formationPlace || 0) || idx + 1;
    const headshot =
      typeof ath.headshot === 'string'
        ? ath.headshot
        : ath.headshot?.href || undefined;

    return {
      id: String(ath.id || `p-${idx}`),
      name: ath.displayName || ath.fullName || '',
      nameCn: resolveSoccerPlayerCn(ath.displayName || ath.fullName, ath.shortName),
      jersey: String(item?.jersey || ath.jersey || ''),
      positionCode: pos.code,
      positionCn: pos.labelCn,
      starter: Boolean(item?.starter),
      formationPlace: place,
      subbedIn: Boolean(item?.subbedIn),
      subbedOut: Boolean(item?.subbedOut),
      goals: getStatNum(stats, 'totalGoals'),
      assists: getStatNum(stats, 'goalAssists'),
      yellowCards: getStatNum(stats, 'yellowCards'),
      redCards: getStatNum(stats, 'redCards'),
      shots: getStatNum(stats, 'totalShots'),
      shotsOnTarget: getStatNum(stats, 'shotsOnTarget'),
      saves: getStatNum(stats, 'saves'),
      headshot,
    };
  });

  const starters = parsed
    .filter((p) => p.starter)
    .sort((a, b) => a.formationPlace - b.formationPlace);
  const bench = parsed.filter((p) => !p.starter);

  return { formation, starters, bench };
}

function parseKeyEvents(
  rawEvents: any[],
  homeId: string,
  awayId: string
): SoccerKeyEventItem[] {
  if (!Array.isArray(rawEvents)) return [];
  const out: SoccerKeyEventItem[] = [];

  for (let i = 0; i < rawEvents.length; i++) {
    const ev = rawEvents[i];
    const rawType = String(ev?.type?.type || ev?.type?.text || '').toLowerCase();
    const typeText = String(ev?.type?.text || '');
    const text = String(ev?.text || '');
    const clock = String(ev?.clock?.displayValue || '');
    const period = Number(ev?.period?.number || 1);
    const isShootout = Boolean(ev?.shootout);

    // Skip noisy injury delay start/end entries
    if (rawType.includes('delay') || rawType === 'kickoff' || rawType === 'start-2nd-half') {
      continue;
    }

    const tId = String(ev?.team?.id || '');
    const teamSide: 'home' | 'away' | undefined =
      tId === homeId ? 'home' : tId === awayId ? 'away' : undefined;

    const p0 = ev?.participants?.[0]?.athlete;
    const p1 = ev?.participants?.[1]?.athlete;
    const primaryPlayerId = p0?.id ? String(p0.id) : undefined;
    const secondaryPlayerId = p1?.id ? String(p1.id) : undefined;
    const primaryCn = p0
      ? resolveSoccerPlayerCn(p0.displayName || p0.fullName, p0.shortName)
      : undefined;
    const secondaryCn = p1
      ? resolveSoccerPlayerCn(p1.displayName || p1.fullName, p1.shortName)
      : undefined;

    let kind: SoccerKeyEventKind | null = null;
    let detailCn = '';

    if (ev?.scoringPlay || rawType.startsWith('goal') || rawType.includes('penalty---scored')) {
      if (/own\s*goal/i.test(typeText) || /own\s*goal/i.test(text)) {
        kind = 'own_goal';
        detailCn = `${primaryCn || '球员'} 不慎自摆乌龙`;
      } else if (/penalty/i.test(typeText) || /converts the penalty/i.test(text)) {
        kind = 'penalty_goal';
        detailCn = isShootout
          ? `${primaryCn || '主罚球员'} 点球大战命中`
          : `${primaryCn || '主罚球员'} 点球稳稳命中`;
      } else {
        kind = 'goal';
        const shotFlavor = /header/i.test(text + typeText)
          ? '头球破门'
          : /free kick/i.test(text + typeText)
          ? '任意球直接破门'
          : /volley/i.test(text + typeText)
          ? '凌空抽射破门'
          : /outside the box/i.test(text)
          ? '禁区外远射世界波'
          : '破门得分';
        detailCn = secondaryCn
          ? `${primaryCn || '球员'} ${shotFlavor}（助攻：${secondaryCn}）`
          : `${primaryCn || '球员'} ${shotFlavor}`;
      }
    } else if (/penalty.*(miss|save)/i.test(rawType + ' ' + typeText + ' ' + text)) {
      kind = 'penalty_miss';
      detailCn = isShootout
        ? `${primaryCn || '球员'} 点球大战罚失`
        : `${primaryCn || '球员'} 点球未进`;
    } else if (rawType.includes('red-card') || /red card|second yellow/i.test(typeText)) {
      kind = 'red_card';
      detailCn = /second yellow/i.test(typeText + ' ' + text)
        ? `${primaryCn || '球员'} 两黄变一红被罚出场`
        : `${primaryCn || '球员'} 直红被罚出场`;
    } else if (rawType.includes('yellow-card') || /yellow card/i.test(typeText)) {
      kind = 'yellow_card';
      detailCn = `${primaryCn || '球员'} 黄牌警告`;
    } else if (rawType.includes('substitution') || /substitution/i.test(typeText)) {
      kind = 'substitution';
      detailCn =
        primaryCn && secondaryCn
          ? `换上 ${primaryCn}，换下 ${secondaryCn}`
          : `${primaryCn || '替补球员'} 替补登场`;
    } else if (/var/i.test(rawType + ' ' + typeText)) {
      kind = 'var';
      detailCn = 'VAR 视频助理裁判介入核查';
    } else if (
      rawType === 'halftime' ||
      rawType === 'end-regular-time' ||
      rawType === 'fulltime' ||
      /half ends|second half ends|match ends/i.test(text)
    ) {
      kind = 'period';
      detailCn =
        period === 1
          ? '上半场比赛结束'
          : period === 2
          ? '下半场常规时间结束'
          : '全场比赛结束';
    }

    if (!kind) continue;

    out.push({
      id: String(ev?.id || `ev-${i}`),
      kind,
      clock: clock || (period === 1 ? "45'" : "90'"),
      period,
      teamSide,
      teamId: tId || undefined,
      primaryPlayerId,
      primaryPlayerCn: primaryCn,
      secondaryPlayerId,
      secondaryPlayerCn: secondaryCn,
      detailCn,
      isScoring: Boolean(ev?.scoringPlay),
      isShootout,
    });
  }

  return out;
}

function parseComparisonStats(
  boxscoreTeams: any[],
  homeId: string,
  awayId: string
): SoccerComparisonStat[] {
  if (!Array.isArray(boxscoreTeams) || boxscoreTeams.length < 2) return [];
  const homeObj =
    boxscoreTeams.find((t) => String(t?.team?.id) === homeId) || boxscoreTeams[0];
  const awayObj =
    boxscoreTeams.find((t) => String(t?.team?.id) === awayId) || boxscoreTeams[1];

  const hMap = new Map<string, string>();
  const aMap = new Map<string, string>();
  for (const s of homeObj?.statistics || []) {
    if (s?.name) hMap.set(s.name, String(s.displayValue ?? s.value ?? '0'));
  }
  for (const s of awayObj?.statistics || []) {
    if (s?.name) aMap.set(s.name, String(s.displayValue ?? s.value ?? '0'));
  }

  const defs: {
    key: string;
    labelCn: string;
    isPct?: boolean;
    ratioPct?: boolean;
    higherIsBetter?: boolean;
  }[] = [
    { key: 'possessionPct', labelCn: '控球率', isPct: true, higherIsBetter: true },
    { key: 'totalShots', labelCn: '总射门', higherIsBetter: true },
    { key: 'shotsOnTarget', labelCn: '射正球门', higherIsBetter: true },
    { key: 'wonCorners', labelCn: '角球', higherIsBetter: true },
    { key: 'totalPasses', labelCn: '总传球数', higherIsBetter: true },
    { key: 'passPct', labelCn: '传球成功率', ratioPct: true, higherIsBetter: true },
    { key: 'saves', labelCn: '门将扑救', higherIsBetter: true },
    { key: 'totalTackles', labelCn: '抢断', higherIsBetter: true },
    { key: 'interceptions', labelCn: '拦截', higherIsBetter: true },
    { key: 'totalClearance', labelCn: '解围', higherIsBetter: true },
    { key: 'offsides', labelCn: '越位', higherIsBetter: false },
    { key: 'foulsCommitted', labelCn: '犯规', higherIsBetter: false },
    { key: 'yellowCards', labelCn: '黄牌', higherIsBetter: false },
    { key: 'redCards', labelCn: '红牌', higherIsBetter: false },
  ];

  const out: SoccerComparisonStat[] = [];
  for (const d of defs) {
    if (!hMap.has(d.key) && !aMap.has(d.key)) continue;
    let hNum = parseFloat(hMap.get(d.key) || '0') || 0;
    let aNum = parseFloat(aMap.get(d.key) || '0') || 0;
    let hDisp = String(hMap.get(d.key) || '0');
    let aDisp = String(aMap.get(d.key) || '0');

    if (d.ratioPct) {
      if (hNum <= 1.001 && aNum <= 1.001 && (hNum > 0 || aNum > 0)) {
        hNum = Math.round(hNum * 100);
        aNum = Math.round(aNum * 100);
      } else {
        hNum = Math.round(hNum);
        aNum = Math.round(aNum);
      }
      hDisp = `${hNum}%`;
      aDisp = `${aNum}%`;
    } else if (d.isPct) {
      hDisp = `${hNum.toFixed(1).replace(/\.0$/, '')}%`;
      aDisp = `${aNum.toFixed(1).replace(/\.0$/, '')}%`;
    }

    out.push({
      key: d.key,
      labelCn: d.labelCn,
      homeDisplay: hDisp,
      awayDisplay: aDisp,
      homeVal: hNum,
      awayVal: aNum,
      higherIsBetter: d.higherIsBetter ?? true,
    });
  }
  return out;
}

function parseRecentFormList(rawTeamFormObj: any): SoccerRecentFormMatch[] {
  const events: any[] = Array.isArray(rawTeamFormObj?.events)
    ? rawTeamFormObj.events
    : [];
  const teamId = String(rawTeamFormObj?.team?.id || '');

  return events.slice(0, 5).map((ev, i) => {
    const opp = ev?.opponent || {};
    const oppId = String(opp.id || '');
    const oppMeta = resolveSoccerClubMeta(
      oppId,
      opp.displayName || '',
      opp.shortDisplayName || '',
      opp.abbreviation || ''
    );
    const dt = ev?.gameDate ? new Date(ev.gameDate) : new Date();
    const beijingDate = Number.isNaN(dt.getTime())
      ? ''
      : SHANGHAI_DATE_FMT.format(dt);
    const isHome = String(ev?.homeTeamId || '') === teamId || ev?.atVs === 'vs';
    const hScore = ev?.homeTeamScore ?? '';
    const aScore = ev?.awayTeamScore ?? '';
    const scoreText =
      hScore !== '' && aScore !== '' ? `${hScore}-${aScore}` : String(ev?.score || '—');
    const rawRes = String(ev?.gameResult || 'D').toUpperCase();
    const result: 'W' | 'D' | 'L' =
      rawRes === 'W' ? 'W' : rawRes === 'L' ? 'L' : 'D';

    return {
      id: String(ev?.id || `form-${i}`),
      beijingDate,
      competitionCn: translateCompetitionNameCn(
        ev?.leagueName || ev?.competitionName || ''
      ),
      isHome,
      opponentId: oppId,
      opponentNameCn: oppMeta.nameCn,
      opponentLogo:
        opp.logo ||
        opp.logos?.[0]?.href ||
        ev?.opponentLogo ||
        (oppId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${oppId}.png` : ''),
      scoreText,
      result,
    };
  });
}

export async function getSoccerMatchDetail(
  eventId: string,
  simulate = false,
  opts?: { allowStale?: boolean }
): Promise<SoccerMatchDetailResponse> {
  const allowStale = opts?.allowStale ?? true;
  const { data } = await apiCache.getOrFetch(
    `soccer:detail:v2:${eventId}`,
    12_000,
    async () => {
      const sum = await fetchJson(`${ESPN_SOCCER_BASE}/all/summary?event=${eventId}`);
      const headerComp = sum?.header?.competitions?.[0];
      const headerEv = {
        id: eventId,
        uid: sum?.header?.uid,
        date: headerComp?.date || sum?.header?.season?.startDate || new Date().toISOString(),
        league: sum?.header?.league,
        season: sum?.header?.season,
        competitions: headerComp ? [headerComp] : [],
        status: headerComp?.status,
      };

      const baseMatch =
        normalizeSoccerEvent(headerEv, sum?.header?.league?.slug) ||
        ({
          id: eventId,
          leagueKey: 'ucl',
          leagueSlug: 'uefa.champions',
          leagueNameCn: '欧洲足球赛事',
          leagueShortCn: '足球',
          startTimeIso: new Date().toISOString(),
          beijingDate: getTodayBeijingSoccerDate(),
          beijingTime: '00:00',
          state: 'pre',
          statusText: '加载中',
          period: 0,
          displayClock: '',
          home: {
            id: '0',
            abbr: 'HOM',
            nameCn: '主队',
            fullNameCn: '主队',
            nameEn: 'Home',
            logo: '',
            color: '#3b82f6',
            record: '',
            score: null,
            winner: false,
            redCards: 0,
          },
          away: {
            id: '1',
            abbr: 'AWY',
            nameCn: '客队',
            fullNameCn: '客队',
            nameEn: 'Away',
            logo: '',
            color: '#ef4444',
            record: '',
            score: null,
            winner: false,
            redCards: 0,
          },
          goals: [],
        } satisfies NormalizedSoccerMatch);

      const rosters: any[] = Array.isArray(sum?.rosters) ? sum.rosters : [];
      const homeRosterObj =
        rosters.find((r) => r?.homeAway === 'home' || String(r?.team?.id) === baseMatch.home.id) ||
        rosters[0];
      const awayRosterObj =
        rosters.find((r) => r?.homeAway === 'away' || String(r?.team?.id) === baseMatch.away.id) ||
        rosters[1];

      const homeLineup = parseRosterSide(homeRosterObj);
      const awayLineup = parseRosterSide(awayRosterObj);

      const events = parseKeyEvents(
        sum?.keyEvents || [],
        baseMatch.home.id,
        baseMatch.away.id
      );

      // Enrich match goals from keyEvents if header details were omitted
      if (baseMatch.goals.length === 0 && events.length > 0) {
        for (const ke of events) {
          if (
            ke.isScoring &&
            !ke.isShootout &&
            (ke.teamSide === 'home' || ke.teamSide === 'away')
          ) {
            baseMatch.goals.push({
              minute: ke.clock,
              playerId: ke.primaryPlayerId,
              playerNameCn: ke.primaryPlayerCn || '进球',
              teamSide: ke.teamSide,
              isPenalty: ke.kind === 'penalty_goal',
              isOwnGoal: ke.kind === 'own_goal',
            });
          }
        }
      }

      const stats = parseComparisonStats(
        sum?.boxscore?.teams || [],
        baseMatch.home.id,
        baseMatch.away.id
      );

      const lastFiveArr: any[] = Array.isArray(sum?.lastFiveGames)
        ? sum.lastFiveGames
        : [];
      const homeFormRaw =
        lastFiveArr.find((f) => String(f?.team?.id) === baseMatch.home.id) ||
        lastFiveArr[0];
      const awayFormRaw =
        lastFiveArr.find((f) => String(f?.team?.id) === baseMatch.away.id) ||
        lastFiveArr[1];

      const homeRecent = homeFormRaw ? parseRecentFormList(homeFormRaw) : [];
      const awayRecent = awayFormRaw ? parseRecentFormList(awayFormRaw) : [];

      const h2hRaw = sum?.headToHeadGames?.[0];
      const h2h = h2hRaw ? parseRecentFormList(h2hRaw) : [];

      const venue = sum?.gameInfo?.venue;
      const venueCity = [venue?.address?.city, resolveCountryCn(venue?.address?.country)]
        .filter(Boolean)
        .join(' · ');
      const attendance = Number(sum?.gameInfo?.attendance || 0) || undefined;
      const referee = sum?.gameInfo?.officials?.[0]?.displayName || undefined;

      if (!baseMatch.venue && venue?.fullName) {
        baseMatch.venue = venue.fullName;
      }

      const rawComm: any[] = Array.isArray(sum?.commentary) ? sum.commentary : [];
      const commentary: SoccerCommentaryItem[] = rawComm
        .filter((c) => c?.text)
        .slice(-72)
        .reverse()
        .map((c, idx) => ({
          sequence: Number(c?.sequence ?? idx),
          clock: String(c?.time?.displayValue || ''),
          text: String(c.text),
        }));

      return {
        match: baseMatch,
        homeLineup,
        awayLineup,
        events,
        stats,
        homeRecent,
        awayRecent,
        h2h,
        venueCity: venueCity || undefined,
        attendance,
        referee,
        commentary,
        fetchedAt: new Date().toISOString(),
      } satisfies SoccerMatchDetailResponse;
    },
    {
      staleMs: 120_000,
      allowStale,
      resolvePolicy: (detail) => {
        if (detail.match.state === 'in') {
          return { ttlMs: 8_000, staleMs: 25_000, persist: false };
        }
        if (detail.match.state === 'post') {
          const kickMs = Date.parse(detail.match.startTimeIso);
          if (Number.isFinite(kickMs) && Date.now() - kickMs > 8 * 3600_000) {
            return { immutable: true, ttlMs: 86_400_000 };
          }
          return { ttlMs: 300_000, staleMs: 1800_000 };
        }
        return { ttlMs: 120_000, staleMs: 600_000 };
      },
    }
  );

  if (simulate) {
    return {
      ...data,
      match: stepSimForSoccerMatch(data.match),
      fetchedAt: new Date().toISOString(),
    };
  }
  return data;
}

// ============================================================
// Standings & Golden Boot / Playmakers Leaders
// ============================================================
function parseLeaderList(rawLeaders: any[]): SoccerLeaderRow[] {
  if (!Array.isArray(rawLeaders)) return [];
  return rawLeaders.slice(0, 20).map((item, idx) => {
    const ath = item?.athlete || {};
    const team = ath?.team || item?.team || {};
    const teamId = String(team.id || '');
    const clubMeta = resolveSoccerClubMeta(
      teamId,
      team.displayName || team.name || '',
      team.shortDisplayName || '',
      team.abbreviation || '',
      team.color || ''
    );
    const statsArr: any[] = Array.isArray(ath?.statistics) ? ath.statistics : [];
    const getStat = (n: string) =>
      Number(statsArr.find((s) => s?.name === n)?.value ?? 0) || 0;

    const app = getStat('appearances');
    const goals = getStat('totalGoals');
    const assists = getStat('goalAssists');

    return {
      rank: idx + 1,
      playerId: String(ath.id || `ldr-${idx}`),
      name: ath.displayName || '',
      nameCn: resolveSoccerPlayerCn(ath.displayName, ath.shortName),
      jersey: ath.jersey ? String(ath.jersey) : undefined,
      teamId,
      teamAbbr: clubMeta.abbr,
      teamNameCn: clubMeta.nameCn,
      teamLogo:
        team.logo ||
        team.logos?.[0]?.href ||
        (teamId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${teamId}.png` : ''),
      teamColor: clubMeta.color,
      appearances: app,
      goals,
      assists,
      value: Number(item?.value ?? 0) || 0,
    };
  });
}

export async function getSoccerStandings(
  leagueKey: SoccerLeagueKey = 'ucl'
): Promise<SoccerStandingsResponse> {
  const validKey: SoccerLeagueKey = SOCCER_LEAGUE_ORDER.includes(leagueKey)
    ? leagueKey
    : 'ucl';
  const def = SOCCER_LEAGUES[validKey];

  const { data } = await apiCache.getOrFetch(
    `soccer:standings:v1:${validKey}`,
    300_000,
    async () => {
      const [standingsRaw, statsRaw] = await Promise.all([
        fetchJson(`${ESPN_SOCCER_V2_BASE}/${def.espnSlug}/standings`),
        fetchJson(`${ESPN_SOCCER_BASE}/${def.espnSlug}/statistics`).catch(() => null),
      ]);

      const child = standingsRaw?.children?.[0];
      const entries: any[] =
        child?.standings?.entries || standingsRaw?.standings?.entries || [];
      const seasonLabel =
        standingsRaw?.seasons?.[0]?.displayName ||
        child?.standings?.seasonDisplayName ||
        '2026-27 赛季';

      const rows: SoccerStandingRow[] = entries.map((entry, idx) => {
        const team = entry?.team || {};
        const teamId = String(team.id || '');
        const meta = resolveSoccerClubMeta(
          teamId,
          team.displayName || '',
          team.shortDisplayName || '',
          team.abbreviation || '',
          team.color || ''
        );

        const stats: any[] = Array.isArray(entry?.stats) ? entry.stats : [];
        const getNum = (name: string) =>
          Number(stats.find((s) => s?.name === name)?.value ?? 0) || 0;

        const rank = getNum('rank') || idx + 1;
        const gd = getNum('pointDifferential');
        const gdDisp =
          stats.find((s) => s?.name === 'pointDifferential')?.displayValue ||
          (gd > 0 ? `+${gd}` : String(gd));

        const zone = resolveStandingZone(validKey, rank, entry?.note?.description);

        return {
          rank,
          team: {
            id: teamId,
            abbr: meta.abbr,
            nameCn: meta.nameCn,
            fullNameCn: meta.fullNameCn,
            nameEn: team.displayName || meta.abbr,
            logo:
              team.logos?.[0]?.href ||
              team.logo ||
              (teamId
                ? `https://a.espncdn.com/i/teamlogos/soccer/500/${teamId}.png`
                : ''),
            color: meta.color,
          },
          played: getNum('gamesPlayed'),
          wins: getNum('wins'),
          draws: getNum('ties'),
          losses: getNum('losses'),
          goalsFor: getNum('pointsFor'),
          goalsAgainst: getNum('pointsAgainst'),
          goalDiff: gd,
          goalDiffDisplay: String(gdDisp),
          points: getNum('points'),
          zone,
        };
      });

      rows.sort((a, b) => a.rank - b.rank);

      const statGroups: any[] = Array.isArray(statsRaw?.stats) ? statsRaw.stats : [];
      const goalsGroup = statGroups.find((g) => g?.name === 'goalsLeaders');
      const assistsGroup = statGroups.find((g) => g?.name === 'assistsLeaders');

      return {
        leagueKey: validKey,
        leagueNameCn: def.nameCn,
        seasonLabel,
        fetchedAt: new Date().toISOString(),
        rows,
        scorers: parseLeaderList(goalsGroup?.leaders || []),
        assists: parseLeaderList(assistsGroup?.leaders || []),
      } satisfies SoccerStandingsResponse;
    },
    1800_000
  );

  return data;
}

// ============================================================
// Club Hub (All-Competition Fixtures + Full Squad Roster)
// ============================================================
export async function getSoccerTeamHub(teamId: string): Promise<SoccerTeamHubResponse> {
  const cleanId = String(teamId || '').trim();
  if (!/^\d+$/.test(cleanId)) {
    throw new Error('Invalid soccer club ID');
  }

  const { data } = await apiCache.getOrFetch(
    `soccer:team:hub:v2:${cleanId}`,
    300_000,
    async () => {
      const [resultsJson, fixturesJson, rosterJson] = await Promise.all([
        fetchJson(`${ESPN_SOCCER_BASE}/all/teams/${cleanId}/schedule`),
        fetchJson(
          `${ESPN_SOCCER_BASE}/all/teams/${cleanId}/schedule?fixture=true`
        ).catch(() => null),
        fetchJson(`${ESPN_SOCCER_BASE}/all/teams/${cleanId}?enable=roster`).catch(
          () => null
        ),
      ]);

      const rawTeam =
        rosterJson?.team || fixturesJson?.team || resultsJson?.team || {};
      const clubMeta = resolveSoccerClubMeta(
        cleanId,
        rawTeam.displayName || rawTeam.name || '',
        rawTeam.shortDisplayName || '',
        rawTeam.abbreviation || '',
        rawTeam.color || ''
      );

      const defLgInfo = resolveLeagueByUidOrSlug(
        rawTeam.defaultLeague?.uid,
        rawTeam.defaultLeague?.slug,
        rawTeam.defaultLeague?.name
      );

      const mergedMap = new Map<string, any>();
      for (const ev of [
        ...(Array.isArray(resultsJson?.events) ? resultsJson.events : []),
        ...(Array.isArray(fixturesJson?.events) ? fixturesJson.events : []),
      ]) {
        if (ev?.id) mergedMap.set(String(ev.id), ev);
      }

      const scheduleItems: (SoccerTeamScheduleItem & { _iso: string })[] = [];

      for (const ev of mergedMap.values()) {
        const comp = ev?.competitions?.[0];
        if (!comp) continue;
        const dt = new Date(ev.date || comp.date);
        if (Number.isNaN(dt.getTime())) continue;

        const beijingDate = SHANGHAI_DATE_FMT.format(dt);
        const beijingTime = SHANGHAI_TIME_FMT.format(dt);
        const statusObj = comp.status || ev.status || {};
        const statusType = statusObj.type || {};
        const rawState = String(statusType.state || 'pre');
        const state: SoccerGameState =
          rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';

        const competitors: any[] = Array.isArray(comp.competitors)
          ? comp.competitors
          : [];
        const selfComp = competitors.find(
          (c) => String(c?.team?.id || c?.id) === cleanId
        );
        const oppComp = competitors.find(
          (c) => String(c?.team?.id || c?.id) !== cleanId
        );
        if (!selfComp || !oppComp) continue;

        const oppTeam = oppComp.team || {};
        const oppId = String(oppTeam.id || oppComp.id || '');
        const oppMeta = resolveSoccerClubMeta(
          oppId,
          oppTeam.displayName || '',
          oppTeam.shortDisplayName || '',
          oppTeam.abbreviation || ''
        );

        const parseSc = (c: any): number | null => {
          if (state === 'pre') return null;
          const v =
            typeof c?.score === 'object'
              ? c?.score?.value ?? c?.score?.displayValue
              : c?.score;
          return v !== undefined && v !== null && v !== '' ? Number(v) : null;
        };

        const teamScore = parseSc(selfComp);
        const oppScore = parseSc(oppComp);
        let result: 'W' | 'D' | 'L' | null = null;
        if (state === 'post' && teamScore !== null && oppScore !== null) {
          result = teamScore > oppScore ? 'W' : teamScore < oppScore ? 'L' : 'D';
        }

        const lgInfo = resolveLeagueByUidOrSlug(
          ev.uid || comp.uid,
          ev.league?.slug || comp.league?.slug,
          ev.league?.name || ev.seasonType?.name
        );

        scheduleItems.push({
          _iso: dt.toISOString(),
          id: String(ev.id),
          beijingDate,
          beijingTime,
          competitionCn: lgInfo.shortCn,
          leagueKey: lgInfo.key,
          isHome: selfComp.homeAway === 'home',
          opponentId: oppId,
          opponentNameCn: oppMeta.nameCn,
          opponentLogo:
            oppTeam.logos?.[0]?.href ||
            oppTeam.logo ||
            (oppId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${oppId}.png` : ''),
          state,
          statusText: formatSoccerStatusText(
            state,
            String(statusType.name || ''),
            String(statusType.shortDetail || ''),
            Number(statusObj.period || 0),
            String(statusObj.displayClock || ''),
            beijingTime
          ),
          teamScore,
          oppScore,
          result,
        });
      }

      const stripIso = ({ _iso: _, ...rest }: SoccerTeamScheduleItem & { _iso: string }) =>
        rest;

      const recentResults = scheduleItems
        .filter((x) => x.state === 'post')
        .sort((a, b) => b._iso.localeCompare(a._iso))
        .slice(0, 10)
        .map(stripIso);
      const upcomingFixtures = scheduleItems
        .filter((x) => x.state !== 'post')
        .sort((a, b) => a._iso.localeCompare(b._iso))
        .slice(0, 10)
        .map(stripIso);

      const rawAthletes: any[] = Array.isArray(rawTeam?.athletes)
        ? rawTeam.athletes
        : [];
      const groupOrder: Record<'GK' | 'DEF' | 'MID' | 'FWD', number> = {
        GK: 0,
        DEF: 1,
        MID: 2,
        FWD: 3,
      };

      const squad: SoccerTeamSquadMember[] = rawAthletes
        .filter((a) => a?.active !== false)
        .map((a, idx) => {
          const pos = resolvePositionInfo(
            a?.position?.abbreviation,
            a?.position?.displayName || a?.position?.name
          );
          const heightInches = Number(a?.height || 0);
          const heightCm =
            heightInches > 40 ? Math.round(heightInches * 2.54) : undefined;
          return {
            id: String(a.id || `sq-${idx}`),
            name: a.displayName || a.fullName || '',
            nameCn: resolveSoccerPlayerCn(a.displayName || a.fullName, a.shortName),
            jersey: String(a.jersey || ''),
            positionGroup: pos.group,
            positionCn: pos.labelCn,
            age: Number(a.age || 0) || undefined,
            heightCm,
            nationalityCn: resolveCountryCn(a.citizenship || a.flag?.alt),
            flagLogo: a.flag?.href || undefined,
            headshot:
              typeof a.headshot === 'string'
                ? a.headshot
                : a.headshot?.href || undefined,
          };
        })
        .sort((a, b) => {
          if (groupOrder[a.positionGroup] !== groupOrder[b.positionGroup]) {
            return groupOrder[a.positionGroup] - groupOrder[b.positionGroup];
          }
          return (Number(a.jersey) || 99) - (Number(b.jersey) || 99);
        });

      return {
        team: {
          id: cleanId,
          abbr: clubMeta.abbr,
          nameCn: clubMeta.nameCn,
          fullNameCn: clubMeta.fullNameCn,
          nameEn: rawTeam.displayName || clubMeta.abbr,
          logo:
            rawTeam.logos?.[0]?.href ||
            rawTeam.logo ||
            `https://a.espncdn.com/i/teamlogos/soccer/500/${cleanId}.png`,
          color: clubMeta.color,
          defaultLeagueKey: defLgInfo.key !== 'other' ? defLgInfo.key : undefined,
          defaultLeagueCn: defLgInfo.nameCn,
          standingSummary: rawTeam.standingSummary || undefined,
          recordSummary: rawTeam.recordSummary || undefined,
        },
        recentResults,
        upcomingFixtures,
        squad,
        fetchedAt: new Date().toISOString(),
      } satisfies SoccerTeamHubResponse;
    },
    1800_000
  );

  return data;
}

// ============================================================
// Soccer Player Multi-Competition Profile & Recent Match Log
// ============================================================
const ESPN_SOCCER_WEB_V3 = 'https://site.web.api.espn.com/apis/common/v3/sports/soccer';

function parseHeightDisplayToCm(displayHeight?: string, rawInches?: number): number | undefined {
  const numIn = Number(rawInches || 0);
  if (numIn > 45) return Math.round(numIn * 2.54);
  if (!displayHeight) return undefined;
  const m = String(displayHeight).match(/(\d+)\s*'\s*(\d+)/);
  if (m) {
    const inches = (Number(m[1]) || 0) * 12 + (Number(m[2]) || 0);
    return inches > 45 ? Math.round(inches * 2.54) : undefined;
  }
  const cmMatch = String(displayHeight).match(/(\d{3})\s*cm/i);
  if (cmMatch) return Number(cmMatch[1]);
  return undefined;
}

function computeSoccerMatchImpact(params: {
  isGk: boolean;
  started: boolean;
  result: 'W' | 'D' | 'L';
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
  foulsSuffered: number;
  yellowCards: number;
  redCards: number;
}): number {
  let score = params.started ? 6.5 : 6.1;
  if (params.result === 'W') score += 0.35;
  else if (params.result === 'D') score += 0.05;
  else score -= 0.22;

  if (params.isGk) {
    score += Math.min(2.2, params.saves * 0.34);
  } else {
    score += params.goals * 1.35;
    score += params.assists * 0.9;
    score += Math.min(0.95, params.shotsOnTarget * 0.24 + params.shots * 0.06);
    score += Math.min(0.35, params.foulsSuffered * 0.08);
  }

  score -= params.yellowCards * 0.25;
  score -= params.redCards * 1.35;

  return Math.round(Math.max(5.0, Math.min(9.9, score)) * 10) / 10;
}

export async function getSoccerPlayerProfile(
  playerId: string
): Promise<SoccerPlayerProfileResponse> {
  const cleanId = String(playerId || '').trim();
  if (!/^\d+$/.test(cleanId)) {
    throw new Error('Invalid soccer player ID');
  }

  const { data } = await apiCache.getOrFetch(
    `soccer:player:profile:v1:${cleanId}`,
    600_000,
    async () => {
      const [bioRes, ovRes, glRes] = await Promise.all([
        fetchJson(`${ESPN_SOCCER_WEB_V3}/athletes/${cleanId}`),
        fetchJson(`${ESPN_SOCCER_WEB_V3}/athletes/${cleanId}/overview`).catch(() => null),
        fetchJson(`${ESPN_SOCCER_WEB_V3}/athletes/${cleanId}/gamelog`).catch(() => null),
      ]);

      const ath = bioRes?.athlete || {};
      const rawTeam = ath?.team || {};
      const teamId = String(rawTeam.id || '');
      const clubMeta = resolveSoccerClubMeta(
        teamId,
        rawTeam.displayName || rawTeam.name || '',
        rawTeam.shortDisplayName || '',
        rawTeam.abbreviation || '',
        rawTeam.color || ''
      );

      const pos = resolvePositionInfo(
        ath?.position?.abbreviation,
        ath?.position?.displayName || ath?.position?.name
      );
      const isGk = pos.group === 'GK';

      const seasonLabel =
        String(
          bioRes?.season?.displayName ||
            ath?.statsSummary?.displayName ||
            glRes?.seasonTypes?.[0]?.displayName ||
            '2026-27 赛季'
        )
          .replace(/\s*Stats$/i, '')
          .trim() || '2026-27 赛季';

      // 1. Parse Multi-Competition Season Splits from overview.statistics
      const statNames: string[] = Array.isArray(ovRes?.statistics?.names)
        ? ovRes.statistics.names
        : [];
      const rawSplits: any[] = Array.isArray(ovRes?.statistics?.splits)
        ? ovRes.statistics.splits
        : [];

      const readStatFromArr = (arr: any[], ...keys: string[]): number => {
        for (const k of keys) {
          const idx = statNames.indexOf(k);
          if (idx >= 0 && arr[idx] !== undefined) {
            const raw = String(arr[idx]);
            const m = raw.match(/^(\d+)\s*\((\d+)\)/);
            if (m) return Number(m[1]) + Number(m[2]);
            const n = parseFloat(raw);
            if (Number.isFinite(n)) return n;
          }
        }
        return 0;
      };

      const splits: SoccerPlayerCompetitionSplit[] = rawSplits
        .map((sp) => {
          const sArr: any[] = Array.isArray(sp?.stats) ? sp.stats : [];
          const leagueSlug = String(sp?.leagueSlug || '');
          const competitionCn = translateCompetitionNameCn(
            sp?.displayName || leagueSlug || '赛事'
          );
          const appearances = readStatFromArr(
            sArr,
            'appearances',
            'starts',
            'starts-subIns'
          );
          return {
            competitionCn,
            leagueSlug,
            appearances,
            goals: readStatFromArr(sArr, 'totalGoals'),
            assists: readStatFromArr(sArr, 'goalAssists'),
            shots: readStatFromArr(sArr, 'totalShots'),
            shotsOnTarget: readStatFromArr(sArr, 'shotsOnTarget'),
            yellowCards: readStatFromArr(sArr, 'yellowCards'),
            redCards: readStatFromArr(sArr, 'redCards'),
            saves: readStatFromArr(sArr, 'saves'),
          };
        })
        .filter((s) => s.appearances > 0 || s.goals > 0 || s.assists > 0 || s.saves > 0);

      // Fallback to athlete.statsSummary if splits were empty
      if (splits.length === 0 && Array.isArray(ath?.statsSummary?.statistics)) {
        const sumStats: any[] = ath.statsSummary.statistics;
        const getSumVal = (name: string): number => {
          const hit = sumStats.find((x) => x?.name === name);
          if (!hit) return 0;
          const disp = String(hit.displayValue ?? hit.value ?? '0');
          const m = disp.match(/^(\d+)\s*\((\d+)\)/);
          if (m) return Number(m[1]) + Number(m[2]);
          return Number(hit.value ?? parseFloat(disp)) || 0;
        };
        const app = getSumVal('starts-subIns') || getSumVal('appearances');
        const g = getSumVal('totalGoals');
        const a = getSumVal('goalAssists');
        const sv = getSumVal('saves');
        if (app > 0 || g > 0 || a > 0 || sv > 0) {
          splits.push({
            competitionCn: translateCompetitionNameCn(
              ath?.statsSummary?.displayName || '联赛'
            ),
            leagueSlug: 'league',
            appearances: app,
            goals: g,
            assists: a,
            shots: getSumVal('totalShots'),
            shotsOnTarget: getSumVal('shotsOnTarget'),
            yellowCards: getSumVal('yellowCards'),
            redCards: getSumVal('redCards'),
            saves: sv,
          });
        }
      }

      // 2. Parse Recent Matches (merging overview.gameLog across all competitions + gamelog)
      const matchById = new Map<string, SoccerPlayerMatchLogItem & { _ts: number }>();

      const ingestLogBatch = (
        names: string[],
        statEvents: any[],
        eventsDict: Record<string, any>
      ) => {
        if (!Array.isArray(statEvents) || !eventsDict) return;
        const idxOf = (...keys: string[]) => {
          for (const k of keys) {
            const i = names.indexOf(k);
            if (i >= 0) return i;
          }
          return -1;
        };

        const iApp = idxOf('appearances', 'subIns');
        const iG = idxOf('totalGoals');
        const iA = idxOf('goalAssists');
        const iSh = idxOf('totalShots');
        const iSog = idxOf('shotsOnTarget');
        const iFc = idxOf('foulsCommitted');
        const iFs = idxOf('foulsSuffered');
        const iYc = idxOf('yellowCards');
        const iRc = idxOf('redCards');
        const iSv = idxOf('saves');

        for (const se of statEvents) {
          const evId = String(se?.eventId || '');
          if (!evId || matchById.has(evId)) continue;
          const metaEv = eventsDict[evId];
          if (!metaEv) continue;

          const sArr: any[] = Array.isArray(se?.stats) ? se.stats : [];
          const appRaw = iApp >= 0 ? String(sArr[iApp] ?? '') : 'Started';
          if (/unused|did not play|dnp/i.test(appRaw)) continue;

          const dt = metaEv.gameDate ? new Date(metaEv.gameDate) : new Date();
          const ts = dt.getTime();
          if (Number.isNaN(ts)) continue;
          const beijingDate = SHANGHAI_DATE_FMT.format(dt);

          const opp = metaEv.opponent || {};
          const oppId = String(opp.id || '');
          const oppMeta = resolveSoccerClubMeta(
            oppId,
            opp.displayName || '',
            opp.shortDisplayName || '',
            opp.abbreviation || ''
          );

          const evTeamId = String(metaEv.team?.id || teamId);
          const isHome =
            String(metaEv.homeTeamId || '') === evTeamId || metaEv.atVs === 'vs';
          const hSc = metaEv.homeTeamScore ?? '';
          const aSc = metaEv.awayTeamScore ?? '';
          const scoreText =
            hSc !== '' && aSc !== ''
              ? `${hSc}-${aSc}`
              : String(metaEv.score || '0-0').replace(/\s+/g, '');

          const rawRes = String(metaEv.gameResult || 'D').toUpperCase();
          const result: 'W' | 'D' | 'L' =
            rawRes === 'W' ? 'W' : rawRes === 'L' ? 'L' : 'D';

          const numAt = (idx: number) =>
            idx >= 0 ? Number(parseFloat(String(sArr[idx] ?? '0'))) || 0 : 0;

          const started = !/sub/i.test(appRaw);
          const goals = numAt(iG);
          const assists = numAt(iA);
          const shots = numAt(iSh);
          const shotsOnTarget = numAt(iSog);
          const foulsCommitted = numAt(iFc);
          const foulsSuffered = numAt(iFs);
          const yellowCards = numAt(iYc);
          const redCards = numAt(iRc);
          const saves = numAt(iSv);

          const impactScore = computeSoccerMatchImpact({
            isGk,
            started,
            result,
            goals,
            assists,
            shots,
            shotsOnTarget,
            saves,
            foulsSuffered,
            yellowCards,
            redCards,
          });

          matchById.set(evId, {
            _ts: ts,
            eventId: evId,
            beijingDate,
            competitionCn: translateCompetitionNameCn(
              metaEv.leagueName || metaEv.leagueShortName || ''
            ),
            isHome,
            opponentId: oppId,
            opponentNameCn: oppMeta.nameCn,
            opponentLogo:
              opp.logo ||
              (oppId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${oppId}.png` : ''),
            scoreText,
            result,
            started,
            goals,
            assists,
            shots,
            shotsOnTarget,
            foulsCommitted,
            foulsSuffered,
            yellowCards,
            redCards,
            saves,
            impactScore,
          });
        }
      };

      // Overview gameLog first (includes UCL, Domestic Cups & League!)
      const ovGlBlock = ovRes?.gameLog?.statistics?.[0];
      if (ovGlBlock && ovRes?.gameLog?.events) {
        ingestLogBatch(
          Array.isArray(ovGlBlock.names) ? ovGlBlock.names : [],
          ovGlBlock.events || [],
          ovRes.gameLog.events
        );
      }

      // Full League gamelog second
      const glNames: string[] = Array.isArray(glRes?.names) ? glRes.names : [];
      const glEventsDict: Record<string, any> = glRes?.events || {};
      for (const st of glRes?.seasonTypes || []) {
        for (const cat of st?.categories || []) {
          ingestLogBatch(glNames, cat?.events || [], glEventsDict);
        }
      }

      const matchesChrono = Array.from(matchById.values())
        .sort((a, b) => a._ts - b._ts)
        .slice(-12)
        .map(({ _ts: _, ...rest }) => rest);

      // Compute aggregated season totals (from splits when available, else recent matches)
      const sumSplit = <K extends keyof SoccerPlayerCompetitionSplit>(k: K): number =>
        splits.reduce((acc, s) => acc + (Number(s[k]) || 0), 0);

      const totalApp =
        splits.length > 0 ? sumSplit('appearances') : matchesChrono.length;
      const totalGoals =
        splits.length > 0
          ? sumSplit('goals')
          : matchesChrono.reduce((a, m) => a + m.goals, 0);
      const totalAssists =
        splits.length > 0
          ? sumSplit('assists')
          : matchesChrono.reduce((a, m) => a + m.assists, 0);
      const totalShots =
        splits.length > 0
          ? sumSplit('shots')
          : matchesChrono.reduce((a, m) => a + m.shots, 0);
      const totalSog =
        splits.length > 0
          ? sumSplit('shotsOnTarget')
          : matchesChrono.reduce((a, m) => a + m.shotsOnTarget, 0);
      const totalYc =
        splits.length > 0
          ? sumSplit('yellowCards')
          : matchesChrono.reduce((a, m) => a + m.yellowCards, 0);
      const totalRc =
        splits.length > 0
          ? sumSplit('redCards')
          : matchesChrono.reduce((a, m) => a + m.redCards, 0);
      const totalSaves =
        splits.length > 0
          ? sumSplit('saves')
          : matchesChrono.reduce((a, m) => a + m.saves, 0);

      const avgImpact =
        matchesChrono.length > 0
          ? Math.round(
              (matchesChrono.reduce((a, m) => a + m.impactScore, 0) /
                matchesChrono.length) *
                10
            ) / 10
          : 6.8;

      const teamLogo =
        rawTeam.logos?.[0]?.href ||
        rawTeam.logo ||
        (teamId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${teamId}.png` : '');

      const headshot =
        typeof ath.headshot === 'string'
          ? ath.headshot
          : ath.headshot?.href || undefined;

      return {
        player: {
          id: cleanId,
          name: ath.displayName || ath.fullName || 'Player',
          nameCn: resolveSoccerPlayerCn(
            ath.displayName || ath.fullName,
            ath.shortName
          ),
          jersey: ath.jersey ? String(ath.jersey) : undefined,
          positionCode: pos.code,
          positionGroup: pos.group,
          positionCn: pos.labelCn,
          age: Number(ath.age || 0) || undefined,
          heightCm: parseHeightDisplayToCm(ath.displayHeight, ath.height),
          nationalityCn: resolveCountryCn(ath.citizenship || ath.flag?.alt),
          flagLogo: ath.flag?.href || undefined,
          headshot,
          teamId,
          teamNameCn: clubMeta.nameCn,
          teamLogo,
          teamColor: clubMeta.color,
        },
        seasonLabel,
        totals: {
          appearances: totalApp,
          goals: totalGoals,
          assists: totalAssists,
          shots: totalShots,
          shotsOnTarget: totalSog,
          yellowCards: totalYc,
          redCards: totalRc,
          saves: totalSaves,
          avgImpact,
        },
        splits,
        matches: matchesChrono,
        fetchedAt: new Date().toISOString(),
      } satisfies SoccerPlayerProfileResponse;
    },
    3600_000
  );

  return data;
}
