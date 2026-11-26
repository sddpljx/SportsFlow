import type {
  GameDetailResponse,
  GameState,
  NormalizedGame,
  PlayerStatLine,
  ScoreboardResponse,
  StandingEntry,
  StandingsResponse,
  TeamComparisonStat,
  TeamSide,
  TopPerformer,
  WinProbPoint,
} from '../../src/types/nba';
import { apiCache } from '../cache';
import { resolvePlayerCn, resolveTeamMeta } from '../nba-dict';

const ESPN_SCOREBOARD_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';
const ESPN_SUMMARY_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary';
const ESPN_STANDINGS_URL =
  'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings';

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

  const catLabels: Record<string, string> = {
    points: '得分',
    rebounds: '篮板',
    assists: '助攻',
    rating: '综合',
  };

  const topPerformers: TopPerformer[] = [];
  if (Array.isArray(comp?.leaders)) {
    for (const l of comp.leaders) {
      const cat = l?.name;
      const top = l?.leaders?.[0];
      if (!top || !catLabels[cat]) continue;
      const ath = top.athlete || {};
      topPerformers.push({
        name: ath.displayName || '',
        nameCn: resolvePlayerCn(ath.displayName, ath.shortName),
        headshot: ath.headshot,
        category: cat,
        labelCn: catLabels[cat],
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
  };
}

async function fetchDayEventsRaw(compactUsDate: string): Promise<any[]> {
  const safeCutoffUs = toCompactDate(shiftDate(getTodayBeijingDate(), -2));
  const { data } = await apiCache.getOrFetch(
    `espn:scoreboard:raw:${compactUsDate}`,
    12_000,
    async () => {
      const json = await fetchJson(`${ESPN_SCOREBOARD_URL}?dates=${compactUsDate}`);
      return Array.isArray(json?.events) ? json.events : [];
    },
    {
      staleMs: 120_000,
      resolvePolicy: (events) => {
        const states: string[] = events.map((e: any) =>
          String(
            e?.competitions?.[0]?.status?.type?.state || e?.status?.type?.state || ''
          )
        );
        if (states.includes('in')) {
          return { ttlMs: 10_000, staleMs: 45_000 };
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

    // ~72% chance of a scoring or stat play on each 2.2s pulse
    if (Math.random() < 0.75) {
      const isHome = Math.random() < 0.51;
      const side: 'away' | 'home' = isHome ? 'home' : 'away';
      const teamSide = isHome ? base.home : base.away;
      const roll = Math.random();
      const pts = roll < 0.16 ? 1 : roll < 0.72 ? 2 : 3;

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
  simulate = false
): Promise<ScoreboardResponse> {
  const usPrevDay = toCompactDate(shiftDate(beijingDate, -1));
  const usSameDay = toCompactDate(beijingDate);

  const cacheKey = `nba:scoreboard:bj:${beijingDate}`;
  const {
    data: baseGames,
    fromCache,
    immutable,
  } = await apiCache.getOrFetch(
    cacheKey,
    12_000,
    async () => {
      const [prevEvents, sameEvents] = await Promise.all([
        fetchDayEventsRaw(usPrevDay),
        fetchDayEventsRaw(usSameDay),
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
      resolvePolicy: (games) => {
        const todayBj = getTodayBeijingDate();
        if (games.some((g) => g.state === 'in')) {
          return { ttlMs: 10_000, staleMs: 45_000 };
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

export async function getGameDetail(
  eventId: string,
  simulate = false
): Promise<GameDetailResponse> {
  const { data: baseDetail } = await apiCache.getOrFetch(
    `nba:detail:v2:${eventId}`,
    12_000,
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

      return {
        game,
        teamStats,
        boxscore: {
          away: awayBox,
          home: homeBox,
        },
        winProbSeries,
        fetchedAt: new Date().toISOString(),
      } satisfies GameDetailResponse;
    },
    {
      staleMs: 120_000,
      resolvePolicy: (detail) => {
        const hasBox =
          detail.boxscore.away.players.length > 0 || detail.boxscore.home.players.length > 0;
        if (detail.game.state === 'post' && hasBox) {
          return { immutable: true, ttlMs: 86_400_000 };
        }
        if (detail.game.state === 'in') {
          return { ttlMs: 10_000, staleMs: 45_000 };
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
      winProbSeries,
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
    'espn:standings:nba',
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

          const diffNum = Number(statValue.get('differential') ?? 0);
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
            ppg: statDisplay.get('avgPointsFor') || '-',
            oppPpg: statDisplay.get('avgPointsAgainst') || '-',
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
