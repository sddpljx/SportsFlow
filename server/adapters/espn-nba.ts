import type {
  BoxscorePeriodKey,
  ExcitementTier,
  GameDetailResponse,
  GameExcitement,
  GameFlowSummary,
  GamePreviewData,
  GameState,
  InjurySeverity,
  LeadFlowPoint,
  NbaHighlightKind,
  NbaInjuryItem,
  NbaLeaderCategoryKey,
  NbaLeadersResponse,
  NbaLeagueLeaderCategory,
  NbaLeagueLeaderRow,
  NbaPlayItem,
  NbaRecentGameItem,
  NbaSeasonLeaderItem,
  NbaSeasonSeriesGame,
  NbaSeasonSeriesSummary,
  NbaShotPoint,
  NbaTeamHubResponse,
  NbaTeamPreviewProfile,
  NbaTeamRosterMember,
  NbaTeamScheduleItem,
  NormalizedGame,
  PeriodBoxscoreGroup,
  PlayerGameLogItem,
  PlayerGameLogResponse,
  PlayerStatLine,
  ScoreboardResponse,
  ShotZone,
  StandingEntry,
  StandingsResponse,
  TeamComparisonStat,
  TeamSide,
  TopPerformer,
  UpcomingDateGroup,
  UpcomingScoreboardResponse,
  WinProbPoint,
} from '../../src/types/nba';
import { apiCache } from '../cache';
import {
  resolvePlayerCn,
  resolveTeamMeta,
  toEspnTeamSlug,
  translateInjuryReasonCn,
  translateInjuryStatusCn,
  translateTournamentHeadlineCn,
} from '../nba-dict';

const ESPN_SCOREBOARD_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';
const ESPN_SUMMARY_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary';
const ESPN_STANDINGS_URL =
  'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings';
const ESPN_ATHLETE_GAMELOG_URL =
  'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes';
const ESPN_LEADERS_V3_URL =
  'https://site.web.api.espn.com/apis/site/v3/sports/basketball/nba/leaders';
const ESPN_TEAMS_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams';
const ESPN_INJURIES_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries';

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

export function getTodayBeijingDate(): string {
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
      'User-Agent': 'Mozilla/5.0 Newsflow/0.1',
    },
  });
  if (!res.ok) {
    throw new Error(`Upstream HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

function formatStatusText(
  state: GameState,
  period: number,
  displayClock: string,
  shortDetail: string,
  beijingTime: string
): string {
  if (state === 'pre') {
    return `${beijingTime} 开赛`;
  }
  if (state === 'post') {
    if (period > 4) {
      const otCount = period - 4;
      return otCount === 1 ? '加时结束' : `${otCount}OT 结束`;
    }
    return '已结束';
  }
  // Live ('in')
  const detailUpper = (shortDetail || '').toUpperCase();
  if (detailUpper.includes('HALF')) {
    return '中场休息';
  }
  if (detailUpper.includes('END OF')) {
    return `第${period}节结束`;
  }
  const qLabel = period <= 4 ? `Q${period}` : `OT${period - 4}`;
  return `${qLabel} ${displayClock || '00:00'}`;
}

function normalizeTeamSide(comp: any): TeamSide {
  const team = comp?.team || {};
  const meta = resolveTeamMeta(team.abbreviation || '', team.shortDisplayName || team.displayName, team.color);
  const rawScore = comp?.score;
  const parsedScore =
    rawScore !== undefined && rawScore !== null && rawScore !== ''
      ? Number(rawScore)
      : null;

  const linescores: number[] = Array.isArray(comp?.linescores)
    ? comp.linescores.map((ls: any) => Number(ls?.value ?? ls?.displayValue ?? 0))
    : [];

  const records = Array.isArray(comp?.records)
    ? comp.records
    : Array.isArray(comp?.record)
    ? comp.record
    : [];
  const totalRecord =
    records.find((r: any) => r?.type === 'total' || r?.name === 'overall')?.summary ||
    records[0]?.summary ||
    '';

  const catDefs: Record<string, { category: TopPerformer['category']; labelCn: string }> = {
    points: { category: 'points', labelCn: '得分' },
    rebounds: { category: 'rebounds', labelCn: '篮板' },
    assists: { category: 'assists', labelCn: '助攻' },
    rating: { category: 'rating', labelCn: '综合' },
    pointsPerGame: { category: 'points', labelCn: '场均得分' },
    reboundsPerGame: { category: 'rebounds', labelCn: '场均篮板' },
    assistsPerGame: { category: 'assists', labelCn: '场均助攻' },
  };

  const topPerformers: TopPerformer[] = [];
  if (Array.isArray(comp?.leaders)) {
    for (const l of comp.leaders) {
      const cat = l?.name;
      const top = l?.leaders?.[0];
      const def = cat ? catDefs[cat] : undefined;
      if (!top || !def) continue;
      const ath = top.athlete || {};
      topPerformers.push({
        id: ath.id ? String(ath.id) : undefined,
        name: ath.displayName || '',
        nameCn: resolvePlayerCn(ath.displayName, ath.shortName),
        headshot: ath.headshot?.href || (typeof ath.headshot === 'string' ? ath.headshot : undefined),
        category: def.category,
        labelCn: def.labelCn,
        value: String(top.displayValue ?? ''),
      });
    }
  }

  return {
    id: String(team.id || ''),
    abbr: meta.abbr,
    nameCn: meta.nameCn,
    fullNameCn: meta.fullNameCn,
    cityCn: meta.cityCn,
    nameEn: team.displayName || meta.abbr,
    logo:
      team.logo ||
      team.logos?.[0]?.href ||
      `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${(team.abbreviation || 'nba').toLowerCase()}.png`,
    color: meta.color,
    record: totalRecord,
    score: Number.isFinite(parsedScore) ? parsedScore : null,
    winner: Boolean(comp?.winner),
    linescores,
    topPerformers,
  };
}

function describeShotMoveCn(combined: string, pts: 2 | 3, distFt: number): string {
  if (/dunk/i.test(combined)) {
    if (/alley\s*-?\s*oop/i.test(combined)) return '空接暴扣';
    if (/putback|tip/i.test(combined)) return '单臂补扣';
    if (/driving/i.test(combined)) return '突破暴扣';
    if (/running|fast\s*break/i.test(combined)) return '快攻暴扣';
    return '双手暴扣';
  }
  if (/layup|finger roll/i.test(combined)) {
    if (/alley\s*-?\s*oop/i.test(combined)) return '空接上篮';
    if (/finger roll/i.test(combined)) return '突破挑篮';
    if (/driving/i.test(combined)) return '突破上篮';
    if (/cutting/i.test(combined)) return '空切上篮';
    if (/running|fast\s*break/i.test(combined)) return '快攻上篮';
    if (/reverse/i.test(combined)) return '反手上篮';
    return '上篮';
  }
  if (/tip|putback/i.test(combined)) return '补篮';
  if (/hook/i.test(combined)) return /turnaround/i.test(combined) ? '转身勾手' : '勾手';
  if (/floating|floater/i.test(combined)) {
    return /driving/i.test(combined) ? '突破抛投' : '抛投';
  }
  if (/step\s*back/i.test(combined)) {
    return pts === 3 ? '撤步三分' : '撤步跳投';
  }
  if (/pullup|pull-up/i.test(combined)) {
    return pts === 3 ? '急停三分' : '急停中投';
  }
  if (/turnaround/i.test(combined) && /fadeaway/i.test(combined)) {
    return '转身后仰跳投';
  }
  if (/fadeaway/i.test(combined)) return '后仰跳投';
  if (/running/i.test(combined) && pts === 3) return '追身三分';
  if (/bank/i.test(combined)) return pts === 3 ? '打板三分' : '擦板投篮';
  if (pts === 3) return distFt >= 28 ? '超远三分' : '三分跳投';
  if (distFt > 0 && distFt <= 6) return '篮下强攻';
  return '中距离跳投';
}

function parseLiveSituation(
  comp: any,
  state: GameState,
  period: number,
  displayClock: string,
  away: TeamSide,
  home: TeamSide
): {
  lastAction?: string;
  scoringSide?: 'away' | 'home';
  winProbHome?: number;
  lastHighlight?: NbaHighlightKind;
} {
  if (state !== 'in') return {};
  const sit = comp?.situation;
  if (!sit) return {};

  let winProbHome: number | undefined;
  const rawWp =
    sit?.lastPlay?.probability?.homeWinPercentage ??
    sit?.probability?.homeWinPercentage;
  if (typeof rawWp === 'number' && Number.isFinite(rawWp)) {
    const pct = rawWp <= 1.001 ? rawWp * 100 : rawWp;
    winProbHome = Math.min(99, Math.max(1, Math.round(pct)));
  }

  const lp = sit?.lastPlay;
  if (!lp || !lp.text) {
    return { winProbHome };
  }

  const rawText = String(lp.text || '');
  const typeText = String(lp?.type?.text || '');
  const combined = `${typeText} ${rawText}`;
  const scoreVal = Number(lp.scoreValue || 0);
  const teamId = String(lp?.team?.id || '');
  const side: 'away' | 'home' | undefined =
    teamId === away.id ? 'away' : teamId === home.id ? 'home' : undefined;
  const teamObj = side === 'away' ? away : side === 'home' ? home : undefined;

  const ath = lp?.athletesInvolved?.[0];
  const actorCn = ath
    ? resolvePlayerCn(ath.displayName || '', ath.shortName || '')
    : '';
  const prefix = teamObj
    ? actorCn
      ? `${teamObj.nameCn} · ${actorCn} `
      : `${teamObj.nameCn} `
    : actorCn
    ? `${actorCn} `
    : '';

  const distMatch = combined.match(/(\d+)\s*-\s*foot/i);
  const distFt = distMatch ? Number(distMatch[1]) : 0;
  const distPrefix = distFt >= 16 ? `${distFt}尺` : '';

  let lastAction = '';
  let lastHighlight: NbaHighlightKind | undefined;
  const remSec = clockToRemSec(displayClock, period);

  if (scoreVal >= 2 || (/makes|made/i.test(rawText) && !/free throw/i.test(combined))) {
    const pts: 2 | 3 =
      scoreVal === 3 || /three point|3-pt|3pt/i.test(combined) ? 3 : 2;
    const move = describeShotMoveCn(combined, pts, distFt);
    lastAction = `${prefix}${distPrefix}${move}命中 +${pts}`;
    if (period >= 4 && remSec <= 180) lastHighlight = 'clutch';
    else if (/暴扣/.test(move)) lastHighlight = 'dunk';
    else if (pts === 3 && distFt >= 27) lastHighlight = 'deep_three';
    else if (pts === 3) lastHighlight = 'three';
  } else if (scoreVal === 1 || (/free throw/i.test(combined) && /makes/i.test(rawText))) {
    lastAction = `${prefix}罚球稳稳命中 +1`;
  } else if (/\bblocks\b/i.test(rawText)) {
    const blkMatch = rawText.match(/^(.+?)\s+blocks\b/i);
    const blockerCn = blkMatch ? resolvePlayerCn(blkMatch[1].trim(), '') : actorCn;
    lastAction = blockerCn ? `${blockerCn} 送出精彩封盖` : `${prefix}送出精彩封盖`;
  } else if (/misses|missed/i.test(rawText)) {
    if (/free throw/i.test(combined)) {
      lastAction = `${prefix}罚球不中`;
    } else {
      const pts: 2 | 3 = /three point|3-pt|3pt/i.test(combined) ? 3 : 2;
      const move = describeShotMoveCn(combined, pts, distFt);
      lastAction = `${prefix}${distPrefix}${move}偏出`;
    }
  } else if (/rebound/i.test(combined)) {
    lastAction = `${prefix}${/offensive/i.test(combined) ? '拼下前场篮板' : '保护防守篮板'}`;
  } else if (/timeout/i.test(combined)) {
    lastAction = `${teamObj?.nameCn || '官方'} 请求暂停`;
  } else if (/end\s*(of)?\s*(game|4th quarter)/i.test(combined) && period >= 4 && remSec === 0) {
    lastAction = period > 4 ? '加时赛结束' : '第 4 节比赛结束';
  } else if (/end\s*(of)?\s*(period|quarter|half)/i.test(combined)) {
    const pLabel =
      period === 2
        ? '上半场'
        : period <= 4
        ? `第 ${period} 节`
        : `加时赛 OT${period - 4}`;
    lastAction = `${pLabel}比赛结束`;
  } else if (/start\s*(of)?\s*(period|quarter|half)/i.test(combined)) {
    const pLabel = period <= 4 ? `第 ${period} 节` : `加时赛 OT${period - 4}`;
    lastAction = `${pLabel}比赛开始`;
  } else if (/jump\s*ball/i.test(combined)) {
    lastAction = period === 1 && remSec >= 715 ? '中圈跳球 · 比赛正式开打' : '双方争球回合';
  } else if (/substitution|enters the game/i.test(combined)) {
    lastAction = `${teamObj ? `${teamObj.nameCn} ` : ''}阵容轮换调整`;
  } else if (
    /turnover|bad pass|traveling|lost ball|shot clock|out of bounds|backcourt|double dribble|goaltending/i.test(
      combined
    )
  ) {
    if (/steal/i.test(combined)) {
      lastAction = `${prefix}球权转换 · 抢断反击`;
    } else if (/shot clock/i.test(combined)) {
      lastAction = `${teamObj ? `${teamObj.nameCn} ` : ''}24秒进攻违例`;
    } else {
      lastAction = `${prefix}出现失误`;
    }
  } else if (/foul/i.test(combined)) {
    lastAction = `${prefix}犯规`;
  } else if (/violation|kicked ball|delay of game/i.test(combined)) {
    lastAction = `${teamObj ? `${teamObj.nameCn} ` : ''}场上违例`;
  } else {
    lastAction = `${teamObj ? `${teamObj.nameCn} · ` : ''}场上攻防转换`;
  }

  return {
    lastAction,
    scoringSide: scoreVal > 0 ? side : undefined,
    winProbHome,
    lastHighlight,
  };
}

function computeScoreboardExcitement(
  state: GameState,
  period: number,
  away: TeamSide,
  home: TeamSide
): GameExcitement | undefined {
  if (state === 'pre') return undefined;
  if (state === 'in' && period < 4) return undefined;
  if (away.score === null || home.score === null) return undefined;

  const awayScore = away.score;
  const homeScore = home.score;
  if (awayScore === 0 && homeScore === 0) return undefined;

  const finalMargin = Math.abs(awayScore - homeScore);
  const isOt = period > 4 || away.linescores.length > 4 || home.linescores.length > 4;

  const qLen = Math.min(away.linescores.length, home.linescores.length);
  let cumA = 0;
  let cumH = 0;
  let lastSign = 0;
  let quarterLeadSwaps = 0;
  let q3Margin = finalMargin;
  let regTotal = awayScore + homeScore;
  let q4Swing = 0;

  if (qLen >= 4) {
    regTotal =
      away.linescores.slice(0, 4).reduce((s, v) => s + v, 0) +
      home.linescores.slice(0, 4).reduce((s, v) => s + v, 0);
    q4Swing = Math.abs((away.linescores[3] ?? 0) - (home.linescores[3] ?? 0));
  }

  for (let i = 0; i < qLen; i++) {
    cumA += away.linescores[i] ?? 0;
    cumH += home.linescores[i] ?? 0;
    const diff = cumH - cumA;
    if (i === 2) {
      q3Margin = Math.abs(diff);
    }
    const sign = Math.sign(diff);
    if (i > 0 && diff === 0) {
      quarterLeadSwaps += 1;
    } else if (sign !== 0) {
      if (lastSign !== 0 && sign !== lastSign) {
        quarterLeadSwaps += 1;
      }
      lastSign = sign;
    }
  }

  const awayTopPts =
    parseFloat(away.topPerformers.find((p) => p.category === 'points')?.value || '0') || 0;
  const homeTopPts =
    parseFloat(home.topPerformers.find((p) => p.category === 'points')?.value || '0') || 0;
  const maxStarPts = Math.max(awayTopPts, homeTopPts);
  const dualStar30 = awayTopPts >= 30 && homeTopPts >= 30;

  let raw =
    finalMargin <= 1
      ? 87
      : finalMargin <= 3
      ? 82
      : finalMargin <= 5
      ? 76
      : finalMargin <= 8
      ? 68
      : finalMargin <= 12
      ? 58
      : finalMargin <= 16
      ? 46
      : 32;

  if (isOt) raw += 14;
  if (q3Margin <= 4) raw += 6;
  else if (q3Margin <= 8) raw += 3;
  raw += Math.min(10, quarterLeadSwaps * 4);
  if (q4Swing >= 10 && finalMargin <= 8) raw += 5;
  if (regTotal >= 246) raw += 8;
  else if (regTotal >= 236) raw += 4;
  if (maxStarPts >= 44) raw += 8;
  else if (maxStarPts >= 36) raw += 4;
  if (dualStar30) raw += 6;

  const score = Math.min(99, Math.max(30, Math.round(raw)));

  let tier: ExcitementTier | null = null;
  let labelCn = '';
  let reasonNoSpoiler = '';

  if (score >= 88 || isOt || (finalMargin <= 2 && score >= 84)) {
    tier = 'classic';
    labelCn = '神仙打架';
    reasonNoSpoiler = '悬念拉满 · 强烈推荐回放';
  } else if (finalMargin <= 6 && score >= 75) {
    tier = 'clutch';
    labelCn = '末节决战';
    reasonNoSpoiler = '决胜时刻见分晓';
  } else if (
    (regTotal >= 240 || maxStarPts >= 42 || dualStar30) &&
    finalMargin <= 15 &&
    score >= 68
  ) {
    tier = 'shootout';
    labelCn = '飙分大战';
    reasonNoSpoiler = '火力全开 · 高能对攻';
  } else if (score >= 68) {
    tier = 'solid';
    labelCn = '激烈交锋';
    reasonNoSpoiler = '攻防胶着 · 场面精彩';
  }

  if (!tier) return undefined;

  return {
    score: tier === 'classic' ? Math.max(89, score) : tier === 'shootout' ? Math.max(75, score) : score,
    tier,
    labelCn,
    reasonNoSpoiler,
  };
}

function refineExcitementWithFlow(
  base: GameExcitement | undefined,
  game: NormalizedGame,
  flowSummary: GameFlowSummary,
  plays: NbaPlayItem[]
): GameExcitement | undefined {
  if (game.state === 'pre') return undefined;
  if (game.state === 'in' && game.period < 4) return undefined;
  if (game.away.score === null || game.home.score === null) return base;

  const finalMargin = Math.abs(game.away.score - game.home.score);
  const clutchBuckets = plays.filter((p) => p.highlight === 'clutch').length;
  const leadBonus =
    flowSummary.leadChanges >= 16
      ? 10
      : flowSummary.leadChanges >= 10
      ? 6
      : flowSummary.leadChanges >= 6
      ? 3
      : 0;
  const tieBonus = flowSummary.ties >= 8 ? 4 : flowSummary.ties >= 4 ? 2 : 0;
  const clutchBonus = clutchBuckets >= 3 ? 6 : clutchBuckets >= 1 ? 3 : 0;

  const seedScore = base?.score ?? (finalMargin <= 10 ? 64 : 46);
  const boosted = Math.min(99, seedScore + leadBonus + tieBonus + clutchBonus);

  if (boosted >= 89 && finalMargin <= 7) {
    return {
      score: boosted,
      tier: 'classic',
      labelCn: '神仙打架',
      reasonNoSpoiler: '交替领先频繁 · 悬念留到最后',
    };
  }
  if (!base && boosted >= 75 && finalMargin <= 8) {
    return {
      score: boosted,
      tier: 'clutch',
      labelCn: '末节决战',
      reasonNoSpoiler: '决胜时刻见分晓',
    };
  }
  if (base) {
    return {
      ...base,
      score: Math.max(base.score, boosted),
    };
  }
  return undefined;
}

function normalizeEvent(ev: any): NormalizedGame | null {
  const comp = ev?.competitions?.[0];
  if (!comp) return null;

  const startDate = new Date(ev.date);
  const beijingDate = SHANGHAI_DATE_FMT.format(startDate);
  const beijingTime = SHANGHAI_TIME_FMT.format(startDate);

  const statusObj = comp.status || ev.status || {};
  const statusType = statusObj.type || {};
  const rawState = statusType.state as string;
  const state: GameState =
    rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';

  const period = Number(statusObj.period || 0);
  const displayClock = String(statusObj.displayClock || '');

  const competitors = Array.isArray(comp.competitors) ? comp.competitors : [];
  const awayComp =
    competitors.find((c: any) => c.homeAway === 'away') || competitors[1] || competitors[0];
  const homeComp =
    competitors.find((c: any) => c.homeAway === 'home') || competitors[0];

  const away = normalizeTeamSide(awayComp);
  const home = normalizeTeamSide(homeComp);

  if (state === 'pre') {
    away.score = null;
    home.score = null;
  }

  const liveExtra = parseLiveSituation(comp, state, period, displayClock, away, home);
  const excitement = computeScoreboardExcitement(state, period, away, home);
  const rawHeadline = Array.isArray(comp.notes) ? comp.notes[0]?.headline : undefined;
  const tournamentNote = translateTournamentHeadlineCn(rawHeadline);

  return {
    id: String(ev.id),
    startTimeIso: ev.date,
    beijingDate,
    beijingTime,
    state,
    statusText: formatStatusText(
      state,
      period,
      displayClock,
      statusType.shortDetail || '',
      beijingTime
    ),
    period,
    displayClock,
    away,
    home,
    venue: comp.venue?.fullName,
    tournamentNote,
    ...liveExtra,
    excitement,
  };
}

async function fetchDayEventsRaw(
  compactUsDate: string,
  allowStale = true
): Promise<any[]> {
  const safeCutoffUs = toCompactDate(shiftDate(getTodayBeijingDate(), -2));
  const { data } = await apiCache.getOrFetch(
    `espn:scoreboard:raw:${compactUsDate}`,
    8_000,
    async () => {
      const json = await fetchJson(`${ESPN_SCOREBOARD_URL}?dates=${compactUsDate}`);
      return Array.isArray(json?.events) ? json.events : [];
    },
    {
      staleMs: 120_000,
      allowStale,
      resolvePolicy: (events) => {
        const states: string[] = events.map((e: any) =>
          String(
            e?.competitions?.[0]?.status?.type?.state || e?.status?.type?.state || ''
          )
        );
        if (states.includes('in')) {
          return { ttlMs: 5_000, staleMs: 20_000, persist: false };
        }
        const allPost = events.length > 0 && states.every((s) => s === 'post');
        if (compactUsDate <= safeCutoffUs && (allPost || events.length === 0)) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (allPost) {
          return { ttlMs: 300_000, staleMs: 1800_000 };
        }
        // Scheduled ('pre') or empty future day
        const now = Date.now();
        let minTipoffDelta = Infinity;
        for (const ev of events) {
          const ms = Date.parse(ev?.date || '');
          if (Number.isFinite(ms) && ms > now) {
            minTipoffDelta = Math.min(minTipoffDelta, ms - now);
          }
        }
        if (minTipoffDelta <= 30 * 60_000) {
          return { ttlMs: 20_000, staleMs: 60_000 };
        }
        return { ttlMs: 300_000, staleMs: 1800_000 };
      },
    }
  );
  return data;
}

// ============================================================
// Live Replay Simulation State (for off-hours live demo!)
// ============================================================
interface SimGameState {
  baseAwayScore: number;
  baseHomeScore: number;
  addedAway: number;
  addedHome: number;
  period: number;
  clockSec: number;
  lastAction: string;
  scoringSide?: 'away' | 'home';
  lastHighlight?: NbaHighlightKind;
  winProbHome: number;
  playerBoosts: Record<string, { pts: number; reb: number; ast: number; fgMade: number; fgAtt: number; fg3Made: number; fg3Att: number }>;
  lastTickAt: number;
}

const simStore = new Map<string, SimGameState>();

const ACTION_TEMPLATES_2PT = ['突破抛投得手', '快攻暴扣得分', '急停中距离命中', '转身擦板打进', '空切上篮得手'];
const ACTION_TEMPLATES_3PT = ['弧顶三分空心入网', '底角三分手起刀落', '撤步超远三分命中', '追身三分一箭穿心'];
const ACTION_TEMPLATES_1PT = ['造成杀伤两罚一中', '技术罚球稳稳命中'];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function stepSimForGame(base: NormalizedGame): NormalizedGame {
  const now = Date.now();
  let st = simStore.get(base.id);

  if (!st) {
    const idSeed = Number(base.id.slice(-4)) || 1024;
    const baseAway = base.away.score !== null ? Math.max(78, base.away.score - 14) : 86 + (idSeed % 12);
    const baseHome = base.home.score !== null ? Math.max(78, base.home.score - 13) : 88 + ((idSeed * 3) % 11);
    const diff = baseHome - baseAway;
    st = {
      baseAwayScore: baseAway,
      baseHomeScore: baseHome,
      addedAway: 0,
      addedHome: 0,
      period: 4,
      clockSec: 340 + (idSeed % 260), // ~5 to 9 mins left in Q4
      lastAction: `${base.home.nameCn} vs ${base.away.nameCn} 末节决战进行中`,
      winProbHome: Math.min(88, Math.max(12, Math.round(50 + diff * 2.6))),
      playerBoosts: {},
      lastTickAt: now,
    };
    simStore.set(base.id, st);
  }

  if (now - st.lastTickAt >= 2000) {
    st.lastTickAt = now;
    const clockDrop = 6 + Math.floor(Math.random() * 11);
    st.clockSec -= clockDrop;

    if (st.clockSec <= 0) {
      // Loop smoothly back into exciting crunch time
      st.clockSec = 420;
      st.addedAway = 0;
      st.addedHome = 0;
      st.playerBoosts = {};
    }

    // ~78% chance of a scoring play (with realistic NBA 3PT/2PT/FT mix) on each 2.2s pulse
    if (Math.random() < 0.78) {
      const isHome = Math.random() < 0.51;
      const side: 'away' | 'home' = isHome ? 'home' : 'away';
      const teamSide = isHome ? base.home : base.away;
      const roll = Math.random();
      const pts = roll < 0.18 ? 1 : roll < 0.62 ? 2 : 3;

      if (isHome) st.addedHome += pts;
      else st.addedAway += pts;

      const star =
        teamSide.topPerformers[Math.floor(Math.random() * Math.max(1, teamSide.topPerformers.length))]?.nameCn ||
        teamSide.nameCn;

      const phrase =
        pts === 3
          ? pickRandom(ACTION_TEMPLATES_3PT)
          : pts === 2
          ? pickRandom(ACTION_TEMPLATES_2PT)
          : pickRandom(ACTION_TEMPLATES_1PT);

      st.lastAction = `${teamSide.nameCn} · ${star}${phrase} +${pts}`;
      st.scoringSide = side;

      const nextDiff = Math.abs(
        st.baseHomeScore + st.addedHome - (st.baseAwayScore + st.addedAway)
      );
      if (st.period >= 4 && st.clockSec <= 180 && nextDiff <= 6 && pts >= 2) {
        st.lastHighlight = 'clutch';
      } else if (pts === 3 && /超远/.test(phrase)) {
        st.lastHighlight = 'deep_three';
      } else if (pts === 3) {
        st.lastHighlight = 'three';
      } else if (pts === 2 && /暴扣/.test(phrase)) {
        st.lastHighlight = 'dunk';
      } else {
        st.lastHighlight = undefined;
      }

      const boostKey = `${side}:${star}`;
      const prev = st.playerBoosts[boostKey] || {
        pts: 0,
        reb: 0,
        ast: 0,
        fgMade: 0,
        fgAtt: 0,
        fg3Made: 0,
        fg3Att: 0,
      };
      prev.pts += pts;
      if (pts >= 2) {
        prev.fgMade += 1;
        prev.fgAtt += 1;
      }
      if (pts === 3) {
        prev.fg3Made += 1;
        prev.fg3Att += 1;
      }
      if (Math.random() < 0.45) prev.ast += 1;
      if (Math.random() < 0.35) prev.reb += 1;
      st.playerBoosts[boostKey] = prev;
    } else {
      st.scoringSide = undefined;
      st.lastHighlight = undefined;
    }

    const currAway = st.baseAwayScore + st.addedAway;
    const currHome = st.baseHomeScore + st.addedHome;
    const diff = currHome - currAway;
    const timeFactor = 1 + (720 - st.clockSec) / 480;
    st.winProbHome = Math.min(96, Math.max(4, Math.round(50 + diff * 2.4 * timeFactor)));
  }

  const mm = String(Math.floor(st.clockSec / 60)).padStart(2, '0');
  const ss = String(st.clockSec % 60).padStart(2, '0');
  const clockStr = `${mm}:${ss}`;

  const awayTotal = st.baseAwayScore + st.addedAway;
  const homeTotal = st.baseHomeScore + st.addedHome;

  const buildSimLines = (orig: number[], total: number): number[] => {
    if (orig.length >= 4) {
      const q123 = orig[0] + orig[1] + orig[2];
      const q4 = Math.max(4, total - q123);
      return [orig[0], orig[1], orig[2], q4];
    }
    const q1 = Math.round(total * 0.27);
    const q2 = Math.round(total * 0.26);
    const q3 = Math.round(total * 0.27);
    return [q1, q2, q3, Math.max(4, total - q1 - q2 - q3)];
  };

  return {
    ...base,
    state: 'in',
    period: st.period,
    displayClock: clockStr,
    statusText: `Q${st.period} ${clockStr}`,
    isSimulated: true,
    lastAction: st.lastAction,
    scoringSide: st.scoringSide,
    lastHighlight: st.lastHighlight,
    winProbHome: st.winProbHome,
    away: {
      ...base.away,
      score: awayTotal,
      winner: false,
      linescores: buildSimLines(base.away.linescores, awayTotal),
    },
    home: {
      ...base.home,
      score: homeTotal,
      winner: false,
      linescores: buildSimLines(base.home.linescores, homeTotal),
    },
  };
}

export async function getScoreboardByBeijingDate(
  beijingDate: string,
  simulate = false,
  opts?: { allowStale?: boolean }
): Promise<ScoreboardResponse> {
  const usPrevDay = toCompactDate(shiftDate(beijingDate, -1));
  const usSameDay = toCompactDate(beijingDate);
  const allowStale = opts?.allowStale ?? true;

  const cacheKey = `nba:scoreboard:bj:v6:${beijingDate}`;
  const {
    data: baseGames,
    fromCache,
    immutable,
  } = await apiCache.getOrFetch(
    cacheKey,
    8_000,
    async () => {
      const [prevEvents, sameEvents] = await Promise.all([
        fetchDayEventsRaw(usPrevDay, allowStale),
        fetchDayEventsRaw(usSameDay, allowStale),
      ]);

      const seen = new Set<string>();
      const merged: NormalizedGame[] = [];

      for (const ev of [...prevEvents, ...sameEvents]) {
        const id = String(ev?.id || '');
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const norm = normalizeEvent(ev);
        if (norm && norm.beijingDate === beijingDate) {
          merged.push(norm);
        }
      }

      // Sort: Live ('in') first -> Scheduled ('pre') by tip-off -> Final ('post') by tip-off
      const stateOrder: Record<GameState, number> = { in: 0, pre: 1, post: 2 };
      merged.sort((a, b) => {
        if (stateOrder[a.state] !== stateOrder[b.state]) {
          return stateOrder[a.state] - stateOrder[b.state];
        }
        return a.startTimeIso.localeCompare(b.startTimeIso);
      });

      return merged;
    },
    {
      staleMs: 60_000,
      allowStale,
      resolvePolicy: (games) => {
        const todayBj = getTodayBeijingDate();
        if (games.some((g) => g.state === 'in')) {
          // Avoid double-SWR layering over espn:scoreboard:raw during live play
          return { ttlMs: 1_500, staleMs: 0, persist: false };
        }
        if (beijingDate < todayBj && (games.length === 0 || games.every((g) => g.state === 'post'))) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (beijingDate === todayBj && games.length > 0 && games.every((g) => g.state === 'post')) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (games.length === 0) {
          return { ttlMs: 1800_000, staleMs: 7200_000 };
        }
        const now = Date.now();
        let minDelta = Infinity;
        for (const g of games) {
          if (g.state === 'pre') {
            const ms = Date.parse(g.startTimeIso);
            if (Number.isFinite(ms)) {
              minDelta = Math.min(minDelta, Math.max(0, ms - now));
            }
          }
        }
        if (minDelta <= 30 * 60_000) {
          return { ttlMs: 20_000, staleMs: 60_000 };
        }
        return { ttlMs: 300_000, staleMs: 1800_000 };
      },
    }
  );

  let games = baseGames;
  if (simulate && games.length > 0) {
    // Turn up to 4 games into active crunch-time live games so user sees live scores + finished/scheduled variety
    const simCount = Math.min(4, games.length);
    games = games.map((g, idx) => (idx < simCount ? stepSimForGame(g) : g));
  }

  const liveCount = games.filter((g) => g.state === 'in').length;

  return {
    date: beijingDate,
    games,
    liveCount,
    simulate,
    fetchedAt: new Date().toISOString(),
    fromCache: simulate ? false : fromCache,
    immutable: simulate ? false : immutable,
  };
}

export async function getUpcomingScoreboard(
  simulate = false,
  opts?: { allowStale?: boolean }
): Promise<UpcomingScoreboardResponse> {
  const todayBj = getTodayBeijingDate();

  // Fetch yesterday + today + next 4 days in parallel (shares underlying US date cache!)
  const initialDates = [
    shiftDate(todayBj, -2),
    shiftDate(todayBj, -1),
    todayBj,
    shiftDate(todayBj, 1),
    shiftDate(todayBj, 2),
    shiftDate(todayBj, 3),
    shiftDate(todayBj, 4),
  ];

  const boards = await Promise.all(
    initialDates.map((d) => getScoreboardByBeijingDate(d, false, opts))
  );

  // Locate most recent date that has completed games (for 1-click replay discovery!)
  let recentCompletedDate: string | null = null;
  let recentCompletedCount = 0;
  for (const d of [todayBj, shiftDate(todayBj, -1), shiftDate(todayBj, -2)]) {
    const b = boards.find((x) => x.date === d);
    const postCount = b ? b.games.filter((g) => g.state === 'post').length : 0;
    if (postCount > 0) {
      recentCompletedDate = d;
      recentCompletedCount = postCount;
      break;
    }
  }

  const forwardBoards = boards.slice(2); // todayBj .. +4
  const seenIds = new Set<string>();
  const liveGames: NormalizedGame[] = [];
  const upcomingGames: NormalizedGame[] = [];

  // Also include any late game from yesterday that is still live ('in')
  const yesterdayBoard = boards[1];
  for (const g of yesterdayBoard.games) {
    if (g.state === 'in' && !seenIds.has(g.id)) {
      seenIds.add(g.id);
      liveGames.push(g);
    }
  }

  for (const b of forwardBoards) {
    for (const g of b.games) {
      if (seenIds.has(g.id)) continue;
      if (g.state === 'in') {
        seenIds.add(g.id);
        liveGames.push(g);
      } else if (g.state === 'pre') {
        seenIds.add(g.id);
        upcomingGames.push(g);
      }
    }
  }

  // If multi-day break (e.g. All-Star break), extend scan +5..+8 days automatically
  if (liveGames.length + upcomingGames.length < 6) {
    const extraDates = [5, 6, 7, 8].map((off) => shiftDate(todayBj, off));
    const extraBoards = await Promise.all(
      extraDates.map((d) => getScoreboardByBeijingDate(d, false, opts))
    );
    for (const b of extraBoards) {
      for (const g of b.games) {
        if (seenIds.has(g.id)) continue;
        if (g.state === 'in') {
          seenIds.add(g.id);
          liveGames.push(g);
        } else if (g.state === 'pre') {
          seenIds.add(g.id);
          upcomingGames.push(g);
        }
      }
    }
  }

  liveGames.sort((a, b) => a.startTimeIso.localeCompare(b.startTimeIso));
  upcomingGames.sort((a, b) => a.startTimeIso.localeCompare(b.startTimeIso));

  let finalLive = liveGames;
  let finalUpcoming = upcomingGames;

  if (simulate && finalLive.length === 0 && finalUpcoming.length > 0) {
    const simSlice = finalUpcoming.slice(0, Math.min(3, finalUpcoming.length));
    finalLive = simSlice.map((g) => stepSimForGame(g));
    finalUpcoming = finalUpcoming.slice(simSlice.length);
  } else if (simulate && finalLive.length > 0) {
    finalLive = finalLive.map((g) => stepSimForGame(g));
  }

  const groupMap = new Map<string, NormalizedGame[]>();
  for (const g of finalUpcoming) {
    const arr = groupMap.get(g.beijingDate) || [];
    arr.push(g);
    groupMap.set(g.beijingDate, arr);
  }

  const upcomingGroups: UpcomingDateGroup[] = Array.from(groupMap.entries()).map(
    ([date, games]) => ({ date, games })
  );

  return {
    todayBeijing: todayBj,
    liveGames: finalLive,
    upcomingGroups,
    totalUpcoming: finalUpcoming.length,
    liveCount: finalLive.length,
    recentCompletedDate,
    recentCompletedCount,
    simulate,
    fetchedAt: new Date().toISOString(),
  };
}

// ============================================================
// Game Box Score & Win Probability Detail
// ============================================================
const TEAM_STAT_DEFS: { name: string; pctName?: string; labelCn: string }[] = [
  { name: 'fieldGoalsMade-fieldGoalsAttempted', pctName: 'fieldGoalPct', labelCn: '投篮命中率' },
  {
    name: 'threePointFieldGoalsMade-threePointFieldGoalsAttempted',
    pctName: 'threePointFieldGoalPct',
    labelCn: '三分命中率',
  },
  { name: 'freeThrowsMade-freeThrowsAttempted', pctName: 'freeThrowPct', labelCn: '罚球命中率' },
  { name: 'totalRebounds', labelCn: '总篮板' },
  { name: 'assists', labelCn: '助攻' },
  { name: 'steals', labelCn: '抢断' },
  { name: 'blocks', labelCn: '盖帽' },
  { name: 'totalTurnovers', labelCn: '失误' },
  { name: 'pointsInPaint', labelCn: '内线得分' },
  { name: 'fastBreakPoints', labelCn: '快攻得分' },
];

function parsePlayersGroup(teamGroup: any): {
  players: PlayerStatLine[];
  totals: Record<string, string>;
} {
  const statBlock = teamGroup?.statistics?.[0];
  if (!statBlock) return { players: [], totals: {} };

  const names: string[] = Array.isArray(statBlock.names) ? statBlock.names : [];
  const idx = (key: string) => names.indexOf(key);

  const iMin = idx('MIN');
  const iPts = idx('PTS');
  const iFg = idx('FG');
  const iFg3 = idx('3PT');
  const iFt = idx('FT');
  const iReb = idx('REB');
  const iAst = idx('AST');
  const iTo = idx('TO');
  const iStl = idx('STL');
  const iBlk = idx('BLK');
  const iOreb = idx('OREB');
  const iDreb = idx('DREB');
  const iPf = idx('PF');
  const iPm = idx('+/-');

  const athletes: any[] = Array.isArray(statBlock.athletes) ? statBlock.athletes : [];
  const players: PlayerStatLine[] = athletes.map((entry) => {
    const ath = entry.athlete || {};
    const stats: string[] = Array.isArray(entry.stats) ? entry.stats : [];
    const dnp = Boolean(entry.didNotPlay) || stats.length === 0;
    const get = (i: number, fallback = '0') => (i >= 0 && stats[i] !== undefined ? String(stats[i]) : fallback);

    return {
      id: String(ath.id || Math.random()),
      name: ath.displayName || '',
      nameCn: resolvePlayerCn(ath.displayName, ath.shortName),
      shortName: ath.shortName || ath.displayName || '',
      headshot: ath.headshot?.href,
      jersey: ath.jersey,
      position: ath.position?.abbreviation || '',
      starter: Boolean(entry.starter),
      didNotPlay: dnp,
      dnpReason: entry.reason || (dnp ? '未出场' : undefined),
      min: dnp ? '0' : get(iMin, '0'),
      pts: dnp ? 0 : Number(get(iPts, '0')) || 0,
      reb: dnp ? 0 : Number(get(iReb, '0')) || 0,
      ast: dnp ? 0 : Number(get(iAst, '0')) || 0,
      stl: dnp ? 0 : Number(get(iStl, '0')) || 0,
      blk: dnp ? 0 : Number(get(iBlk, '0')) || 0,
      to: dnp ? 0 : Number(get(iTo, '0')) || 0,
      pf: dnp ? 0 : Number(get(iPf, '0')) || 0,
      fg: dnp ? '0-0' : get(iFg, '0-0'),
      fg3: dnp ? '0-0' : get(iFg3, '0-0'),
      ft: dnp ? '0-0' : get(iFt, '0-0'),
      oreb: dnp ? 0 : Number(get(iOreb, '0')) || 0,
      dreb: dnp ? 0 : Number(get(iDreb, '0')) || 0,
      plusMinus: dnp ? '0' : get(iPm, '0'),
    };
  });

  const rawTotals: string[] = Array.isArray(statBlock.totals) ? statBlock.totals : [];
  const totals: Record<string, string> = {};
  names.forEach((n, i) => {
    totals[n] = rawTotals[i] ?? '';
  });

  return { players, totals };
}

function clockToRemSec(clockStr: string, period: number): number {
  const maxSec = period <= 4 ? 720 : 300;
  if (!clockStr) return 0;
  const clean = clockStr.trim();
  if (clean.includes(':')) {
    const [m, s] = clean.split(':');
    return Math.min(maxSec, Math.max(0, (Number(m) || 0) * 60 + (Number(s) || 0)));
  }
  const secOnly = Number(clean);
  return Number.isFinite(secOnly) ? Math.min(maxSec, Math.max(0, secOnly)) : 0;
}

function periodClockToElapsedSec(period: number, clockStr: string): number {
  const p = Math.max(1, period || 1);
  const rem = clockToRemSec(clockStr, p);
  if (p <= 4) {
    return Math.round((p - 1) * 720 + (720 - rem));
  }
  return Math.round(2880 + (p - 5) * 300 + (300 - rem));
}

function formatShotActionCn(
  playerNameCn: string,
  pts: 2 | 3,
  made: boolean,
  rawText: string,
  typeText: string
): string {
  const combined = `${typeText} ${rawText}`;
  const distMatch = combined.match(/(\d+)\s*-\s*foot/i);
  const distPrefix = distMatch ? `${distMatch[1]}尺` : '';

  let move = pts === 3 ? '三分跳投' : '跳投';
  if (/dunk/i.test(combined)) move = /alley\s*-?\s*oop/i.test(combined) ? '空接暴扣' : '扣篮';
  else if (/layup/i.test(combined))
    move = /driving/i.test(combined) ? '突破上篮' : /finger roll/i.test(combined) ? '挑篮' : '上篮';
  else if (/hook/i.test(combined)) move = '勾手';
  else if (/floating|floater/i.test(combined)) move = '抛投';
  else if (/tip/i.test(combined)) move = '补篮';
  else if (/step\s*back/i.test(combined)) move = pts === 3 ? '撤步三分' : '撤步跳投';
  else if (/pullup|pull-up/i.test(combined)) move = pts === 3 ? '急停三分' : '急停中投';
  else if (/fadeaway/i.test(combined)) move = '后仰跳投';
  else if (pts === 3) move = '三分出手';

  const resultCn = made ? '命中' : '不中';
  const namePrefix = playerNameCn ? `${playerNameCn} · ` : '';
  return `${namePrefix}${distPrefix}${move}${resultCn}`;
}

interface RosterPlayerMeta {
  id: string;
  nameCn: string;
  headshot?: string;
  side: 'away' | 'home';
}

function parsePlaysForVisuals(
  rawPlays: any[],
  game: NormalizedGame,
  awayPlayers: PlayerStatLine[],
  homePlayers: PlayerStatLine[]
): {
  shots: NbaShotPoint[];
  leadFlow: LeadFlowPoint[];
  flowSummary: GameFlowSummary;
  plays: NbaPlayItem[];
} {
  const playerMap = new Map<string, RosterPlayerMeta>();
  const nameToMeta = new Map<string, RosterPlayerMeta>();

  const registerRoster = (list: PlayerStatLine[], side: 'away' | 'home') => {
    for (const p of list) {
      const meta: RosterPlayerMeta = {
        id: p.id,
        nameCn: p.nameCn,
        headshot:
          p.headshot ||
          (/^\d+$/.test(p.id)
            ? `https://a.espncdn.com/i/headshots/nba/players/full/${p.id}.png`
            : undefined),
        side,
      };
      playerMap.set(p.id, meta);
      if (p.name) nameToMeta.set(p.name.toLowerCase(), meta);
      if (p.shortName) nameToMeta.set(p.shortName.toLowerCase(), meta);
    }
  };
  registerRoster(awayPlayers, 'away');
  registerRoster(homePlayers, 'home');

  const resolveByRawName = (rawName: string): RosterPlayerMeta | string => {
    const clean = rawName.trim().replace(/\s+/g, ' ');
    const hit = nameToMeta.get(clean.toLowerCase());
    if (hit) return hit;
    return resolvePlayerCn(clean, clean);
  };

  const shots: NbaShotPoint[] = [];
  const plays: NbaPlayItem[] = [];
  const rawScoringTimeline: LeadFlowPoint[] = [
    { sec: 0, period: 1, clock: '12:00', awayScore: 0, homeScore: 0, margin: 0 },
  ];

  let prevAway = 0;
  let prevHome = 0;

  for (let i = 0; i < rawPlays.length; i++) {
    const p = rawPlays[i];
    if (!p) continue;

    const period = Number(p?.period?.number || 1);
    const clock = String(p?.clock?.displayValue || '0:00');
    const sec = periodClockToElapsedSec(period, clock);

    const aScore = Number(p?.awayScore);
    const hScore = Number(p?.homeScore);
    if (
      Number.isFinite(aScore) &&
      Number.isFinite(hScore) &&
      aScore >= prevAway &&
      hScore >= prevHome
    ) {
      if (aScore !== prevAway || hScore !== prevHome) {
        rawScoringTimeline.push({
          sec,
          period,
          clock,
          awayScore: aScore,
          homeScore: hScore,
          margin: hScore - aScore,
        });
      }
      prevAway = aScore;
      prevHome = hScore;
    }

    const typeText = String(p?.type?.text || '').trim();
    const playText = String(p?.text || '').trim();
    const combined = `${typeText} ${playText}`;

    const p0Id = String(p?.participants?.[0]?.athlete?.id || '');
    const p1Id = String(p?.participants?.[1]?.athlete?.id || '');
    const p0Meta = p0Id ? playerMap.get(p0Id) : undefined;
    const p1Meta = p1Id ? playerMap.get(p1Id) : undefined;

    const teamId = String(p?.team?.id || '');
    let side: 'away' | 'home' | undefined =
      p0Meta?.side ||
      (teamId === game.away.id
        ? 'away'
        : teamId === game.home.id
        ? 'home'
        : undefined);
    const teamNameCn =
      side === 'away' ? game.away.nameCn : side === 'home' ? game.home.nameCn : '';

    const isFreeThrow =
      /free throw/i.test(combined) ||
      Number(p?.pointsAttempted) === 1 ||
      Number(p?.scoreValue) === 1;

    // Spatial coordinates for field-goal attempts
    let shotCoord: { x: number; y: number } | undefined;
    let distFt = 0;
    const distMatch = combined.match(/(\d+)\s*-\s*foot/i);
    if (distMatch) distFt = Number(distMatch[1]) || 0;

    if (p.shootingPlay && !isFreeThrow) {
      const rawX = Number(p?.coordinate?.x);
      const rawY = Number(p?.coordinate?.y);
      if (
        Number.isFinite(rawX) &&
        Number.isFinite(rawY) &&
        Math.abs(rawX) <= 150 &&
        Math.abs(rawY) <= 150 &&
        rawX >= -10 &&
        rawY >= -10
      ) {
        let x = rawX;
        let y = rawY;
        const isLongHeave = /\b([5-9]\d)-foot/i.test(playText);
        if (y > 47 && !isLongHeave) {
          x = 50 - rawX;
          y = 83.5 - rawY;
        }
        x = Math.round(Math.max(0.6, Math.min(49.4, x)) * 10) / 10;
        y = Math.round(Math.max(-4.2, Math.min(41.5, y)) * 10) / 10;
        shotCoord = { x, y };
        if (!distFt) {
          distFt = Math.round(Math.hypot(x - 25, Math.max(0, y)));
        }

        const made = Boolean(p.scoringPlay);
        const isThree =
          Number(p?.pointsAttempted) === 3 ||
          Number(p?.scoreValue) === 3 ||
          /three point|3-pt|3pt/i.test(combined);
        const pts: 2 | 3 = isThree ? 3 : 2;
        const shotSide: 'away' | 'home' = side || 'away';
        const zone: ShotZone =
          pts === 3
            ? 'three'
            : Math.abs(x - 25) <= 8.2 && y <= 14.2
            ? 'paint'
            : 'midrange';
        const remSec = clockToRemSec(clock, period);
        const isClutch = period >= 4 && remSec <= 300;

        shots.push({
          id: String(p.id || `shot-${i}`),
          period,
          clock,
          side: shotSide,
          playerId: p0Id,
          playerNameCn: p0Meta?.nameCn || '',
          x,
          y,
          made,
          pts,
          zone,
          text: formatShotActionCn(p0Meta?.nameCn || '', pts, made, playText, typeText),
          isClutch,
        });
      }
    }

    // Build structured Chinese Play-by-Play item
    if (!playText && !typeText) continue;
    if (/official tv timeout/i.test(combined)) continue;

    const made = Boolean(p.scoringPlay);
    const rawScoreVal = Number(p?.scoreValue || 0);
    let scoreValue = made
      ? rawScoreVal > 0
        ? rawScoreVal
        : isFreeThrow
        ? 1
        : /three point|3-pt|3pt/i.test(combined)
        ? 3
        : 2
      : 0;

    let textCn = '';
    let actorMeta: RosterPlayerMeta | undefined = p0Meta;
    let assistNameCn: string | undefined;

    const blockMatch = playText.match(/^(.+?)\s+blocks\s+(.+?)\s*(?:'s|’s|\s+two|\s+three|\s+driving|\s+running|\s+jump|\s+layup|\s+dunk)/i);

    if (blockMatch && !made) {
      const blockerResolved = resolveByRawName(blockMatch[1]);
      const shooterResolved = resolveByRawName(blockMatch[2]);
      const blockerCn =
        typeof blockerResolved === 'string' ? blockerResolved : blockerResolved.nameCn;
      const shooterCn =
        typeof shooterResolved === 'string' ? shooterResolved : shooterResolved.nameCn;
      if (typeof blockerResolved !== 'string') {
        actorMeta = blockerResolved;
        side = blockerResolved.side;
      }
      const isThree = /three point|3-pt|3pt/i.test(combined);
      const moveCn = describeShotMoveCn(combined, isThree ? 3 : 2, distFt);
      textCn = `${blockerCn} 送出遮天大帽，扇飞 ${shooterCn} 的${moveCn}！`;
    } else if (p.shootingPlay && !isFreeThrow) {
      const isThree =
        scoreValue === 3 ||
        Number(p?.pointsAttempted) === 3 ||
        /three point|3-pt|3pt/i.test(combined);
      const pts: 2 | 3 = isThree ? 3 : 2;
      if (made) scoreValue = pts;

      const moveCn = describeShotMoveCn(combined, pts, distFt);
      const distLabel = distFt >= 16 ? `${distFt}尺` : '';
      const shooterCn = actorMeta?.nameCn || teamNameCn || '球员';

      if (made && /assists?/i.test(playText)) {
        if (p1Meta) {
          assistNameCn = p1Meta.nameCn;
        } else {
          const astMatch = playText.match(/\(([^)]+?)\s+assists?\)/i);
          if (astMatch) {
            const r = resolveByRawName(astMatch[1]);
            assistNameCn = typeof r === 'string' ? r : r.nameCn;
          }
        }
      }

      if (made) {
        const flavor = /暴扣/.test(moveCn)
          ? '炸裂得手！'
          : pts === 3 && distFt >= 28
          ? '穿云箭空心入网！'
          : pts === 3
          ? '手起刀落命中！'
          : '稳稳命中';
        textCn = `${shooterCn} ${distLabel}${moveCn}${flavor}${
          assistNameCn ? `（${assistNameCn} 助攻）` : ''
        }`;
      } else {
        textCn = `${shooterCn} ${distLabel}${moveCn}弹筐不中`;
      }
    } else if (isFreeThrow) {
      const shooterCn = actorMeta?.nameCn || teamNameCn || '球员';
      const ofMatch = combined.match(/(\d+)\s+of\s+(\d+)/i);
      const ofLabel = ofMatch ? ` (${ofMatch[1]}/${ofMatch[2]})` : '';
      const ftKind = /technical/i.test(combined)
        ? '技术罚球'
        : /flagrant|clear path/i.test(combined)
        ? '违体罚球'
        : '罚球';
      if (made) {
        scoreValue = 1;
        textCn = `${shooterCn} ${ftKind}${ofLabel}稳稳命中`;
      } else {
        textCn = `${shooterCn} ${ftKind}${ofLabel}不中`;
      }
    } else if (/rebound/i.test(combined)) {
      const isOff = /offensive/i.test(combined);
      if (actorMeta) {
        textCn = isOff
          ? `${actorMeta.nameCn} 拼下关键前场篮板`
          : `${actorMeta.nameCn} 保护下防守篮板`;
      } else {
        textCn = `${teamNameCn || '球队'} ${isOff ? '前场团队篮板' : '团队防守篮板'}`;
      }
    } else if (
      /turnover|traveling|bad pass|lost ball|shot clock|out of bounds|backcourt|double dribble|palming|3-second|5-second|8-second|goaltending/i.test(
        combined
      )
    ) {
      if (/goaltending/i.test(combined)) {
        textCn = `${actorMeta?.nameCn || teamNameCn} 干扰球违例`;
      } else if (/steals?/i.test(playText)) {
        let stealerCn = p1Meta?.nameCn || '';
        if (p1Meta) {
          side = p1Meta.side;
          actorMeta = p1Meta;
        } else {
          const stMatch = playText.match(/\(([^)]+?)\s+steals?\)/i);
          if (stMatch) {
            const r = resolveByRawName(stMatch[1]);
            if (typeof r !== 'string') {
              stealerCn = r.nameCn;
              side = r.side;
              actorMeta = r;
            } else {
              stealerCn = r;
            }
          }
        }
        const victimCn = p0Meta?.nameCn || '对手';
        textCn = stealerCn
          ? `${stealerCn} 鬼手抢断！（造成 ${victimCn} 失误）`
          : `${victimCn} 传控失误被断`;
      } else if (/shot clock/i.test(combined)) {
        textCn = `${teamNameCn || '进攻方'} 24秒进攻违例`;
      } else if (/traveling/i.test(combined)) {
        textCn = `${actorMeta?.nameCn || teamNameCn} 走步违例`;
      } else if (/bad pass/i.test(combined)) {
        textCn = `${actorMeta?.nameCn || teamNameCn} 传球失误`;
      } else if (/out of bounds|step out/i.test(combined)) {
        textCn = `${actorMeta?.nameCn || teamNameCn} 踩线/出界失误`;
      } else {
        textCn = `${actorMeta?.nameCn || teamNameCn || '球队'} 进攻失误`;
      }
    } else if (/foul/i.test(combined)) {
      const fActor = actorMeta?.nameCn || teamNameCn || '球员';
      if (/offensive|charge/i.test(combined)) textCn = `${fActor} 进攻犯规`;
      else if (/flagrant/i.test(combined)) textCn = `${fActor} 恶意犯规`;
      else if (/technical/i.test(combined)) textCn = `${fActor} 技术犯规`;
      else if (/shooting/i.test(combined)) textCn = `${fActor} 投篮犯规`;
      else if (/loose ball/i.test(combined)) textCn = `${fActor} 无球争抢犯规`;
      else textCn = `${fActor} 个人犯规`;
    } else if (/substitution|enters the game/i.test(combined)) {
      let inCn = p0Meta?.nameCn || '';
      let outCn = p1Meta?.nameCn || '';
      if (!inCn || !outCn) {
        const subMatch = playText.match(/^(.+?)\s+enters the game for\s+(.+)$/i);
        if (subMatch) {
          const rIn = resolveByRawName(subMatch[1]);
          const rOut = resolveByRawName(subMatch[2]);
          inCn = inCn || (typeof rIn === 'string' ? rIn : rIn.nameCn);
          outCn = outCn || (typeof rOut === 'string' ? rOut : rOut.nameCn);
        }
      }
      if (inCn && outCn) {
        textCn = `阵容轮换：${inCn} 替换 ${outCn} 登场`;
      } else if (inCn) {
        textCn = `阵容轮换：${inCn} 替补登场`;
      } else {
        continue;
      }
    } else if (/timeout/i.test(combined)) {
      textCn = `${teamNameCn || '官方'} 请求暂停调整`;
    } else if (/jump\s*ball/i.test(combined)) {
      textCn = period === 1 ? '中圈跳球，本场比赛正式开打！' : '争球回合';
      side = undefined;
    } else if (/end\s*(of)?\s*(game|4th quarter)/i.test(combined) && period >= 4 && clockToRemSec(clock, period) === 0) {
      textCn = period > 4 ? `加时赛结束，全场战罢` : `第 4 节比赛结束`;
      side = undefined;
    } else if (/end\s*(of)?\s*(period|quarter|half)/i.test(combined)) {
      const pLabel = period === 2 ? '上半场' : period <= 4 ? `第 ${period} 节` : `加时赛 OT${period - 4}`;
      textCn = `${pLabel}比赛结束`;
      side = undefined;
    } else if (/start\s*(of)?\s*(period|quarter|half)/i.test(combined)) {
      const pLabel = period <= 4 ? `第 ${period} 节` : `加时赛 OT${period - 4}`;
      textCn = `${pLabel}比赛开始`;
      side = undefined;
    } else {
      continue;
    }

    // Deduplicate identical consecutive period boundary notices
    const prevPlay = plays[plays.length - 1];
    if (prevPlay && prevPlay.textCn === textCn && prevPlay.clock === clock && prevPlay.period === period) {
      continue;
    }

    plays.push({
      id: String(p.id || `play-${i}`),
      seq: plays.length,
      period,
      clock,
      sec,
      side,
      playerId: actorMeta?.id,
      playerNameCn: actorMeta?.nameCn,
      playerHeadshot: actorMeta?.headshot,
      assistNameCn,
      textCn,
      awayScore: prevAway,
      homeScore: prevHome,
      scoringPlay: made && scoreValue > 0,
      scoreValue: made ? scoreValue : 0,
      coord: shotCoord,
    });
  }

  // Second pass: detect highlight buckets (Clutch / And-One / Dunk / Deep 3 / 3PT / Scoring Run)
  let prevMargin = 0;
  let runSide: 'away' | 'home' | undefined;
  let runPts = 0;

  for (let i = 0; i < plays.length; i++) {
    const item = plays[i];
    if (!item.scoringPlay || item.scoreValue <= 0) continue;

    const marginBefore = prevMargin;
    const marginAfter = item.homeScore - item.awayScore;
    prevMargin = marginAfter;

    const prevRunPts = item.side === runSide ? runPts : 0;
    if (item.side && item.side === runSide) {
      runPts += item.scoreValue;
    } else {
      runSide = item.side;
      runPts = item.scoreValue;
    }

    const remSec = clockToRemSec(item.clock, item.period);

    // Check And-One (made FG followed at exact same clock by shooting foul or 1-of-1 FT)
    let isAndOne = false;
    if (item.scoreValue >= 2) {
      for (let k = i + 1; k <= Math.min(plays.length - 1, i + 4); k++) {
        const nxt = plays[k];
        if (nxt.period !== item.period || nxt.clock !== item.clock) break;
        if (/投篮犯规|\(1\/1\)/.test(nxt.textCn)) {
          isAndOne = true;
          break;
        }
      }
    }

    // 1. Clutch / Buzzer Beater (highest visual priority)
    const tookLead =
      (item.side === 'home' && marginBefore <= 0 && marginAfter > 0) ||
      (item.side === 'away' && marginBefore >= 0 && marginAfter < 0);
    const tiedGame = marginAfter === 0 && marginBefore !== 0;

    if (remSec <= 2 && item.scoreValue >= 2) {
      item.highlight = 'clutch';
      item.highlightLabel =
        item.period >= 4 && (tookLead || tiedGame) ? '压哨绝命进球' : '读秒压哨命中';
      continue;
    }

    if (
      item.period >= 4 &&
      remSec <= 180 &&
      item.scoreValue >= 2 &&
      (Math.abs(marginBefore) <= 6 || Math.abs(marginAfter) <= 5)
    ) {
      item.highlight = 'clutch';
      if (tookLead) {
        item.highlightLabel = remSec <= 45 ? '读秒关键反超' : '末节关键反超';
      } else if (tiedGame) {
        item.highlightLabel = '末节关键追平';
      } else if (item.scoreValue === 3 && remSec <= 75) {
        item.highlightLabel = '致命关键三分';
      } else {
        item.highlightLabel = '关键时刻得分';
      }
      continue;
    }

    // 2. And-One
    if (isAndOne) {
      item.highlight = 'and_one';
      item.highlightLabel = item.scoreValue === 3 ? '逆天 3+1 打四分' : '强硬 2+1 打三分';
      continue;
    }

    // 3. Monster Dunk / Alley-Oop
    if (item.scoreValue === 2 && /暴扣|补扣/.test(item.textCn)) {
      item.highlight = 'dunk';
      item.highlightLabel = /空接/.test(item.textCn)
        ? '空接炸筐暴扣'
        : /补扣/.test(item.textCn)
        ? '惊天单臂补扣'
        : '雷霆炸筐暴扣';
      continue;
    }

    // 4. Deep Three / Splash Three
    if (item.scoreValue === 3) {
      const distMatch = item.textCn.match(/(\d+)尺/);
      const d = distMatch
        ? Number(distMatch[1])
        : item.coord
        ? Math.round(Math.hypot(item.coord.x - 25, Math.max(0, item.coord.y)))
        : 24;
      if (d >= 27 || /撤步三分|急停三分|追身三分|超远三分/.test(item.textCn)) {
        item.highlight = 'deep_three';
        item.highlightLabel = d >= 28 ? `${d}尺超远穿云箭` : '高难穿云三分';
      } else {
        item.highlight = 'three';
        item.highlightLabel = '三分空心入网';
      }
      continue;
    }

    // 5. Unanswered Scoring Wave (crossing 8-0+)
    if (prevRunPts < 8 && runPts >= 8 && item.scoreValue >= 2) {
      item.highlight = 'run';
      item.highlightLabel = `连得${runPts}分攻击波`;
    }
  }

  // Fallback leadFlow from quarter linescores if play-by-play scoring timeline was empty
  if (
    rawScoringTimeline.length <= 1 &&
    game.away.linescores.length > 0 &&
    game.home.linescores.length > 0
  ) {
    let aCum = 0;
    let hCum = 0;
    const qLen = Math.min(game.away.linescores.length, game.home.linescores.length);
    for (let q = 0; q < qLen; q++) {
      aCum += game.away.linescores[q] || 0;
      hCum += game.home.linescores[q] || 0;
      const pNum = q + 1;
      rawScoringTimeline.push({
        sec: pNum <= 4 ? pNum * 720 : 2880 + (pNum - 4) * 300,
        period: pNum,
        clock: '0:00',
        awayScore: aCum,
        homeScore: hCum,
        margin: hCum - aCum,
      });
    }
  } else if (
    rawScoringTimeline.length > 1 &&
    game.away.score !== null &&
    game.home.score !== null
  ) {
    const last = rawScoringTimeline[rawScoringTimeline.length - 1];
    if (last.awayScore !== game.away.score || last.homeScore !== game.home.score) {
      const endSec =
        game.state === 'post'
          ? game.period <= 4
            ? 2880
            : 2880 + (game.period - 4) * 300
          : periodClockToElapsedSec(game.period || 4, game.displayClock || '0:00');
      rawScoringTimeline.push({
        sec: Math.max(last.sec, endSec),
        period: Math.max(1, game.period || last.period),
        clock: game.state === 'post' ? '0:00' : game.displayClock || '0:00',
        awayScore: game.away.score,
        homeScore: game.home.score,
        margin: game.home.score - game.away.score,
      });
    }
  }

  // Compute summary metrics across full timeline
  let maxAwayLead = 0;
  let maxHomeLead = 0;
  let leadChanges = 0;
  let ties = 0;
  let lastLeaderSign = 0;
  let maxHomeIdx = 0;
  let maxAwayIdx = 0;

  for (let i = 1; i < rawScoringTimeline.length; i++) {
    const pt = rawScoringTimeline[i];
    const prev = rawScoringTimeline[i - 1];
    if (pt.margin > maxHomeLead) {
      maxHomeLead = pt.margin;
      maxHomeIdx = i;
    }
    if (-pt.margin > maxAwayLead) {
      maxAwayLead = -pt.margin;
      maxAwayIdx = i;
    }
    if (pt.margin === 0 && prev.margin !== 0) {
      ties += 1;
    }
    const sign = Math.sign(pt.margin);
    if (sign !== 0) {
      if (lastLeaderSign !== 0 && sign !== lastLeaderSign) {
        leadChanges += 1;
      }
      lastLeaderSign = sign;
    }
  }

  // Detect strongest scoring run within <= 330s game window
  let bestRun: GameFlowSummary['bestRun'] = null;
  let bestRunRank = 0;
  for (let i = 0; i < rawScoringTimeline.length; i++) {
    for (let j = i + 1; j < rawScoringTimeline.length; j++) {
      const dt = rawScoringTimeline[j].sec - rawScoringTimeline[i].sec;
      if (dt > 330) break;
      const hGain = rawScoringTimeline[j].homeScore - rawScoringTimeline[i].homeScore;
      const aGain = rawScoringTimeline[j].awayScore - rawScoringTimeline[i].awayScore;

      if (hGain >= 8 && aGain <= 3 && hGain - aGain >= 7) {
        const rank = (hGain - aGain) * 12 + hGain - aGain * 3;
        if (rank > bestRunRank) {
          bestRunRank = rank;
          const pNum = rawScoringTimeline[j].period;
          bestRun = {
            side: 'home',
            ptsFor: hGain,
            ptsAgainst: aGain,
            periodLabel: pNum <= 4 ? `Q${pNum}` : `OT${pNum - 4}`,
          };
        }
      }
      if (aGain >= 8 && hGain <= 3 && aGain - hGain >= 7) {
        const rank = (aGain - hGain) * 12 + aGain - hGain * 3;
        if (rank > bestRunRank) {
          bestRunRank = rank;
          const pNum = rawScoringTimeline[j].period;
          bestRun = {
            side: 'away',
            ptsFor: aGain,
            ptsAgainst: hGain,
            periodLabel: pNum <= 4 ? `Q${pNum}` : `OT${pNum - 4}`,
          };
        }
      }
    }
  }

  // Downsample leadFlow to <= 96 crisp points while keeping key extrema
  const targetLen = 92;
  let leadFlow: LeadFlowPoint[] = rawScoringTimeline;
  if (rawScoringTimeline.length > targetLen) {
    const keepIndices = new Set<number>([
      0,
      rawScoringTimeline.length - 1,
      maxHomeIdx,
      maxAwayIdx,
    ]);
    const step = (rawScoringTimeline.length - 1) / (targetLen - 1);
    for (let k = 0; k < targetLen; k++) {
      keepIndices.add(Math.round(k * step));
    }
    // Also preserve quarter-change transitions
    for (let i = 1; i < rawScoringTimeline.length; i++) {
      if (rawScoringTimeline[i].period !== rawScoringTimeline[i - 1].period) {
        keepIndices.add(i - 1);
        keepIndices.add(i);
      }
    }
    leadFlow = Array.from(keepIndices)
      .sort((a, b) => a - b)
      .map((idx) => rawScoringTimeline[idx]);
  }

  return {
    shots,
    leadFlow,
    flowSummary: {
      maxAwayLead,
      maxHomeLead,
      leadChanges,
      ties,
      bestRun,
    },
    plays,
  };
}

const PREGAME_STAT_DEFS: {
  name: string;
  labelCn: string;
  isPct?: boolean;
  lowerBetter?: boolean;
}[] = [
  { name: 'avgPoints', labelCn: '场均得分' },
  { name: 'avgPointsAgainst', labelCn: '场均失分', lowerBetter: true },
  { name: 'fieldGoalPct', labelCn: '投篮命中率', isPct: true },
  { name: 'threePointFieldGoalPct', labelCn: '三分命中率', isPct: true },
  { name: 'avgRebounds', labelCn: '场均篮板' },
  { name: 'avgAssists', labelCn: '场均助攻' },
  { name: 'avgSteals', labelCn: '场均抢断' },
  { name: 'avgBlocks', labelCn: '场均盖帽' },
  { name: 'avgTotalTurnovers', labelCn: '场均失误', lowerBetter: true },
];

const SEVERITY_ORDER: Record<InjurySeverity, number> = {
  out: 0,
  doubtful: 1,
  questionable: 2,
  probable: 3,
};

function formatStreakTextCn(rawStreak: string): { streakCn?: string; isWinStreak?: boolean } {
  const clean = (rawStreak || '').trim().toUpperCase();
  if (!clean || clean === '-') return {};
  if (clean.startsWith('W')) {
    const n = Number(clean.slice(1)) || 1;
    return { streakCn: `${n}连胜`, isWinStreak: true };
  }
  if (clean.startsWith('L')) {
    const n = Number(clean.slice(1)) || 1;
    return { streakCn: `${n}连败`, isWinStreak: false };
  }
  return {};
}

function formatMonthDayShort(isoOrYmd: string): string {
  if (!isoOrYmd) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) {
    const [, m, d] = isoOrYmd.split('-');
    return `${Number(m)}/${d}`;
  }
  const ts = Date.parse(isoOrYmd);
  if (!Number.isFinite(ts)) return '';
  const bjYmd = SHANGHAI_DATE_FMT.format(new Date(ts));
  const [, m, d] = bjYmd.split('-');
  return `${Number(m)}/${d}`;
}

function normalizeRecentScoreText(rawScore: string, result: 'W' | 'L'): string {
  const clean = String(rawScore || '').trim();
  const m = clean.match(/^(\d+)\s*-\s*(\d+)/);
  if (!m) return clean;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return clean;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return result === 'W' ? `${hi}-${lo}` : `${lo}-${hi}`;
}

function parseGamePreview(
  raw: any,
  game: NormalizedGame,
  awayStatMap: Map<string, string>,
  homeStatMap: Map<string, string>
): GamePreviewData {
  // 1. Matchup Win Predictor
  let predictor: GamePreviewData['predictor'];
  const rawHomeProj = Number(raw?.predictor?.homeTeam?.gameProjection);
  const rawAwayProj = Number(raw?.predictor?.awayTeam?.gameProjection);
  if (Number.isFinite(rawHomeProj) && rawHomeProj > 0) {
    const homeWinPct = Math.round(rawHomeProj * 10) / 10;
    const awayWinPct =
      Number.isFinite(rawAwayProj) && rawAwayProj > 0
        ? Math.round(rawAwayProj * 10) / 10
        : Math.round((100 - homeWinPct) * 10) / 10;
    predictor = { awayWinPct, homeWinPct };
  }

  const headerCompetitors: any[] = Array.isArray(raw?.header?.competitions?.[0]?.competitors)
    ? raw.header.competitions[0].competitors
    : [];
  const rawInjuries: any[] = Array.isArray(raw?.injuries) ? raw.injuries : [];
  const rawLeaders: any[] = Array.isArray(raw?.leaders) ? raw.leaders : [];
  const rawLastFive: any[] = Array.isArray(raw?.lastFiveGames) ? raw.lastFiveGames : [];

  const matchTeamEntry = (arr: any[], sideTeam: TeamSide) =>
    arr.find((item) => {
      const t = item?.team || item;
      if (t?.id && String(t.id) === sideTeam.id) return true;
      if (t?.abbreviation) {
        return resolveTeamMeta(t.abbreviation).abbr === sideTeam.abbr;
      }
      return false;
    });

  const buildTeamProfile = (
    side: 'away' | 'home',
    sideTeam: TeamSide,
    statMap: Map<string, string>
  ): NbaTeamPreviewProfile => {
    const comp =
      headerCompetitors.find(
        (c) => String(c?.id || c?.team?.id || '') === sideTeam.id || c?.homeAway === side
      ) || null;
    const records: any[] = Array.isArray(comp?.record)
      ? comp.record
      : Array.isArray(comp?.records)
      ? comp.records
      : [];

    const findRec = (...types: string[]) => {
      for (const tp of types) {
        const hit = records.find(
          (r) =>
            String(r?.type || '').toLowerCase() === tp.toLowerCase() ||
            String(r?.name || '').toLowerCase() === tp.toLowerCase()
        );
        if (hit?.summary || hit?.displayValue) {
          return String(hit.summary || hit.displayValue);
        }
      }
      return '';
    };

    const splitRec = side === 'away' ? findRec('road', 'away') : findRec('home');
    const splitLabelCn = splitRec
      ? `${side === 'away' ? '客场' : '主场'} ${splitRec}`
      : side === 'away'
      ? '客场作战'
      : '主场作战';
    const vsConf = findRec('vsconf');
    const confRecord = vsConf ? `分区 ${vsConf}` : undefined;

    const last10 = statMap.get('Last Ten Games') || undefined;
    const streakFromStats = formatStreakTextCn(statMap.get('streak') || '');

    // Parse injuries
    const injBlock = matchTeamEntry(rawInjuries, sideTeam);
    const rawTeamInjuries: any[] = Array.isArray(injBlock?.injuries) ? injBlock.injuries : [];
    const injuries: NbaInjuryItem[] = [];
    const injuryByPlayerId = new Map<string, NbaInjuryItem>();

    for (const inj of rawTeamInjuries) {
      const ath = inj?.athlete || {};
      const id = String(ath.id || '');
      const name = String(ath.displayName || ath.fullName || '');
      if (!name) continue;
      const nameCn = resolvePlayerCn(name, ath.shortName || '');
      const headshot =
        typeof ath.headshot === 'string'
          ? ath.headshot
          : ath.headshot?.href ||
            (id ? `https://a.espncdn.com/i/headshots/nba/players/full/${id}.png` : undefined);
      const { severity, statusCn } = translateInjuryStatusCn(
        inj?.status,
        inj?.type?.abbreviation
      );
      const reasonCn = translateInjuryReasonCn(inj?.details);
      const returnDate = inj?.details?.returnDate
        ? formatMonthDayShort(String(inj.details.returnDate))
        : undefined;

      const item: NbaInjuryItem = {
        id: id || `${sideTeam.abbr}-${name}`,
        name,
        nameCn,
        headshot,
        jersey: ath.jersey ? String(ath.jersey) : undefined,
        position: ath.position?.abbreviation ? String(ath.position.abbreviation) : '',
        severity,
        statusCn,
        reasonCn,
        returnDate,
      };
      injuries.push(item);
      if (id) injuryByPlayerId.set(id, item);
    }

    injuries.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

    // Parse season/game leaders
    const leaderBlock = matchTeamEntry(rawLeaders, sideTeam);
    const rawLeaderCats: any[] = Array.isArray(leaderBlock?.leaders) ? leaderBlock.leaders : [];
    const leaders: NbaSeasonLeaderItem[] = [];

    const subStatLabelMap: Record<string, { label: string; suffix?: string }> = {
      fieldGoalPct: { label: '投篮', suffix: '%' },
      threePointFieldGoalPct: { label: '三分', suffix: '%' },
      freeThrowPct: { label: '罚球', suffix: '%' },
      avgMinutes: { label: '时间', suffix: "'" },
      avgTurnovers: { label: '失误' },
      avgDefensiveRebounds: { label: '后板' },
      avgOffensiveRebounds: { label: '前板' },
    };

    const wantedCats: {
      matchNames: string[];
      category: NbaSeasonLeaderItem['category'];
      seasonLabel: string;
      liveLabel: string;
      unitCn: string;
    }[] = [
      {
        matchNames: ['pointsPerGame', 'points'],
        category: 'points',
        seasonLabel: '场均得分',
        liveLabel: '本场得分',
        unitCn: '分',
      },
      {
        matchNames: ['assistsPerGame', 'assists'],
        category: 'assists',
        seasonLabel: '场均助攻',
        liveLabel: '本场助攻',
        unitCn: '助',
      },
      {
        matchNames: ['reboundsPerGame', 'rebounds'],
        category: 'rebounds',
        seasonLabel: '场均篮板',
        liveLabel: '本场篮板',
        unitCn: '板',
      },
    ];

    for (const wc of wantedCats) {
      const catEntry = rawLeaderCats.find((c) => wc.matchNames.includes(String(c?.name || '')));
      const top = catEntry?.leaders?.[0];
      const ath = top?.athlete;
      if (!top || !ath) continue;

      const isPerGame =
        /pergame/i.test(String(catEntry?.name || '')) ||
        /ppg|apg|rpg/i.test(String(top?.mainStat?.label || ''));
      const pid = String(ath.id || '');
      const pName = String(ath.displayName || ath.fullName || '');
      const pNameCn = resolvePlayerCn(pName, ath.shortName || '');
      const pHeadshot =
        typeof ath.headshot === 'string'
          ? ath.headshot
          : ath.headshot?.href ||
            (pid ? `https://a.espncdn.com/i/headshots/nba/players/full/${pid}.png` : undefined);

      const dispVal = String(top?.mainStat?.value ?? top?.displayValue ?? '0');
      const numVal = parseFloat(dispVal) || 0;

      const subStats: { label: string; value: string }[] = [];
      if (Array.isArray(top.statistics)) {
        for (const st of top.statistics) {
          const meta = subStatLabelMap[String(st?.name || '')];
          if (!meta || st?.displayValue === undefined) continue;
          subStats.push({
            label: meta.label,
            value: `${st.displayValue}${meta.suffix || ''}`,
          });
          if (subStats.length >= 2) break;
        }
      }

      const injHit = pid ? injuryByPlayerId.get(pid) : undefined;
      leaders.push({
        category: wc.category,
        labelCn: isPerGame ? wc.seasonLabel : wc.liveLabel,
        unitCn: wc.unitCn,
        value: numVal,
        displayValue: dispVal,
        subStats,
        player: {
          id: pid,
          name: pName,
          nameCn: pNameCn,
          headshot: pHeadshot,
          jersey: ath.jersey ? String(ath.jersey) : undefined,
          position: ath.position?.abbreviation ? String(ath.position.abbreviation) : '',
        },
        injuryStatusCn: injHit?.statusCn,
        injurySeverity: injHit?.severity,
      });
    }

    // Parse recent 5 games (sorted oldest -> newest)
    const lfBlock = matchTeamEntry(rawLastFive, sideTeam);
    const rawEvents: any[] = Array.isArray(lfBlock?.events) ? lfBlock.events : [];
    const sortedRecent = [...rawEvents]
      .filter((e) => e?.gameResult === 'W' || e?.gameResult === 'L')
      .sort((a, b) => (Date.parse(a?.gameDate || '') || 0) - (Date.parse(b?.gameDate || '') || 0))
      .slice(-5);

    const recentGames: NbaRecentGameItem[] = sortedRecent.map((ev) => {
      const opp = ev?.opponent || {};
      const oppMeta = resolveTeamMeta(opp.abbreviation || '', opp.displayName || '');
      const atVs = String(ev?.atVs || '').trim().toLowerCase();
      const isHome = atVs !== '@' && atVs !== 'at';
      const result: 'W' | 'L' = String(ev?.gameResult || '').toUpperCase() === 'W' ? 'W' : 'L';
      return {
        eventId: String(ev?.id || ''),
        date: formatMonthDayShort(String(ev?.gameDate || '')),
        isHome,
        opponentAbbr: oppMeta.abbr,
        opponentNameCn: oppMeta.nameCn,
        result,
        scoreText: normalizeRecentScoreText(String(ev?.score || ''), result),
      };
    });

    // Derive streak fallback from recentGames if boxscore didn't carry streak
    let streakCn = streakFromStats.streakCn;
    let isWinStreak = streakFromStats.isWinStreak;
    if (!streakCn && recentGames.length > 0) {
      const lastRes = recentGames[recentGames.length - 1].result;
      let count = 0;
      for (let i = recentGames.length - 1; i >= 0; i--) {
        if (recentGames[i].result === lastRes) count += 1;
        else break;
      }
      if (count > 0) {
        streakCn = lastRes === 'W' ? `${count}连胜` : `${count}连败`;
        isWinStreak = lastRes === 'W';
      }
    }

    return {
      splitLabelCn,
      confRecord,
      last10,
      streakCn,
      isWinStreak,
      injuries,
      leaders,
      recentGames,
    };
  };

  // 2. Pre-game Season Averages Comparison Bars
  const seasonStats: TeamComparisonStat[] = [];
  for (const def of PREGAME_STAT_DEFS) {
    const aRaw = awayStatMap.get(def.name);
    const hRaw = homeStatMap.get(def.name);
    if (aRaw === undefined && hRaw === undefined) continue;
    const aVal = parseFloat(aRaw ?? '0') || 0;
    const hVal = parseFloat(hRaw ?? '0') || 0;
    if (aVal === 0 && hVal === 0) continue;
    seasonStats.push({
      key: def.name,
      labelCn: def.labelCn,
      awayDisplay: def.isPct ? `${aRaw}%` : String(aRaw ?? '0'),
      homeDisplay: def.isPct ? `${hRaw}%` : String(hRaw ?? '0'),
      awayValue: aVal,
      homeValue: hVal,
      lowerBetter: def.lowerBetter,
    });
  }

  // 3. Season Head-to-Head Series
  let seasonSeries: NbaSeasonSeriesSummary | null = null;
  const rawSs = Array.isArray(raw?.seasonseries) ? raw.seasonseries[0] : null;
  if (rawSs && Array.isArray(rawSs.events) && rawSs.events.length > 0) {
    const sortedSsEvents = [...rawSs.events].sort(
      (a, b) => (Date.parse(a?.date || '') || 0) - (Date.parse(b?.date || '') || 0)
    );
    let awayWins = 0;
    let homeWins = 0;
    let completedCount = 0;

    const seriesGames: NbaSeasonSeriesGame[] = sortedSsEvents.map((ev) => {
      const evId = String(ev?.id || '');
      const rawState = String(ev?.statusType?.state || ev?.status || 'pre');
      const st: GameState = rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';

      const comps: any[] = Array.isArray(ev?.competitors) ? ev.competitors : [];
      const aComp = comps.find((c) => c?.homeAway === 'away') || comps[1] || comps[0];
      const hComp = comps.find((c) => c?.homeAway === 'home') || comps[0];
      const aMeta = resolveTeamMeta(aComp?.team?.abbreviation || '', aComp?.team?.displayName || '');
      const hMeta = resolveTeamMeta(hComp?.team?.abbreviation || '', hComp?.team?.displayName || '');

      const aScore = st !== 'pre' && aComp?.score !== undefined ? Number(aComp.score) : null;
      const hScore = st !== 'pre' && hComp?.score !== undefined ? Number(hComp.score) : null;

      let winnerAbbr: string | undefined;
      if (st === 'post') {
        completedCount += 1;
        if (aComp?.winner) winnerAbbr = aMeta.abbr;
        else if (hComp?.winner) winnerAbbr = hMeta.abbr;
        else if (aScore !== null && hScore !== null && aScore !== hScore) {
          winnerAbbr = aScore > hScore ? aMeta.abbr : hMeta.abbr;
        }
        if (winnerAbbr === game.away.abbr) awayWins += 1;
        else if (winnerAbbr === game.home.abbr) homeWins += 1;
      }

      const ts = Date.parse(ev?.date || '');
      const bjDate = Number.isFinite(ts) ? SHANGHAI_DATE_FMT.format(new Date(ts)) : '';

      return {
        id: evId,
        beijingDate: bjDate,
        dateShort: formatMonthDayShort(bjDate || String(ev?.date || '')),
        state: st,
        awayAbbr: aMeta.abbr,
        awayNameCn: aMeta.nameCn,
        homeAbbr: hMeta.abbr,
        homeNameCn: hMeta.nameCn,
        awayScore: Number.isFinite(aScore) ? aScore : null,
        homeScore: Number.isFinite(hScore) ? hScore : null,
        winnerAbbr,
        isCurrentGame: evId === game.id,
      };
    });

    let summaryCn = `本季首次交锋 · 系列赛共 ${seriesGames.length} 场`;
    if (completedCount > 0) {
      if (awayWins > homeWins) {
        summaryCn = `${game.away.nameCn} 本季交手 ${awayWins} - ${homeWins} 领先`;
      } else if (homeWins > awayWins) {
        summaryCn = `${game.home.nameCn} 本季交手 ${homeWins} - ${awayWins} 领先`;
      } else {
        summaryCn = `本季交手战成 ${awayWins} - ${homeWins} 平`;
      }
    }

    seasonSeries = {
      awayWins,
      homeWins,
      totalPlanned: seriesGames.length,
      completedCount,
      summaryCn,
      games: seriesGames,
    };
  }

  return {
    predictor,
    away: buildTeamProfile('away', game.away, awayStatMap),
    home: buildTeamProfile('home', game.home, homeStatMap),
    seasonStats,
    seasonSeries,
  };
}

type PeriodSplitKey = Exclude<BoxscorePeriodKey, 'all'>;

interface PlayerAccum {
  pts: number;
  reb: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  to: number;
  pf: number;
  fgM: number;
  fgA: number;
  fg3M: number;
  fg3A: number;
  ftM: number;
  ftA: number;
  touched: boolean;
}

function computePeriodBoxscoreSplits(
  rawPlays: any[],
  awayPlayers: PlayerStatLine[],
  homePlayers: PlayerStatLine[]
): Partial<Record<PeriodSplitKey, PeriodBoxscoreGroup>> {
  if (!Array.isArray(rawPlays) || rawPlays.length === 0) return {};

  const allRoster = [...awayPlayers, ...homePlayers].filter((p) => !p.didNotPlay);
  if (allRoster.length === 0) return {};

  const idByLowerName = new Map<string, string>();
  const validIds = new Set<string>();
  for (const p of allRoster) {
    validIds.add(p.id);
    if (p.name) idByLowerName.set(p.name.toLowerCase(), p.id);
    if (p.shortName) idByLowerName.set(p.shortName.toLowerCase(), p.id);
  }

  const buckets = new Map<PeriodSplitKey, Map<string, PlayerAccum>>();
  const getAccum = (key: PeriodSplitKey, pid: string): PlayerAccum | null => {
    if (!pid || !validIds.has(pid)) return null;
    let bMap = buckets.get(key);
    if (!bMap) {
      bMap = new Map();
      buckets.set(key, bMap);
    }
    let acc = bMap.get(pid);
    if (!acc) {
      acc = {
        pts: 0,
        reb: 0,
        oreb: 0,
        dreb: 0,
        ast: 0,
        stl: 0,
        blk: 0,
        to: 0,
        pf: 0,
        fgM: 0,
        fgA: 0,
        fg3M: 0,
        fg3A: 0,
        ftM: 0,
        ftA: 0,
        touched: false,
      };
      bMap.set(pid, acc);
    }
    acc.touched = true;
    return acc;
  };

  let prevAway = 0;
  let prevHome = 0;

  for (const p of rawPlays) {
    if (!p) continue;
    const period = Number(p?.period?.number || 1);
    const clock = String(p?.clock?.displayValue || '0:00');
    const remSec = clockToRemSec(clock, period);
    const marginBefore = Math.abs(prevHome - prevAway);

    const aScore = Number(p?.awayScore);
    const hScore = Number(p?.homeScore);
    if (Number.isFinite(aScore) && Number.isFinite(hScore)) {
      prevAway = aScore;
      prevHome = hScore;
    }

    const pKey: PeriodSplitKey =
      period === 1
        ? 'q1'
        : period === 2
        ? 'q2'
        : period === 3
        ? 'q3'
        : period === 4
        ? 'q4'
        : 'ot';
    const isClutch = period >= 4 && remSec <= 300 && marginBefore <= 5;
    const targetKeys: PeriodSplitKey[] = isClutch ? [pKey, 'clutch'] : [pKey];

    const typeText = String(p?.type?.text || '').trim();
    const playText = String(p?.text || '').trim();
    const combined = `${typeText} ${playText}`;
    if (!playText && !typeText) continue;

    const p0Id = String(p?.participants?.[0]?.athlete?.id || '');
    const p1Id = String(p?.participants?.[1]?.athlete?.id || '');
    const made = Boolean(p.scoringPlay);
    const isFreeThrow =
      /free throw/i.test(combined) ||
      Number(p?.pointsAttempted) === 1 ||
      Number(p?.scoreValue) === 1;

    const applyToTargets = (fn: (k: PeriodSplitKey) => void) => {
      for (const k of targetKeys) fn(k);
    };

    const blockMatch = playText.match(
      /^(.+?)\s+blocks\s+(.+?)\s*(?:'s|’s|\s+two|\s+three|\s+driving|\s+running|\s+jump|\s+layup|\s+dunk)/i
    );

    if (blockMatch && !made) {
      const blockerId =
        idByLowerName.get(blockMatch[1].trim().toLowerCase()) || p0Id;
      const shooterId =
        idByLowerName.get(blockMatch[2].trim().toLowerCase()) || p1Id;
      const is3 =
        Number(p?.pointsAttempted) === 3 || /three point|3-pt|3pt/i.test(combined);
      applyToTargets((k) => {
        const bAcc = getAccum(k, blockerId);
        if (bAcc) bAcc.blk += 1;
        const sAcc = getAccum(k, shooterId);
        if (sAcc) {
          sAcc.fgA += 1;
          if (is3) sAcc.fg3A += 1;
        }
      });
    } else if (p.shootingPlay && !isFreeThrow) {
      const is3 =
        Number(p?.scoreValue) === 3 ||
        Number(p?.pointsAttempted) === 3 ||
        /three point|3-pt|3pt/i.test(combined);
      const pts = is3 ? 3 : 2;
      let astId = '';
      if (made && /assists?/i.test(playText)) {
        if (p1Id && validIds.has(p1Id)) {
          astId = p1Id;
        } else {
          const astMatch = playText.match(/\(([^)]+?)\s+assists?\)/i);
          if (astMatch) {
            astId = idByLowerName.get(astMatch[1].trim().toLowerCase()) || '';
          }
        }
      }
      applyToTargets((k) => {
        const sAcc = getAccum(k, p0Id);
        if (sAcc) {
          sAcc.fgA += 1;
          if (is3) sAcc.fg3A += 1;
          if (made) {
            sAcc.fgM += 1;
            if (is3) sAcc.fg3M += 1;
            sAcc.pts += pts;
          }
        }
        if (astId) {
          const aAcc = getAccum(k, astId);
          if (aAcc) aAcc.ast += 1;
        }
      });
    } else if (isFreeThrow) {
      const isTech = /technical/i.test(combined);
      applyToTargets((k) => {
        const sAcc = getAccum(k, p0Id);
        if (sAcc) {
          if (!isTech || made) sAcc.ftA += 1;
          if (made) {
            sAcc.ftM += 1;
            sAcc.pts += 1;
          }
        }
      });
    } else if (/rebound/i.test(combined) && p0Id) {
      const isOff = /offensive/i.test(combined);
      applyToTargets((k) => {
        const rAcc = getAccum(k, p0Id);
        if (rAcc) {
          rAcc.reb += 1;
          if (isOff) rAcc.oreb += 1;
          else rAcc.dreb += 1;
        }
      });
    } else if (
      /turnover|traveling|bad pass|lost ball|out of bounds|backcourt|double dribble|palming|3-second|5-second|8-second|goaltending/i.test(
        combined
      )
    ) {
      let stlId = '';
      if (/steals?/i.test(playText)) {
        if (p1Id && validIds.has(p1Id)) {
          stlId = p1Id;
        } else {
          const stMatch = playText.match(/\(([^)]+?)\s+steals?\)/i);
          if (stMatch) {
            stlId = idByLowerName.get(stMatch[1].trim().toLowerCase()) || '';
          }
        }
      }
      applyToTargets((k) => {
        if (p0Id && !/goaltending/i.test(combined)) {
          const tAcc = getAccum(k, p0Id);
          if (tAcc) tAcc.to += 1;
        }
        if (stlId) {
          const stAcc = getAccum(k, stlId);
          if (stAcc) stAcc.stl += 1;
        }
      });
    } else if (/foul/i.test(combined) && !/technical/i.test(combined) && p0Id) {
      applyToTargets((k) => {
        const fAcc = getAccum(k, p0Id);
        if (fAcc) fAcc.pf += 1;
      });
    }
  }

  const buildSideSlice = (
    roster: PlayerStatLine[],
    bMap: Map<string, PlayerAccum>
  ) => {
    let tPts = 0;
    let tReb = 0;
    let tAst = 0;
    let tStl = 0;
    let tBlk = 0;
    let tFgM = 0;
    let tFgA = 0;
    let tFg3M = 0;
    let tFg3A = 0;
    let tFtM = 0;
    let tFtA = 0;

    const rows: PlayerStatLine[] = [];
    for (const base of roster) {
      if (base.didNotPlay) continue;
      const acc = bMap.get(base.id);
      if (!acc || !acc.touched) continue;

      tPts += acc.pts;
      tReb += acc.reb;
      tAst += acc.ast;
      tStl += acc.stl;
      tBlk += acc.blk;
      tFgM += acc.fgM;
      tFgA += acc.fgA;
      tFg3M += acc.fg3M;
      tFg3A += acc.fg3A;
      tFtM += acc.ftM;
      tFtA += acc.ftA;

      rows.push({
        ...base,
        min: '—',
        pts: acc.pts,
        reb: acc.reb,
        oreb: acc.oreb,
        dreb: acc.dreb,
        ast: acc.ast,
        stl: acc.stl,
        blk: acc.blk,
        to: acc.to,
        pf: acc.pf,
        fg: `${acc.fgM}-${acc.fgA}`,
        fg3: `${acc.fg3M}-${acc.fg3A}`,
        ft: `${acc.ftM}-${acc.ftA}`,
        plusMinus: '0',
      });
    }

    rows.sort((a, b) => {
      if (a.starter !== b.starter) return a.starter ? -1 : 1;
      return b.pts - a.pts || b.reb - a.reb || b.ast - a.ast;
    });

    const totals: Record<string, string> = {
      PTS: String(tPts),
      REB: String(tReb),
      AST: String(tAst),
      STL: String(tStl),
      BLK: String(tBlk),
      FG: `${tFgM}-${tFgA}`,
      '3PT': `${tFg3M}-${tFg3A}`,
      FT: `${tFtM}-${tFtA}`,
    };

    return { players: rows, totals };
  };

  const result: Partial<Record<PeriodSplitKey, PeriodBoxscoreGroup>> = {};
  for (const [k, bMap] of buckets.entries()) {
    const awaySlice = buildSideSlice(awayPlayers, bMap);
    const homeSlice = buildSideSlice(homePlayers, bMap);
    if (awaySlice.players.length > 0 || homeSlice.players.length > 0) {
      result[k] = { away: awaySlice, home: homeSlice };
    }
  }
  return result;
}

export async function getGameDetail(
  eventId: string,
  simulate = false,
  opts?: { allowStale?: boolean }
): Promise<GameDetailResponse> {
  const { data: baseDetail } = await apiCache.getOrFetch(
    `nba:detail:v7:${eventId}`,
    8_000,
    async () => {
      const raw = await fetchJson(`${ESPN_SUMMARY_URL}?event=${encodeURIComponent(eventId)}`);

      const headerComp = raw?.header?.competitions?.[0];
      const headerEv = headerComp
        ? {
            id: eventId,
            date: headerComp.date || new Date().toISOString(),
            status: headerComp.status,
            competitions: [headerComp],
          }
        : null;

      const game = headerEv ? normalizeEvent(headerEv) : null;
      if (!game) {
        throw new Error(`Game ${eventId} not found`);
      }

      // Extract team comparison stats
      const bsTeams: any[] = Array.isArray(raw?.boxscore?.teams) ? raw.boxscore.teams : [];
      const awayTeamBs =
        bsTeams.find((t) => String(t?.team?.id) === game.away.id || t?.homeAway === 'away') ||
        bsTeams[0];
      const homeTeamBs =
        bsTeams.find((t) => String(t?.team?.id) === game.home.id || t?.homeAway === 'home') ||
        bsTeams[1];

      const buildStatMap = (tObj: any) => {
        const m = new Map<string, string>();
        for (const s of tObj?.statistics || []) {
          if (s?.name) m.set(s.name, String(s.displayValue ?? '0'));
        }
        return m;
      };

      const awayMap = buildStatMap(awayTeamBs);
      const homeMap = buildStatMap(homeTeamBs);

      const teamStats: TeamComparisonStat[] = [];
      for (const def of TEAM_STAT_DEFS) {
        const aRaw = awayMap.get(def.name);
        const hRaw = homeMap.get(def.name);
        if (aRaw === undefined && hRaw === undefined) continue;

        if (def.pctName) {
          const aPct = Number(awayMap.get(def.pctName) ?? 0);
          const hPct = Number(homeMap.get(def.pctName) ?? 0);
          teamStats.push({
            key: def.name,
            labelCn: def.labelCn,
            awayDisplay: `${aRaw ?? '0-0'} (${aPct.toFixed(0)}%)`,
            homeDisplay: `${hRaw ?? '0-0'} (${hPct.toFixed(0)}%)`,
            awayValue: aPct,
            homeValue: hPct,
          });
        } else {
          const aVal = Number(aRaw ?? 0);
          const hVal = Number(hRaw ?? 0);
          teamStats.push({
            key: def.name,
            labelCn: def.labelCn,
            awayDisplay: String(aRaw ?? '0'),
            homeDisplay: String(hRaw ?? '0'),
            awayValue: aVal,
            homeValue: hVal,
          });
        }
      }

      // Extract player box scores
      const bsPlayers: any[] = Array.isArray(raw?.boxscore?.players) ? raw.boxscore.players : [];
      const awayPGroup =
        bsPlayers.find((p) => String(p?.team?.id) === game.away.id) || bsPlayers[0];
      const homePGroup =
        bsPlayers.find((p) => String(p?.team?.id) === game.home.id) || bsPlayers[1];

      const awayBox = parsePlayersGroup(awayPGroup);
      const homeBox = parsePlayersGroup(homePGroup);

      // Downsample win probability series to ~72 crisp points
      const rawWp: any[] = Array.isArray(raw?.winprobability) ? raw.winprobability : [];
      const winProbSeries: WinProbPoint[] = [];
      if (rawWp.length > 0) {
        const targetPoints = 72;
        const step = Math.max(1, Math.floor(rawWp.length / targetPoints));
        for (let i = 0; i < rawWp.length; i += step) {
          const pct = Math.round(Number(rawWp[i]?.homeWinPercentage ?? 0.5) * 1000) / 10;
          winProbSeries.push({ index: winProbSeries.length, homePct: pct });
        }
        const lastPct =
          Math.round(Number(rawWp[rawWp.length - 1]?.homeWinPercentage ?? 0.5) * 1000) / 10;
        if (winProbSeries[winProbSeries.length - 1]?.homePct !== lastPct) {
          winProbSeries.push({ index: winProbSeries.length, homePct: lastPct });
        }
      }

      const rawPlays: any[] = Array.isArray(raw?.plays) ? raw.plays : [];
      const { shots, leadFlow, flowSummary, plays } = parsePlaysForVisuals(
        rawPlays,
        game,
        awayBox.players,
        homeBox.players
      );
      const periodSplits = computePeriodBoxscoreSplits(
        rawPlays,
        awayBox.players,
        homeBox.players
      );

      const preview = parseGamePreview(raw, game, awayMap, homeMap);
      const refinedExcitement = refineExcitementWithFlow(
        game.excitement,
        game,
        flowSummary,
        plays
      );
      if (refinedExcitement) {
        game.excitement = refinedExcitement;
      }

      return {
        game,
        teamStats,
        boxscore: {
          away: awayBox,
          home: homeBox,
        },
        periodSplits,
        winProbSeries,
        shots,
        leadFlow,
        flowSummary,
        plays,
        preview,
        fetchedAt: new Date().toISOString(),
      } satisfies GameDetailResponse;
    },
    {
      staleMs: 120_000,
      allowStale: opts?.allowStale ?? true,
      resolvePolicy: (detail) => {
        const hasBox =
          detail.boxscore.away.players.length > 0 || detail.boxscore.home.players.length > 0;
        if (detail.game.state === 'post' && hasBox) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (detail.game.state === 'in') {
          return { ttlMs: 5_000, staleMs: 20_000, persist: false };
        }
        return { ttlMs: 180_000, staleMs: 900_000 };
      },
    }
  );

  // Apply live replay simulation overlay if active for this game (without mutating cached snapshot)
  if (simulate && simStore.has(eventId)) {
    const simGame = stepSimForGame(baseDetail.game);
    const st = simStore.get(eventId)!;

    const applyBoosts = (side: 'away' | 'home', players: PlayerStatLine[]) =>
      players.map((p, idx) => {
        const key = `${side}:${p.nameCn}`;
        const boost = st.playerBoosts[key];
        if (!boost && idx > 0) return p;
        const extraPts = boost?.pts ?? 0;
        const extraReb = boost?.reb ?? 0;
        const extraAst = boost?.ast ?? 0;
        return {
          ...p,
          pts: Math.max(0, p.pts + extraPts),
          reb: p.reb + extraReb,
          ast: p.ast + extraAst,
        };
      });

    const winProbSeries = [...baseDetail.winProbSeries];
    if (winProbSeries.length > 8) {
      const cut = Math.floor(winProbSeries.length * 0.82);
      winProbSeries.splice(cut);
      winProbSeries.push({ index: winProbSeries.length, homePct: simGame.winProbHome ?? 50 });
    } else {
      winProbSeries.push(
        { index: 0, homePct: 50 },
        { index: 1, homePct: simGame.winProbHome ?? 50 }
      );
    }

    const simSec = periodClockToElapsedSec(simGame.period, simGame.displayClock);
    const simLeadFlow = baseDetail.leadFlow.filter((pt) => pt.sec < simSec);
    if (simLeadFlow.length === 0) {
      simLeadFlow.push({
        sec: 0,
        period: 1,
        clock: '12:00',
        awayScore: 0,
        homeScore: 0,
        margin: 0,
      });
    }
    const simAway = simGame.away.score ?? 0;
    const simHome = simGame.home.score ?? 0;
    simLeadFlow.push({
      sec: simSec,
      period: simGame.period,
      clock: simGame.displayClock,
      awayScore: simAway,
      homeScore: simHome,
      margin: simHome - simAway,
    });

    const simShots = baseDetail.shots.slice(0, Math.max(24, Math.floor(baseDetail.shots.length * 0.88)));
    const simPlays = baseDetail.plays.filter((pl) => pl.sec < simSec);
    if (simGame.lastAction && simGame.scoringSide) {
      const is3 = simGame.lastAction.includes('+3');
      const is1 = simGame.lastAction.includes('+1');
      const pts = is3 ? 3 : is1 ? 1 : 2;
      const angle = ((st.clockSec * 17) % 140) - 70;
      const rad = (angle * Math.PI) / 180;
      const dist = is3 ? 26.5 : 5.5 + (st.clockSec % 9);
      const sx = Math.round(Math.max(2, Math.min(48, 25 + Math.sin(rad) * dist)) * 10) / 10;
      const sy = Math.round(Math.max(0.5, Math.min(32, Math.cos(rad) * dist)) * 10) / 10;
      if (!is1) {
        simShots.push({
          id: `sim-${st.clockSec}`,
          period: simGame.period,
          clock: simGame.displayClock,
          side: simGame.scoringSide,
          playerId: '',
          playerNameCn: '',
          x: sx,
          y: sy,
          made: true,
          pts: is3 ? 3 : 2,
          zone: is3 ? 'three' : sy <= 13 ? 'paint' : 'midrange',
          text: simGame.lastAction,
          isClutch: st.clockSec <= 300,
        });
      }
      const simHl: NbaHighlightKind | undefined =
        st.clockSec <= 180 && Math.abs(simHome - simAway) <= 6 && pts >= 2
          ? 'clutch'
          : /暴扣/.test(simGame.lastAction)
          ? 'dunk'
          : is3 && /超远|撤步/.test(simGame.lastAction)
          ? 'deep_three'
          : is3
          ? 'three'
          : undefined;
      simPlays.push({
        id: `sim-play-${st.clockSec}`,
        seq: simPlays.length,
        period: simGame.period,
        clock: simGame.displayClock,
        sec: simSec,
        side: simGame.scoringSide,
        textCn: simGame.lastAction.replace(/\s*\+\d$/, ''),
        awayScore: simAway,
        homeScore: simHome,
        scoringPlay: true,
        scoreValue: pts,
        coord: is1 ? undefined : { x: sx, y: sy },
        highlight: simHl,
        highlightLabel:
          simHl === 'clutch'
            ? '末节关键进球'
            : simHl === 'dunk'
            ? '雷霆炸筐暴扣'
            : simHl === 'deep_three'
            ? '超远穿云三分'
            : simHl === 'three'
            ? '三分空心入网'
            : undefined,
      });
    }

    return {
      game: simGame,
      teamStats: baseDetail.teamStats,
      boxscore: {
        away: {
          players: applyBoosts('away', baseDetail.boxscore.away.players),
          totals: baseDetail.boxscore.away.totals,
        },
        home: {
          players: applyBoosts('home', baseDetail.boxscore.home.players),
          totals: baseDetail.boxscore.home.totals,
        },
      },
      periodSplits: baseDetail.periodSplits,
      winProbSeries,
      shots: simShots,
      leadFlow: simLeadFlow,
      flowSummary: {
        ...baseDetail.flowSummary,
        maxAwayLead: Math.max(baseDetail.flowSummary.maxAwayLead, simAway - simHome),
        maxHomeLead: Math.max(baseDetail.flowSummary.maxHomeLead, simHome - simAway),
      },
      plays: simPlays,
      preview: baseDetail.preview,
      fetchedAt: new Date().toISOString(),
    };
  }

  return baseDetail;
}

// ============================================================
// Conference Standings (East / West)
// ============================================================
export async function getStandings(): Promise<StandingsResponse> {
  const { data } = await apiCache.getOrFetch(
    'espn:standings:nba:v2',
    300_000,
    async () => {
      const raw = await fetchJson(ESPN_STANDINGS_URL);
      const children: any[] = Array.isArray(raw?.children) ? raw.children : [];

      const parseConference = (confObj: any): StandingEntry[] => {
        const entries: any[] = Array.isArray(confObj?.standings?.entries)
          ? confObj.standings.entries
          : [];

        const parsed: StandingEntry[] = entries.map((entry) => {
          const team = entry.team || {};
          const meta = resolveTeamMeta(
            team.abbreviation || '',
            team.shortDisplayName || team.displayName,
            team.color
          );

          const statDisplay = new Map<string, string>();
          const statValue = new Map<string, number>();
          for (const s of entry.stats || []) {
            if (s?.name) {
              statDisplay.set(s.name, String(s.displayValue ?? ''));
              if (typeof s.value === 'number') {
                statValue.set(s.name, s.value);
              }
            }
          }

          const seed = Number(statValue.get('playoffSeed') || 99);
          const wins = Number(statValue.get('wins') || 0);
          const losses = Number(statValue.get('losses') || 0);
          const rawStreak = statDisplay.get('streak') || '-';
          const isWinStreak = rawStreak.startsWith('W');
          const streakCn = rawStreak.startsWith('W')
            ? `${rawStreak.slice(1)}连胜`
            : rawStreak.startsWith('L')
            ? `${rawStreak.slice(1)}连败`
            : rawStreak;

          const ppgStr = statDisplay.get('avgPointsFor') || '-';
          const oppPpgStr = statDisplay.get('avgPointsAgainst') || '-';
          const ppgNum =
            Math.round(
              Number(statValue.get('avgPointsFor') ?? ( parseFloat(ppgStr) || 0 )) * 10
            ) / 10;
          const oppPpgNum =
            Math.round(
              Number(statValue.get('avgPointsAgainst') ?? ( parseFloat(oppPpgStr) || 0 )) * 10
            ) / 10;

          const rawDiff =
            statValue.get('differential') ??
            (ppgNum > 0 && oppPpgNum > 0 ? ppgNum - oppPpgNum : 0);
          const diffNum = Math.round(Number(rawDiff) * 10) / 10;
          const diffStr = diffNum > 0 ? `+${diffNum.toFixed(1)}` : diffNum.toFixed(1);

          return {
            seed,
            team: {
              id: String(team.id || ''),
              abbr: meta.abbr,
              nameCn: meta.nameCn,
              fullNameCn: meta.fullNameCn,
              logo:
                team.logos?.[0]?.href ||
                `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${(team.abbreviation || 'nba').toLowerCase()}.png`,
              color: meta.color,
            },
            wins,
            losses,
            winPct: statDisplay.get('winPercent') || '.000',
            gamesBehind: statDisplay.get('gamesBehind') || '-',
            homeRecord: statDisplay.get('Home') || '-',
            awayRecord: statDisplay.get('Road') || '-',
            last10: statDisplay.get('Last Ten Games') || '-',
            streak: streakCn,
            isWinStreak,
            ppg: ppgNum > 0 ? ppgNum.toFixed(1) : ppgStr,
            oppPpg: oppPpgNum > 0 ? oppPpgNum.toFixed(1) : oppPpgStr,
            ppgNum,
            oppPpgNum,
            diff: diffStr,
            diffNum,
          };
        });

        parsed.sort((a, b) => a.seed - b.seed);
        return parsed;
      };

      const eastConf = children.find((c) =>
        String(c?.name || '').toLowerCase().includes('east')
      );
      const westConf = children.find((c) =>
        String(c?.name || '').toLowerCase().includes('west')
      );

      return {
        east: eastConf ? parseConference(eastConf) : [],
        west: westConf ? parseConference(westConf) : [],
        fetchedAt: new Date().toISOString(),
      };
    },
    3600_000
  );

  return data;
}

// ============================================================
// Player Recent 10-Game Log & Shooting Splits
// ============================================================
function parseMadeAttempted(raw: string): [number, number] {
  if (!raw || !raw.includes('-')) return [0, 0];
  const [m, a] = raw.split('-').map((v) => Number(v) || 0);
  return [m, a];
}

export async function getPlayerGameLog(playerId: string): Promise<PlayerGameLogResponse> {
  const cleanId = String(playerId || '').trim();
  if (!/^\d+$/.test(cleanId)) {
    throw new Error('Invalid NBA athlete ID');
  }

  const { data } = await apiCache.getOrFetch(
    `nba:player:gamelog:v2:${cleanId}`,
    1800_000,
    async () => {
      const [gamelogSettled, bioSettled] = await Promise.allSettled([
        fetchJson(`${ESPN_ATHLETE_GAMELOG_URL}/${cleanId}/gamelog`),
        fetchJson(`${ESPN_ATHLETE_GAMELOG_URL}/${cleanId}`),
      ]);

      if (gamelogSettled.status !== 'fulfilled') {
        throw gamelogSettled.reason;
      }

      const raw = gamelogSettled.value;
      const bio = bioSettled.status === 'fulfilled' ? bioSettled.value?.athlete || {} : {};
      const ath = raw?.athlete || bio || {};

      const teamObj = ath?.team || bio?.team || {};
      const teamMeta = teamObj?.abbreviation
        ? resolveTeamMeta(teamObj.abbreviation, teamObj.shortDisplayName, teamObj.color)
        : undefined;

      const topLabels: string[] = Array.isArray(raw?.labels) && raw.labels.length > 0
        ? raw.labels
        : Array.isArray(raw?.names)
        ? raw.names
        : [];

      const eventsDict: Record<string, any> =
        raw?.events && typeof raw.events === 'object' && !Array.isArray(raw.events)
          ? raw.events
          : {};

      const seasonTypes: any[] = Array.isArray(raw?.seasonTypes) ? raw.seasonTypes : [];
      // Prefer non-preseason categories if available
      const mainSeasonTypes = seasonTypes.filter(
        (st) => !/preseason/i.test(String(st?.displayName || ''))
      );
      const targetSeasonTypes = mainSeasonTypes.length > 0 ? mainSeasonTypes : seasonTypes;

      interface RawCollectedRow {
        timestamp: number;
        item: PlayerGameLogItem;
      }

      const collected: RawCollectedRow[] = [];
      const seenEventIds = new Set<string>();
      let seasonLabel = String(raw?.season?.displayName || targetSeasonTypes[0]?.displayName || '本赛季');

      for (const st of targetSeasonTypes) {
        const categories: any[] = Array.isArray(st?.categories) ? st.categories : [];
        for (const cat of categories) {
          const catEvents: any[] = Array.isArray(cat?.events) ? cat.events : [];
          if (catEvents.length === 0) continue;

          const labels: string[] =
            Array.isArray(cat?.labels) && cat.labels.length > 0
              ? cat.labels
              : Array.isArray(cat?.names) && cat.names.length > 0
              ? cat.names
              : topLabels;

          const findCol = (...candidates: string[]) => {
            for (const c of candidates) {
              const idx = labels.findIndex((l) => String(l).toUpperCase() === c.toUpperCase());
              if (idx >= 0) return idx;
            }
            return -1;
          };

          const iMin = findCol('MIN', 'minutes');
          const iPts = findCol('PTS', 'points');
          const iReb = findCol('REB', 'totalRebounds');
          const iAst = findCol('AST', 'assists');
          const iStl = findCol('STL', 'steals');
          const iBlk = findCol('BLK', 'blocks');
          const iFg = findCol('FG', 'fieldGoalsMade-fieldGoalsAttempted');
          const iFg3 = findCol('3PT', '3P', 'threePointFieldGoalsMade-threePointFieldGoalsAttempted');
          const iFt = findCol('FT', 'freeThrowsMade-freeThrowsAttempted');
          const iPm = findCol('+/-', 'PLUSMINUS', 'plusMinus');

          for (const evRow of catEvents) {
            const evId = String(evRow?.eventId || evRow?.id || '');
            if (!evId || seenEventIds.has(evId)) continue;
            const stats: string[] = Array.isArray(evRow?.stats) ? evRow.stats : [];
            if (stats.length === 0) continue;
            seenEventIds.add(evId);

            const meta = eventsDict[evId] || evRow || {};
            const gameDateIso = String(meta?.gameDate || meta?.date || '');
            const ts = Date.parse(gameDateIso) || 0;
            const dtObj = ts ? new Date(ts) : null;
            const dateShort = dtObj
              ? `${dtObj.getMonth() + 1}/${String(dtObj.getDate()).padStart(2, '0')}`
              : '';

            const opp = meta?.opponent || {};
            const oppMeta = resolveTeamMeta(opp.abbreviation || '', opp.displayName || '');
            const atVs = String(meta?.atVs || '').toLowerCase();
            const isHome = atVs !== '@' && atVs !== 'at';
            const rawRes = String(meta?.gameResult || '').toUpperCase();
            const result: 'W' | 'L' | '' = rawRes === 'W' ? 'W' : rawRes === 'L' ? 'L' : '';

            const getVal = (idx: number) => (idx >= 0 && stats[idx] !== undefined ? String(stats[idx]) : '0');
            const [fgMade, fgAtt] = parseMadeAttempted(getVal(iFg));
            const [fg3Made, fg3Att] = parseMadeAttempted(getVal(iFg3));
            const [ftMade, ftAtt] = parseMadeAttempted(getVal(iFt));
            const minRaw = getVal(iMin);
            const minNum = minRaw.includes(':')
              ? Number(minRaw.split(':')[0]) || 0
              : Number(minRaw) || 0;

            collected.push({
              timestamp: ts,
              item: {
                eventId: evId,
                date: dateShort,
                opponentAbbr: oppMeta.abbr,
                opponentNameCn: oppMeta.nameCn,
                isHome,
                result,
                scoreText: String(meta?.score || ''),
                min: minNum,
                pts: Number(getVal(iPts)) || 0,
                reb: Number(getVal(iReb)) || 0,
                ast: Number(getVal(iAst)) || 0,
                stl: Number(getVal(iStl)) || 0,
                blk: Number(getVal(iBlk)) || 0,
                fgMade,
                fgAtt,
                fg3Made,
                fg3Att,
                ftMade,
                ftAtt,
                plusMinus: Number(getVal(iPm)) || 0,
              },
            });
          }
        }
      }

      // Sort oldest -> newest so left-to-right chart reads naturally forward in time
      collected.sort((a, b) => a.timestamp - b.timestamp);
      const allGames = collected.map((c) => c.item);
      const recent10 = allGames.slice(-10);

      const n = allGames.length || 1;
      let sumPts = 0;
      let sumReb = 0;
      let sumAst = 0;
      let sumFg3M = 0;
      let sumFgM = 0;
      let sumFgA = 0;
      let sumFg3A = 0;
      let sumFtM = 0;
      let sumFtA = 0;

      for (const g of allGames) {
        sumPts += g.pts;
        sumReb += g.reb;
        sumAst += g.ast;
        sumFg3M += g.fg3Made;
        sumFgM += g.fgMade;
        sumFgA += g.fgAtt;
        sumFg3A += g.fg3Att;
        sumFtM += g.ftMade;
        sumFtA += g.ftAtt;
      }

      const round1 = (v: number) => Math.round(v * 10) / 10;
      const fgPct = sumFgA > 0 ? round1((sumFgM / sumFgA) * 100) : 0;
      const fg3Pct = sumFg3A > 0 ? round1((sumFg3M / sumFg3A) * 100) : 0;
      const ftPct = sumFtA > 0 ? round1((sumFtM / sumFtA) * 100) : 0;
      const tsDenom = 2 * (sumFgA + 0.44 * sumFtA);
      const tsPct = tsDenom > 0 ? round1((sumPts / tsDenom) * 100) : 0;

      const displayName = ath.displayName || bio.displayName || '';
      const shortName = ath.shortName || bio.shortName || displayName;

      return {
        playerId: cleanId,
        name: displayName,
        nameCn: resolvePlayerCn(displayName, shortName),
        headshot:
          ath.headshot?.href ||
          bio.headshot?.href ||
          `https://a.espncdn.com/i/headshots/nba/players/full/${cleanId}.png`,
        jersey: ath.jersey || bio.jersey,
        position: ath.position?.abbreviation || bio.position?.abbreviation,
        teamAbbr: teamMeta?.abbr,
        teamNameCn: teamMeta?.nameCn,
        teamColor: teamMeta?.color,
        seasonLabel: seasonLabel.replace(/Regular Season/i, '常规赛').replace(/Postseason/i, '季后赛'),
        averages: {
          gamesCount: allGames.length,
          pts: round1(sumPts / n),
          reb: round1(sumReb / n),
          ast: round1(sumAst / n),
          fg3Made: round1(sumFg3M / n),
          fgPct,
          fg3Pct,
          ftPct,
          tsPct,
        },
        games: recent10,
        fetchedAt: new Date().toISOString(),
      } satisfies PlayerGameLogResponse;
    },
    21600_000
  );

  return data;
}

// ============================================================
// NBA Season Individual League Leaders (PTS, REB, AST, 3PM, STL, BLK)
// ============================================================
export async function getNbaLeaders(): Promise<NbaLeadersResponse> {
  const { data } = await apiCache.getOrFetch(
    'nba:leaders:v1',
    1800_000,
    async () => {
      const raw = await fetchJson(ESPN_LEADERS_V3_URL);
      const rawCats: any[] = Array.isArray(raw?.leaders?.categories)
        ? raw.leaders.categories
        : [];

      const wanted: {
        key: NbaLeaderCategoryKey;
        espnNames: string[];
        labelCn: string;
        shortLabelCn: string;
        unitCn: string;
      }[] = [
        {
          key: 'pts',
          espnNames: ['pointsPerGame'],
          labelCn: '场均得分榜',
          shortLabelCn: '得分王',
          unitCn: '分',
        },
        {
          key: 'reb',
          espnNames: ['reboundsPerGame'],
          labelCn: '场均篮板榜',
          shortLabelCn: '篮板王',
          unitCn: '板',
        },
        {
          key: 'ast',
          espnNames: ['assistsPerGame'],
          labelCn: '场均助攻榜',
          shortLabelCn: '助攻王',
          unitCn: '助',
        },
        {
          key: 'fg3',
          espnNames: ['3PointsMadePerGame', 'threePointFieldGoalsMadePerGame'],
          labelCn: '场均三分命中榜',
          shortLabelCn: '三分王',
          unitCn: '记',
        },
        {
          key: 'stl',
          espnNames: ['stealsPerGame'],
          labelCn: '场均抢断榜',
          shortLabelCn: '抢断王',
          unitCn: '断',
        },
        {
          key: 'blk',
          espnNames: ['blocksPerGame'],
          labelCn: '场均盖帽榜',
          shortLabelCn: '盖帽王',
          unitCn: '帽',
        },
      ];

      const categories: NbaLeagueLeaderCategory[] = [];
      for (const def of wanted) {
        const catObj = rawCats.find((c) => def.espnNames.includes(String(c?.name || '')));
        const rawList: any[] = Array.isArray(catObj?.leaders) ? catObj.leaders : [];
        const rows: NbaLeagueLeaderRow[] = rawList.slice(0, 10).map((item, idx) => {
          const ath = item?.athlete || {};
          const tm = item?.team || {};
          const pid = String(ath.id || '');
          const name = String(ath.displayName || ath.fullName || '');
          const teamMeta = resolveTeamMeta(
            tm.abbreviation || '',
            tm.shortDisplayName || tm.displayName || '',
            tm.color
          );
          return {
            rank: idx + 1,
            playerId: pid,
            name,
            nameCn: resolvePlayerCn(name, ath.shortName || ''),
            headshot:
              ath.headshot?.href ||
              (pid ? `https://a.espncdn.com/i/headshots/nba/players/full/${pid}.png` : ''),
            jersey: ath.jersey ? String(ath.jersey) : undefined,
            position: ath.position?.abbreviation ? String(ath.position.abbreviation) : undefined,
            teamAbbr: teamMeta.abbr,
            teamNameCn: teamMeta.nameCn,
            teamLogo:
              tm.logos?.[0]?.href ||
              `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${(
                tm.abbreviation || 'nba'
              ).toLowerCase()}.png`,
            teamColor: teamMeta.color,
            value: Number(item?.value || parseFloat(item?.displayValue || '0') || 0),
            displayValue: String(item?.displayValue ?? '0'),
          };
        });

        if (rows.length > 0) {
          categories.push({
            key: def.key,
            labelCn: def.labelCn,
            shortLabelCn: def.shortLabelCn,
            unitCn: def.unitCn,
            rows,
          });
        }
      }

      const seasonDisplay = String(raw?.currentSeason?.displayName || '常规赛').replace(
        /Regular Season/i,
        '常规赛'
      );

      return {
        seasonLabel: seasonDisplay,
        categories,
        fetchedAt: new Date().toISOString(),
      };
    },
    7200_000
  );

  return data;
}

// ============================================================
// NBA Team Hub (Schedule + Back-to-Back + NBA Cup + Roster + Injuries)
// ============================================================
async function getLeagueInjuriesCached(): Promise<any[]> {
  const { data } = await apiCache.getOrFetch(
    'nba:injuries:all:v1',
    600_000,
    async () => {
      const json = await fetchJson(ESPN_INJURIES_URL);
      return Array.isArray(json?.injuries) ? json.injuries : [];
    },
    1800_000
  );
  return data;
}

function formatInchesToMeters(displayHeight?: string): string | undefined {
  if (!displayHeight) return undefined;
  const m = String(displayHeight).match(/(\d+)\s*'\s*(\d+)/);
  if (!m) return displayHeight;
  const feet = Number(m[1]) || 0;
  const inches = Number(m[2]) || 0;
  const cm = Math.round((feet * 12 + inches) * 2.54);
  return cm > 150 ? `${(cm / 100).toFixed(2)}m` : displayHeight;
}

export async function getNbaTeamHub(teamKey: string): Promise<NbaTeamHubResponse> {
  const slug = toEspnTeamSlug(teamKey);
  if (!slug) {
    throw new Error('Invalid NBA team identifier');
  }

  const { data } = await apiCache.getOrFetch(
    `nba:team:hub:v1:${slug}`,
    300_000,
    async () => {
      const [standingsSettled, schedSettled, rosterSettled, injSettled] =
        await Promise.allSettled([
          getStandings(),
          fetchJson(`${ESPN_TEAMS_URL}/${encodeURIComponent(slug)}/schedule`),
          fetchJson(`${ESPN_TEAMS_URL}/${encodeURIComponent(slug)}/roster`),
          getLeagueInjuriesCached(),
        ]);

      if (schedSettled.status !== 'fulfilled') {
        throw schedSettled.reason;
      }

      const schedRaw = schedSettled.value;
      const teamRaw = schedRaw?.team || {};
      const teamId = String(teamRaw.id || slug);
      const teamMeta = resolveTeamMeta(
        teamRaw.abbreviation || slug,
        teamRaw.shortDisplayName || teamRaw.displayName || '',
        teamRaw.color
      );

      // Find standing entry in East or West
      let standingHit: StandingEntry | undefined;
      let conferenceCn: string | undefined;
      if (standingsSettled.status === 'fulfilled') {
        const eastHit = standingsSettled.value.east.find(
          (e) => e.team.abbr === teamMeta.abbr || e.team.id === teamId
        );
        if (eastHit) {
          standingHit = eastHit;
          conferenceCn = '东部联盟';
        } else {
          const westHit = standingsSettled.value.west.find(
            (w) => w.team.abbr === teamMeta.abbr || w.team.id === teamId
          );
          if (westHit) {
            standingHit = westHit;
            conferenceCn = '西部联盟';
          }
        }
      }

      // Parse full season schedule events + detect Back-to-Back (B2B) + NBA Cup record
      const rawEvents: any[] = Array.isArray(schedRaw?.events) ? schedRaw.events : [];
      const sortedEvents = [...rawEvents]
        .filter((ev) => Number(ev?.seasonType?.type || 2) !== 1) // exclude preseason
        .sort((a, b) => (Date.parse(a?.date || '') || 0) - (Date.parse(b?.date || '') || 0));

      interface ParsedSchedRow {
        ts: number;
        item: NbaTeamScheduleItem;
        isCupGroup: boolean;
      }

      const parsedRows: ParsedSchedRow[] = [];
      for (let i = 0; i < sortedEvents.length; i++) {
        const ev = sortedEvents[i];
        const comp = ev?.competitions?.[0];
        if (!comp) continue;

        const ts = Date.parse(ev.date || '');
        if (!Number.isFinite(ts)) continue;
        const startDt = new Date(ts);
        const beijingDate = SHANGHAI_DATE_FMT.format(startDt);
        const beijingTime = SHANGHAI_TIME_FMT.format(startDt);

        const rawState = String(comp?.status?.type?.state || 'pre');
        const state: GameState =
          rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';

        const comps: any[] = Array.isArray(comp.competitors) ? comp.competitors : [];
        const selfComp =
          comps.find(
            (c) =>
              String(c?.team?.id || c?.id || '') === teamId ||
              resolveTeamMeta(c?.team?.abbreviation || '').abbr === teamMeta.abbr
          ) || comps[0];
        const oppComp = comps.find((c) => c !== selfComp) || comps[1] || comps[0];

        const oppTeam = oppComp?.team || {};
        const oppMeta = resolveTeamMeta(
          oppTeam.abbreviation || '',
          oppTeam.shortDisplayName || oppTeam.displayName || '',
          oppTeam.color
        );

        const parseScoreVal = (sc: any): number | null => {
          if (sc === null || sc === undefined || sc === '') return null;
          if (typeof sc === 'object') {
            const v = Number(sc.value ?? sc.displayValue);
            return Number.isFinite(v) ? v : null;
          }
          const v = Number(sc);
          return Number.isFinite(v) ? v : null;
        };

        const teamScore = state === 'pre' ? null : parseScoreVal(selfComp?.score);
        const opponentScore = state === 'pre' ? null : parseScoreVal(oppComp?.score);

        let result: 'W' | 'L' | undefined;
        if (state === 'post') {
          if (selfComp?.winner === true) result = 'W';
          else if (oppComp?.winner === true) result = 'L';
          else if (teamScore !== null && opponentScore !== null && teamScore !== opponentScore) {
            result = teamScore > opponentScore ? 'W' : 'L';
          }
        }

        const oppRecords: any[] = Array.isArray(oppComp?.record) ? oppComp.record : [];
        const oppTotalRec =
          oppRecords.find((r) => r?.type === 'total')?.displayValue ||
          oppRecords[0]?.displayValue ||
          undefined;

        const prevTs = parsedRows.length > 0 ? parsedRows[parsedRows.length - 1].ts : 0;
        const hoursSincePrev = prevTs > 0 ? (ts - prevTs) / 3600_000 : 999;
        const isBackToBack = hoursSincePrev > 12 && hoursSincePrev <= 31;

        const rawHeadline = Array.isArray(comp.notes) ? comp.notes[0]?.headline : undefined;
        const tournamentNote = translateTournamentHeadlineCn(rawHeadline);
        const isCupGroup = /nba cup/i.test(String(rawHeadline || ''));

        parsedRows.push({
          ts,
          isCupGroup,
          item: {
            id: String(ev.id),
            beijingDate,
            beijingTime,
            dateShort: formatMonthDayShort(beijingDate),
            state,
            isHome: selfComp?.homeAway === 'home',
            opponentId: String(oppTeam.id || ''),
            opponentAbbr: oppMeta.abbr,
            opponentNameCn: oppMeta.nameCn,
            opponentLogo:
              oppTeam.logos?.[0]?.href ||
              `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${(
                oppTeam.abbreviation || 'nba'
              ).toLowerCase()}.png`,
            opponentRecord: oppTotalRec,
            teamScore,
            opponentScore,
            result,
            isBackToBack,
            tournamentNote,
          },
        });
      }

      // Compute NBA Cup W-L & Point Differential
      let cupWins = 0;
      let cupLosses = 0;
      let cupDiff = 0;
      let cupCount = 0;
      for (const r of parsedRows) {
        if (!r.isCupGroup) continue;
        cupCount += 1;
        if (
          r.item.state === 'post' &&
          r.item.teamScore !== null &&
          r.item.opponentScore !== null
        ) {
          if (r.item.result === 'W') cupWins += 1;
          else if (r.item.result === 'L') cupLosses += 1;
          cupDiff += r.item.teamScore - r.item.opponentScore;
        }
      }

      const recentGames = parsedRows
        .filter((r) => r.item.state === 'post')
        .slice(-8)
        .reverse()
        .map((r) => r.item);

      const upcomingGames = parsedRows
        .filter((r) => r.item.state === 'in' || r.item.state === 'pre')
        .slice(0, 8)
        .map((r) => r.item);

      // Parse injuries for this team
      const injuries: NbaInjuryItem[] = [];
      const injuryByPid = new Map<string, NbaInjuryItem>();
      if (injSettled.status === 'fulfilled') {
        const teamInjBlock = injSettled.value.find((blk: any) => {
          const t = blk?.team || blk;
          if (String(t?.id || '') === teamId) return true;
          if (t?.abbreviation) {
            return resolveTeamMeta(t.abbreviation).abbr === teamMeta.abbr;
          }
          return false;
        });
        for (const inj of teamInjBlock?.injuries || []) {
          const ath = inj?.athlete || {};
          const pid = String(ath.id || '');
          const name = String(ath.displayName || ath.fullName || '');
          if (!name) continue;
          const { severity, statusCn } = translateInjuryStatusCn(
            inj?.status,
            inj?.type?.abbreviation
          );
          const item: NbaInjuryItem = {
            id: pid || `${teamMeta.abbr}-${name}`,
            name,
            nameCn: resolvePlayerCn(name, ath.shortName || ''),
            headshot:
              ath.headshot?.href ||
              (pid ? `https://a.espncdn.com/i/headshots/nba/players/full/${pid}.png` : undefined),
            jersey: ath.jersey ? String(ath.jersey) : undefined,
            position: ath.position?.abbreviation ? String(ath.position.abbreviation) : '',
            severity,
            statusCn,
            reasonCn: translateInjuryReasonCn(inj?.details),
          };
          injuries.push(item);
          if (pid) injuryByPid.set(pid, item);
        }
        injuries.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
      }

      // Parse roster
      const roster: NbaTeamRosterMember[] = [];
      if (rosterSettled.status === 'fulfilled') {
        const rawAthletes: any[] = Array.isArray(rosterSettled.value?.athletes)
          ? rosterSettled.value.athletes
          : [];
        for (const ath of rawAthletes) {
          const pid = String(ath?.id || '');
          const name = String(ath?.displayName || ath?.fullName || '');
          if (!pid || !name) continue;
          const injHit = injuryByPid.get(pid);
          roster.push({
            id: pid,
            name,
            nameCn: resolvePlayerCn(name, ath?.shortName || ''),
            headshot:
              ath?.headshot?.href ||
              `https://a.espncdn.com/i/headshots/nba/players/full/${pid}.png`,
            jersey: ath?.jersey ? String(ath.jersey) : undefined,
            position: ath?.position?.abbreviation ? String(ath.position.abbreviation) : 'G/F',
            age: typeof ath?.age === 'number' ? ath.age : undefined,
            heightDisplay: formatInchesToMeters(ath?.displayHeight),
            experienceYears:
              typeof ath?.experience?.years === 'number' ? ath.experience.years : undefined,
            injuryStatusCn: injHit?.statusCn,
            injurySeverity: injHit?.severity,
            injuryReasonCn: injHit?.reasonCn,
          });
        }
      }

      return {
        team: {
          id: teamId,
          abbr: teamMeta.abbr,
          cityCn: teamMeta.cityCn,
          nameCn: teamMeta.nameCn,
          fullNameCn: teamMeta.fullNameCn,
          logo:
            standingHit?.team.logo ||
            teamRaw.logo ||
            `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${slug}.png`,
          color: teamMeta.color,
          conferenceCn,
          seed: standingHit?.seed,
          record:
            standingHit
              ? `${standingHit.wins}-${standingHit.losses}`
              : String(teamRaw.recordSummary || '0-0'),
          homeRecord: standingHit?.homeRecord || '-',
          awayRecord: standingHit?.awayRecord || '-',
          last10: standingHit?.last10 || '-',
          streak: standingHit?.streak || '-',
          isWinStreak: standingHit?.isWinStreak ?? true,
          ppg: standingHit?.ppg || '-',
          oppPpg: standingHit?.oppPpg || '-',
          diff: standingHit?.diff || '0.0',
          diffNum: standingHit?.diffNum ?? 0,
        },
        nbaCupSummary:
          cupCount > 0
            ? {
                wins: cupWins,
                losses: cupLosses,
                pointDiff: cupDiff,
                gamesCount: cupCount,
              }
            : undefined,
        upcomingGames,
        recentGames,
        roster,
        injuries,
        fetchedAt: new Date().toISOString(),
      } satisfies NbaTeamHubResponse;
    },
    1800_000
  );

  return data;
}
