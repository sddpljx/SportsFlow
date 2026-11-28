import { useEffect, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Activity,
  Award,
  BarChart3,
  Check,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FastForward,
  History,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type {
  NormalizedSoccerMatch,
  SoccerComparisonStat,
  SoccerKeyEventItem,
  SoccerLeagueKey,
  SoccerLineupPlayer,
  SoccerMatchDetailResponse,
  SoccerPlayerSeed,
  SoccerRecentFormMatch,
  SoccerTeamHubSeed,
  SoccerTeamLineup,
} from '../types/soccer';
import { ExcitementBadge } from './GameCard';
import { resolveDistinctColors } from './NbaPlayerRadar';
import { RollingNumber } from './RollingNumber';
import { SOCCER_COMPETITION_PILL_CLS } from './SoccerLeagueStrip';

export type SoccerDetailTab = 'timeline' | 'lineups' | 'stats' | 'preview';

interface SoccerDetailSheetProps {
  seedMatch: NormalizedSoccerMatch | null;
  detail: SoccerMatchDetailResponse | null;
  loading: boolean;
  error: string | null;
  noSpoiler?: boolean;
  onClose: () => void;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
  onInspectPlayer?: (seed: SoccerPlayerSeed) => void;
  onShareLink?: () => void;
  copiedShare?: boolean;
}

interface SoccerReplaySnapshot {
  minute: number;
  homeScore: number;
  awayScore: number;
  isPlaying: boolean;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isMobile;
}

function parseClockToMinute(clockStr?: string, fallbackPeriod = 1): number {
  if (!clockStr) return fallbackPeriod === 1 ? 45 : 90;
  const plusMatch = String(clockStr).match(/(\d+)\s*'\s*\+\s*(\d+)/);
  if (plusMatch) {
    const base = Number(plusMatch[1]) || 0;
    const extra = Number(plusMatch[2]) || 0;
    return base === 45 ? 45 + Math.min(4, extra * 0.4) : base + extra;
  }
  const m = String(clockStr).match(/(\d+)/);
  return m ? Number(m[1]) : fallbackPeriod === 1 ? 22 : 68;
}

function computeLineupPlayerRating(p: SoccerLineupPlayer): number {
  const isGk = p.positionCode === 'GK';
  let r = p.starter ? 6.6 : p.subbedIn ? 6.3 : 6.0;
  if (isGk) {
    r += Math.min(2.2, p.saves * 0.35);
  } else {
    r += p.goals * 1.35 + p.assists * 0.9 + Math.min(0.85, p.shotsOnTarget * 0.24 + p.shots * 0.06);
  }
  r -= p.yellowCards * 0.25 + p.redCards * 1.3;
  return Math.round(Math.max(5.0, Math.min(9.9, r)) * 10) / 10;
}

function parseFormationRows(
  formation: string,
  starters: SoccerLineupPlayer[]
): SoccerLineupPlayer[][] {
  if (starters.length === 0) return [];
  const gk = starters[0];
  const outfield = starters.slice(1);
  const nums = formation
    .split('-')
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

  const sum = nums.reduce((a, b) => a + b, 0);
  const rowCounts = sum === outfield.length && nums.length >= 2 ? nums : [4, 3, 3];

  const rows: SoccerLineupPlayer[][] = [[gk]];
  let cursor = 0;
  for (const cnt of rowCounts) {
    const slice = outfield.slice(cursor, cursor + cnt);
    if (slice.length > 0) rows.push(slice);
    cursor += cnt;
  }
  if (cursor < outfield.length) {
    rows[rows.length - 1] = [...rows[rows.length - 1], ...outfield.slice(cursor)];
  }
  return rows;
}

function TacticalPitchView({
  match,
  homeLineup,
  awayLineup,
  spoilerMasked,
  onInspectPlayer,
}: {
  match: NormalizedSoccerMatch;
  homeLineup: SoccerTeamLineup;
  awayLineup: SoccerTeamLineup;
  spoilerMasked: boolean;
  onInspectPlayer?: (seed: SoccerPlayerSeed) => void;
}) {
  const [distinctHome, distinctAway] = resolveDistinctColors(
    match.home.color,
    match.away.color
  );
  const [selectedBubble, setSelectedBubble] = useState<{
    player: SoccerLineupPlayer;
    side: 'home' | 'away';
  } | null>(null);

  const homeRows = useMemo(
    () => parseFormationRows(homeLineup.formation, homeLineup.starters),
    [homeLineup]
  );
  const awayRows = useMemo(
    () => parseFormationRows(awayLineup.formation, awayLineup.starters),
    [awayLineup]
  );

  if (homeLineup.starters.length === 0 && awayLineup.starters.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/70 py-14 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        官方首发名单尚未公布（通常于赛前 60 分钟更新）
      </div>
    );
  }

  const openFullProfile = (p: SoccerLineupPlayer, side: 'home' | 'away') => {
    if (!onInspectPlayer || !/^\d+$/.test(p.id)) return;
    const club = side === 'home' ? match.home : match.away;
    onInspectPlayer({
      id: p.id,
      name: p.name,
      nameCn: p.nameCn,
      headshot: p.headshot,
      jersey: p.jersey,
      positionCn: p.positionCn,
      teamId: club.id,
      teamNameCn: club.nameCn,
      teamLogo: club.logo,
      teamColor: club.color,
    });
  };

  const renderNode = (
    p: SoccerLineupPlayer,
    side: 'home' | 'away',
    color: string,
    xPct: number,
    yPct: number
  ) => {
    const isSelected = selectedBubble?.player.id === p.id;
    return (
      <button
        key={p.id}
        type="button"
        onClick={() =>
          setSelectedBubble((prev) =>
            prev?.player.id === p.id ? null : { player: p, side }
          )
        }
        style={{ left: `${xPct}%`, top: `${yPct}%` }}
        className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center focus:outline-none"
      >
        <div className="relative">
          <div
            style={{ backgroundColor: color }}
            className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-black text-white shadow-md tabular-nums transition group-hover:scale-110 sm:h-8 sm:w-8 sm:text-xs ${
              isSelected
                ? 'scale-115 border-amber-300 ring-3 ring-amber-400/75'
                : 'border-white'
            }`}
          >
            {p.jersey || '·'}
          </div>
          {!spoilerMasked && p.goals > 0 && (
            <span className="absolute -top-1.5 -right-2 rounded-full bg-white px-1 text-[10px] font-black text-zinc-900 shadow-xs">
              ⚽{p.goals > 1 ? p.goals : ''}
            </span>
          )}
          {!spoilerMasked && (p.redCards > 0 || p.yellowCards > 0) && (
            <span
              className={`absolute -bottom-1 -right-1 h-2.5 w-2 rounded-[2px] border border-white ${
                p.redCards > 0 ? 'bg-rose-600' : 'bg-amber-400'
              }`}
            />
          )}
          {!spoilerMasked && p.subbedOut && (
            <span className="absolute -bottom-1 -left-1.5 rounded-full bg-zinc-900/85 px-1 text-[9px] font-bold text-rose-300">
              ↓
            </span>
          )}
        </div>
        <span
          className={`mt-1 max-w-[4.8rem] truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-2xs transition sm:max-w-[6rem] sm:text-[11px] ${
            isSelected ? 'bg-amber-500 text-zinc-950' : 'bg-black/55 group-hover:bg-black/75'
          }`}
        >
          {p.nameCn}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Formation Header Bar */}
      <div className="flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50/80 px-4 py-2.5 text-xs font-bold dark:border-zinc-800 dark:bg-zinc-800/60">
        <div className="flex items-center gap-2">
          <span
            style={{ backgroundColor: distinctHome }}
            className="h-2.5 w-2.5 rounded-full"
          />
          <span className="text-zinc-900 dark:text-white">{match.home.nameCn}</span>
          {homeLineup.formation && (
            <span className="rounded-md bg-white px-2 py-0.5 font-extrabold tabular-nums text-zinc-600 shadow-2xs dark:bg-zinc-900 dark:text-zinc-300">
              {homeLineup.formation}
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold text-zinc-400">
          轻触球衣查看单场表现与档案
        </span>
        <div className="flex items-center gap-2">
          {awayLineup.formation && (
            <span className="rounded-md bg-white px-2 py-0.5 font-extrabold tabular-nums text-zinc-600 shadow-2xs dark:bg-zinc-900 dark:text-zinc-300">
              {awayLineup.formation}
            </span>
          )}
          <span className="text-zinc-900 dark:text-white">{match.away.nameCn}</span>
          <span
            style={{ backgroundColor: distinctAway }}
            className="h-2.5 w-2.5 rounded-full"
          />
        </div>
      </div>

      {/* Vertical Tactical Pitch */}
      <div className="relative mx-auto aspect-[3/4.3] w-full max-w-lg overflow-hidden rounded-3xl border border-emerald-700/40 bg-gradient-to-b from-emerald-700 via-emerald-600 to-emerald-700 shadow-inner select-none sm:aspect-[3/3.9]">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 36px, transparent 36px, transparent 72px)',
          }}
        />

        <svg
          viewBox="0 0 300 420"
          className="pointer-events-none absolute inset-0 h-full w-full stroke-white/45"
          fill="none"
          strokeWidth={1.5}
        >
          <rect x="14" y="14" width="272" height="392" rx="4" />
          <line x1="14" y1="210" x2="286" y2="210" />
          <circle cx="150" cy="210" r="38" />
          <circle cx="150" cy="210" r="2.5" fill="white" />
          <rect x="78" y="14" width="144" height="58" />
          <rect x="112" y="14" width="76" height="22" />
          <rect x="78" y="348" width="144" height="58" />
          <rect x="112" y="384" width="76" height="22" />
        </svg>

        {homeRows.map((row, rIdx) => {
          const yPct =
            homeRows.length <= 1 ? 10 : 8 + (rIdx / (homeRows.length - 1)) * 37;
          return row.map((player, cIdx) => {
            const xPct = ((cIdx + 1) / (row.length + 1)) * 100;
            return renderNode(player, 'home', distinctHome, xPct, yPct);
          });
        })}

        {awayRows.map((row, rIdx) => {
          const yPct =
            awayRows.length <= 1 ? 90 : 92 - (rIdx / (awayRows.length - 1)) * 37;
          const reversed = rIdx === 0 ? row : [...row].reverse();
          return reversed.map((player, cIdx) => {
            const xPct = ((cIdx + 1) / (reversed.length + 1)) * 100;
            return renderNode(player, 'away', distinctAway, xPct, yPct);
          });
        })}
      </div>

      {/* Selected Pitch Player Micro-Card Popover */}
      <AnimatePresence initial={false}>
        {selectedBubble && (
          <motion.div
            key={selectedBubble.player.id}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="rounded-2xl border border-zinc-200/90 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            {(() => {
              const p = selectedBubble.player;
              const club =
                selectedBubble.side === 'home' ? match.home : match.away;
              const rating = computeLineupPlayerRating(p);
              const isGk = p.positionCode === 'GK';
              const canProfile = Boolean(onInspectPlayer && /^\d+$/.test(p.id));
              return (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      style={{ backgroundColor: `${club.color}18` }}
                      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/70 text-xs font-black text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      {p.headshot ? (
                        <img
                          src={p.headshot}
                          alt={p.nameCn}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>#{p.jersey || '·'}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-zinc-950 dark:text-white">
                          {p.nameCn}
                        </span>
                        {p.jersey && (
                          <span className="text-xs font-bold text-zinc-400 tabular-nums">
                            #{p.jersey}
                          </span>
                        )}
                        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {p.positionCn}
                        </span>
                        {!spoilerMasked && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] font-black text-white tabular-nums dark:bg-zinc-100 dark:text-zinc-950">
                            <Award className="h-2.5 w-2.5 text-amber-400 dark:text-amber-600" />
                            {rating.toFixed(1)}
                          </span>
                        )}
                      </div>

                      {!spoilerMasked ? (
                        <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-zinc-600 tabular-nums dark:text-zinc-300">
                          <span>{club.nameCn}</span>
                          {isGk ? (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              扑救 {p.saves}
                            </span>
                          ) : (
                            <>
                              <span>进球 {p.goals}</span>
                              <span>助攻 {p.assists}</span>
                              <span>
                                射正 {p.shotsOnTarget}/{p.shots}
                              </span>
                            </>
                          )}
                          {p.subbedOut && (
                            <span className="text-rose-500">已换下</span>
                          )}
                        </div>
                      ) : (
                        <div className="mt-1 text-xs text-zinc-400">
                          {club.nameCn} · 首发出战（防剧透已隐藏单场统计）
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {canProfile && (
                      <button
                        type="button"
                        onClick={() => openFullProfile(p, selectedBubble.side)}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                      >
                        <span>赛季档案与近况</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedBubble(null)}
                      className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Substitutes & Bench Grid */}
      {(homeLineup.bench.length > 0 || awayLineup.bench.length > 0) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                label: `${match.home.nameCn} · 替补席`,
                list: homeLineup.bench,
                color: distinctHome,
                side: 'home' as const,
              },
              {
                label: `${match.away.nameCn} · 替补席`,
                list: awayLineup.bench,
                color: distinctAway,
                side: 'away' as const,
              },
            ] as const
          ).map((grp) => (
            <div
              key={grp.label}
              className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-2 border-b border-zinc-100 bg-zinc-50/90 px-3.5 py-2.5 text-xs font-extrabold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
                <span
                  style={{ backgroundColor: grp.color }}
                  className="h-2.5 w-1 rounded-full"
                />
                <span>{grp.label}</span>
              </div>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {grp.list.map((p) => {
                  const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(p.id));
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (canInspect) openFullProfile(p, grp.side);
                      }}
                      className={`group flex items-center justify-between gap-2 px-3.5 py-2 text-xs transition ${
                        canInspect
                          ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/45'
                          : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-5 shrink-0 text-right font-bold text-zinc-400 tabular-nums">
                          {p.jersey || '—'}
                        </span>
                        <span className="truncate font-bold text-zinc-800 group-hover:underline dark:text-zinc-100">
                          {p.nameCn}
                        </span>
                        <span className="rounded-sm bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                          {p.positionCn}
                        </span>
                      </div>
                      {!spoilerMasked && (
                        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold">
                          {p.subbedIn && (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              ↑登场
                            </span>
                          )}
                          {p.goals > 0 && <span>⚽{p.goals}</span>}
                          {p.assists > 0 && (
                            <span className="text-sky-600 dark:text-sky-400">
                              助{p.assists}
                            </span>
                          )}
                          {p.yellowCards > 0 && (
                            <span className="inline-block h-3 w-2 rounded-[2px] bg-amber-400" />
                          )}
                          {p.redCards > 0 && (
                            <span className="inline-block h-3 w-2 rounded-[2px] bg-rose-600" />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SoccerMomentumChart({
  match,
  events,
  commentary,
  stats,
  cursorMinute,
  maskFuture,
  onSeekMinute,
}: {
  match: NormalizedSoccerMatch;
  events: SoccerKeyEventItem[];
  commentary: { sequence: number; clock: string; text: string }[];
  stats: SoccerComparisonStat[];
  cursorMinute: number | null;
  maskFuture: boolean;
  onSeekMinute?: (min: number) => void;
}) {
  const uid = useId().replace(/:/g, '');
  const [distinctHome, distinctAway] = resolveDistinctColors(
    match.home.color,
    match.away.color
  );

  const maxMin = useMemo(() => {
    let hi = 90;
    for (const ev of events) {
      if (ev.isShootout) continue;
      hi = Math.max(hi, Math.min(125, Math.ceil(parseClockToMinute(ev.clock, ev.period))));
    }
    return hi >= 100 ? 120 : 90;
  }, [events]);

  const buckets = useMemo(() => {
    const count = maxMin === 120 ? 24 : 18; // 5-minute buckets
    const possStat = stats.find((s) => s.key === 'possessionPct');
    const baseHomeTilt = possStat ? (possStat.homeVal - 50) * 0.28 : 0;

    const homeTokens = [
      match.home.nameEn.toLowerCase(),
      match.home.abbr.toLowerCase(),
      match.home.nameCn.toLowerCase(),
    ].filter((t) => t.length >= 2);
    const awayTokens = [
      match.away.nameEn.toLowerCase(),
      match.away.abbr.toLowerCase(),
      match.away.nameCn.toLowerCase(),
    ].filter((t) => t.length >= 2);

    const arr = Array.from({ length: count }, (_, idx) => {
      const startMin = idx * 5;
      const endMin = startMin + 5;
      // Gentle deterministic wave baseline so 0-0 tactical battles still show rhythm
      const wave = Math.sin((idx + Number(match.id.slice(-2) || 7)) * 1.15) * 8;
      let val = baseHomeTilt + wave;

      for (const ev of events) {
        if (ev.isShootout || !ev.teamSide) continue;
        const m = parseClockToMinute(ev.clock, ev.period);
        if (m >= startMin && m < endMin + (idx === count - 1 ? 8 : 0)) {
          const sign = ev.teamSide === 'home' ? 1 : -1;
          if (ev.isScoring) val += sign * 42;
          else if (ev.kind === 'penalty_miss') val += sign * 26;
          else if (ev.kind === 'red_card') val -= sign * 30;
          else if (ev.kind === 'substitution') val += sign * 8;
        }
      }

      for (const c of commentary) {
        const m = parseClockToMinute(c.clock, 1);
        if (m >= startMin && m < endMin) {
          const lower = c.text.toLowerCase();
          const isShot = /shot|attempt|save|corner|header|post|bar|cross|penalty|goal/i.test(
            lower
          );
          const weight = isShot ? 15 : 6;
          const hHit = homeTokens.some((tk) => lower.includes(tk));
          const aHit = awayTokens.some((tk) => lower.includes(tk));
          if (hHit && !aHit) val += weight;
          else if (aHit && !hHit) val -= weight;
        }
      }

      const clamped = Math.max(-95, Math.min(95, Math.round(val)));
      return {
        idx,
        midMin: startMin + 2.5,
        endMin,
        val: clamped === 0 ? 4 : clamped,
      };
    });

    return arr;
  }, [maxMin, stats, match, events, commentary]);

  const width = 580;
  const height = 132;
  const midY = height / 2;
  const barGap = 3;
  const slotW = width / buckets.length;
  const barW = Math.max(8, slotW - barGap);

  const visibleEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (ev.isShootout || !ev.teamSide) return false;
        if (ev.kind !== 'goal' && ev.kind !== 'penalty_goal' && ev.kind !== 'own_goal' && ev.kind !== 'red_card') {
          return false;
        }
        const m = parseClockToMinute(ev.clock, ev.period);
        if (maskFuture && cursorMinute !== null && m > cursorMinute) return false;
        return true;
      }),
    [events, maskFuture, cursorMinute]
  );

  const cursorX =
    cursorMinute !== null
      ? Math.max(0, Math.min(width, (cursorMinute / maxMin) * width))
      : null;

  return (
    <div className="rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-2 flex items-center justify-between text-xs font-extrabold">
        <span style={{ color: distinctHome }}>↑ {match.home.nameCn} 攻势压制</span>
        <span className="text-[11px] font-semibold text-zinc-400">
          90 分钟攻防动量轴{onSeekMinute ? '（点击跳转回放分钟）' : ''}
        </span>
        <span style={{ color: distinctAway }}>↓ {match.away.nameCn} 攻势压制</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`h-32 w-full select-none overflow-visible ${
          onSeekMinute ? 'cursor-pointer' : ''
        }`}
        onClick={(e) => {
          if (!onSeekMinute) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const targetMin = Math.round(ratio * maxMin);
          if (maskFuture && cursorMinute !== null && targetMin > cursorMinute) return;
          onSeekMinute(targetMin);
        }}
      >
        <defs>
          <linearGradient id={`mom-h-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={distinctHome} stopOpacity={0.9} />
            <stop offset="100%" stopColor={distinctHome} stopOpacity={0.28} />
          </linearGradient>
          <linearGradient id={`mom-a-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={distinctAway} stopOpacity={0.28} />
            <stop offset="100%" stopColor={distinctAway} stopOpacity={0.9} />
          </linearGradient>
        </defs>

        {/* Halftime Divider */}
        <line
          x1={(45 / maxMin) * width}
          y1={6}
          x2={(45 / maxMin) * width}
          y2={height - 6}
          stroke="currentColor"
          strokeDasharray="3 3"
          className="text-zinc-200 dark:text-zinc-800"
        />

        {/* Midline */}
        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="currentColor"
          className="text-zinc-200 dark:text-zinc-800"
        />

        {/* 5-Minute Momentum Bars */}
        {buckets.map((b) => {
          const isFuture =
            cursorMinute !== null && b.midMin > cursorMinute + 1;
          if (maskFuture && isFuture) return null;
          const x = b.idx * slotW + barGap / 2;
          const barH = Math.max(4, (Math.abs(b.val) / 100) * (midY - 14));
          const y = b.val >= 0 ? midY - barH : midY;
          return (
            <rect
              key={b.idx}
              x={x}
              y={y}
              width={barW}
              height={barH}
              rx={3}
              opacity={isFuture ? 0.25 : 0.92}
              fill={b.val >= 0 ? `url(#mom-h-${uid})` : `url(#mom-a-${uid})`}
            />
          );
        })}

        {/* Goal & Red Card Markers */}
        {visibleEvents.map((ev) => {
          const m = Math.min(maxMin, parseClockToMinute(ev.clock, ev.period));
          const x = (m / maxMin) * width;
          const y = ev.teamSide === 'home' ? 12 : height - 8;
          return (
            <text
              key={`pin-${ev.id}`}
              x={x}
              y={y}
              textAnchor="middle"
              className="text-[11px] select-none"
            >
              {ev.kind === 'red_card' ? '🟥' : '⚽'}
            </text>
          );
        })}

        {/* Replay Playhead */}
        {cursorX !== null && (
          <line
            x1={cursorX}
            y1={4}
            x2={cursorX}
            y2={height - 4}
            stroke="#f59e0b"
            strokeWidth={2}
            strokeDasharray="3 2"
          />
        )}
      </svg>

      <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-zinc-400 tabular-nums">
        <span>0&apos; 开球</span>
        <span>45&apos; 中场</span>
        <span>{maxMin}&apos; 终场</span>
      </div>
    </div>
  );
}

function TimelineEventsView({
  match,
  events,
  commentary,
  stats,
  spoilerMasked,
  onUnlockSpoiler,
  onReplaySnapshotChange,
  onInspectPlayer,
}: {
  match: NormalizedSoccerMatch;
  events: SoccerKeyEventItem[];
  commentary: { sequence: number; clock: string; text: string }[];
  stats: SoccerComparisonStat[];
  spoilerMasked: boolean;
  onUnlockSpoiler: () => void;
  onReplaySnapshotChange: (snap: SoccerReplaySnapshot | null) => void;
  onInspectPlayer?: (seed: SoccerPlayerSeed) => void;
}) {
  const maxMatchMin = useMemo(() => {
    let hi = 90;
    for (const ev of events) {
      if (!ev.isShootout) {
        hi = Math.max(hi, Math.ceil(parseClockToMinute(ev.clock, ev.period)));
      }
    }
    return Math.min(125, Math.max(90, hi));
  }, [events]);

  const [replayMin, setReplayMin] = useState<number | null>(() =>
    spoilerMasked ? 0 : null
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  useEffect(() => {
    if (spoilerMasked && replayMin === null) {
      setReplayMin(0);
    }
  }, [spoilerMasked, replayMin]);

  // Step replay clock
  useEffect(() => {
    if (!isPlaying) return;
    const stepMs = speed === 2 ? 320 : 620;
    const timer = window.setTimeout(() => {
      setReplayMin((prev) => {
        const cur = prev ?? 0;
        const next = cur + 3;
        if (next >= maxMatchMin) {
          setIsPlaying(false);
          if (spoilerMasked) {
            onUnlockSpoiler();
          }
          return maxMatchMin;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, speed, maxMatchMin, spoilerMasked, onUnlockSpoiler]);

  const effectiveMin = spoilerMasked ? replayMin ?? 0 : replayMin;

  // Report evolving replay score to hero banner
  useEffect(() => {
    if (effectiveMin === null) {
      onReplaySnapshotChange(null);
      return;
    }
    let hGoals = 0;
    let aGoals = 0;
    for (const ev of events) {
      if (!ev.isScoring || ev.isShootout) continue;
      if (parseClockToMinute(ev.clock, ev.period) <= effectiveMin) {
        if (ev.teamSide === 'home') hGoals += 1;
        else if (ev.teamSide === 'away') aGoals += 1;
      }
    }
    onReplaySnapshotChange({
      minute: Math.round(effectiveMin),
      homeScore: hGoals,
      awayScore: aGoals,
      isPlaying,
    });
  }, [effectiveMin, isPlaying, events, onReplaySnapshotChange]);

  useEffect(() => {
    return () => onReplaySnapshotChange(null);
  }, [onReplaySnapshotChange]);

  if (events.length === 0 && commentary.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/70 py-14 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        比赛尚未产生关键事件记录
      </div>
    );
  }

  const visibleEvents =
    effectiveMin !== null
      ? events.filter(
          (ev) => !ev.isShootout && parseClockToMinute(ev.clock, ev.period) <= effectiveMin
        )
      : events;

  const visibleCommentary =
    effectiveMin !== null
      ? commentary.filter((c) => parseClockToMinute(c.clock, 1) <= effectiveMin)
      : commentary;

  const badgeForKind = (kind: SoccerKeyEventItem['kind']) => {
    switch (kind) {
      case 'goal':
      case 'penalty_goal':
        return {
          icon: '⚽',
          cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/14 dark:text-emerald-200',
        };
      case 'own_goal':
        return {
          icon: '⚽',
          cls: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/14 dark:text-rose-200',
        };
      case 'penalty_miss':
        return {
          icon: '❌',
          cls: 'border-rose-400/30 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
        };
      case 'red_card':
        return {
          icon: '🟥',
          cls: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        };
      case 'yellow_card':
        return {
          icon: '🟨',
          cls: 'border-amber-400/35 bg-amber-500/8 text-zinc-800 dark:text-zinc-200',
        };
      case 'substitution':
        return {
          icon: '🔄',
          cls: 'border-zinc-200/85 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
        };
      case 'var':
        return {
          icon: '📺',
          cls: 'border-violet-400/35 bg-violet-500/10 text-violet-700 dark:text-violet-300',
        };
      default:
        return {
          icon: '⏱️',
          cls: 'border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
        };
    }
  };

  return (
    <div className="space-y-4">
      {/* Interactive Green-Pitch Replay Controller */}
      <div className="rounded-3xl border border-zinc-200/85 bg-white p-3.5 sm:p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                } else {
                  if (replayMin === null || replayMin >= maxMatchMin) {
                    setReplayMin(0);
                  }
                  setIsPlaying(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                isPlaying
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>暂停回放</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>
                    {effectiveMin !== null && effectiveMin > 0 && effectiveMin < maxMatchMin
                      ? `继续 (${Math.round(effectiveMin)}')`
                      : '0 : 0 实况回放'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setReplayMin(46);
                setIsPlaying(true);
              }}
              className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/18 dark:text-emerald-300"
            >
              下半场决战
            </button>

            {spoilerMasked ? (
              <button
                type="button"
                onClick={onUnlockSpoiler}
                className="inline-flex items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/10 px-3 py-1.5 text-xs font-bold text-violet-700 dark:text-violet-300"
              >
                <Eye className="h-3 w-3" />
                <span>揭晓终场比分</span>
              </button>
            ) : (
              replayMin !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setReplayMin(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>全场总览</span>
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-extrabold tabular-nums text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            <FastForward className="h-3.5 w-3.5 text-zinc-400" />
            <span>{speed}x</span>
          </button>
        </div>

        {/* Scrubber Bar */}
        <div className="mt-3 space-y-1">
          <div
            role="slider"
            tabIndex={0}
            aria-valuemin={0}
            aria-valuemax={maxMatchMin}
            aria-valuenow={effectiveMin ?? maxMatchMin}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const target = Math.round(ratio * maxMatchMin);
              if (spoilerMasked && target > (effectiveMin ?? 0) + 15) {
                // Allow stepping forward smoothly or scrubbing anywhere user chooses
              }
              setReplayMin(target);
            }}
            className="flex h-4 cursor-pointer items-center"
          >
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                style={{
                  width: `${
                    effectiveMin !== null
                      ? Math.round((effectiveMin / maxMatchMin) * 100)
                      : 100
                  }%`,
                }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-[width] duration-200"
              />
            </div>
          </div>
          <div className="flex justify-between text-[11px] font-medium text-zinc-400 tabular-nums">
            <span>
              {effectiveMin !== null
                ? `回放演进至第 ${Math.round(effectiveMin)} 分钟`
                : `全场事件完整展示（共 ${events.length} 个关键节点）`}
            </span>
            <span>0&apos; → {maxMatchMin}&apos;</span>
          </div>
        </div>
      </div>

      {/* 90-Minute Momentum & Shot Pressure Chart */}
      <SoccerMomentumChart
        match={match}
        events={events}
        commentary={commentary}
        stats={stats}
        cursorMinute={effectiveMin}
        maskFuture={spoilerMasked}
        onSeekMinute={(min) => setReplayMin(min)}
      />

      {/* Key Events Vertical Timeline */}
      {visibleEvents.length > 0 ? (
        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between text-xs font-extrabold text-zinc-500 dark:text-zinc-400">
            <span>{match.home.nameCn}（主）</span>
            <span>比赛关键事件轴</span>
            <span>{match.away.nameCn}（客）</span>
          </div>

          <div className="relative space-y-2.5 before:absolute before:top-2 before:bottom-2 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-zinc-200 dark:before:bg-zinc-800">
            {visibleEvents.map((ev) => {
              const meta = badgeForKind(ev.kind);
              if (ev.kind === 'period' || !ev.teamSide) {
                return (
                  <div key={ev.id} className="relative z-10 flex justify-center py-1">
                    <span className="rounded-full border border-zinc-200 bg-zinc-100 px-3 py-0.5 text-[11px] font-bold text-zinc-600 tabular-nums dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {ev.clock} · {ev.detailCn}
                    </span>
                  </div>
                );
              }

              const isHome = ev.teamSide === 'home';
              const club = isHome ? match.home : match.away;
              const canClickPrimary = Boolean(
                onInspectPlayer && ev.primaryPlayerId && /^\d+$/.test(ev.primaryPlayerId)
              );

              return (
                <div
                  key={ev.id}
                  className={`relative z-10 flex items-center gap-2 ${
                    isHome ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  <div
                    onClick={() => {
                      if (canClickPrimary && ev.primaryPlayerId && ev.primaryPlayerCn) {
                        onInspectPlayer?.({
                          id: ev.primaryPlayerId,
                          nameCn: ev.primaryPlayerCn,
                          teamId: club.id,
                          teamNameCn: club.nameCn,
                          teamLogo: club.logo,
                          teamColor: club.color,
                        });
                      }
                    }}
                    className={`w-[calc(50%-1.5rem)] rounded-2xl border px-3 py-2 text-xs shadow-2xs transition ${
                      isHome ? 'text-right' : 'text-left'
                    } ${canClickPrimary ? 'cursor-pointer hover:brightness-97' : ''} ${meta.cls}`}
                  >
                    <div
                      className={`flex items-center gap-1.5 font-bold ${
                        isHome ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <span>{meta.icon}</span>
                      <span className={canClickPrimary ? 'hover:underline' : ''}>
                        {ev.detailCn}
                      </span>
                    </div>
                  </div>

                  <div className="flex h-7 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-[11px] font-black text-zinc-700 tabular-nums shadow-2xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                    {ev.clock}
                  </div>

                  <div className="w-[calc(50%-1.5rem)]" />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-zinc-200 bg-white/70 py-8 text-center text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
          截至第 {Math.round(effectiveMin ?? 0)} 分钟暂无进球或红黄牌关键事件，点击上方「0 : 0 实况回放」推进比赛
        </div>
      )}

      {visibleCommentary.length > 0 && (
        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-3 text-xs font-extrabold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
            实时场面播报（最新倒序）
          </div>
          <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800/70">
            {visibleCommentary.map((c) => (
              <div key={c.sequence} className="flex gap-3 px-4 py-2.5 text-xs">
                <span className="w-11 shrink-0 font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {c.clock || '•'}
                </span>
                <p className="text-zinc-700 dark:text-zinc-300">{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatsComparisonView({
  stats,
  homeName,
  awayName,
  homeColor,
  awayColor,
}: {
  stats: SoccerComparisonStat[];
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
}) {
  const [distinctHome, distinctAway] = resolveDistinctColors(homeColor, awayColor);

  if (stats.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/70 py-14 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        暂无本场详细技术统计数据
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between text-xs font-extrabold">
        <span style={{ color: distinctHome }}>{homeName}</span>
        <span className="text-zinc-400">全场数据对比</span>
        <span style={{ color: distinctAway }}>{awayName}</span>
      </div>

      <div className="space-y-3.5">
        {stats.map((st) => {
          const total = st.homeVal + st.awayVal;
          const homePct = total > 0 ? Math.round((st.homeVal / total) * 100) : 50;
          const homeBetter = st.higherIsBetter
            ? st.homeVal > st.awayVal
            : st.homeVal < st.awayVal;
          const awayBetter = st.higherIsBetter
            ? st.awayVal > st.homeVal
            : st.awayVal < st.homeVal;

          return (
            <div key={st.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span
                  className={
                    homeBetter
                      ? 'font-black text-zinc-950 dark:text-white'
                      : 'font-semibold text-zinc-500 dark:text-zinc-400'
                  }
                >
                  {st.homeDisplay}
                </span>
                <span className="font-bold text-zinc-600 dark:text-zinc-300">
                  {st.labelCn}
                </span>
                <span
                  className={
                    awayBetter
                      ? 'font-black text-zinc-950 dark:text-white'
                      : 'font-semibold text-zinc-500 dark:text-zinc-400'
                  }
                >
                  {st.awayDisplay}
                </span>
              </div>
              <div className="flex h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  style={{
                    width: `${homePct}%`,
                    backgroundColor: distinctHome,
                  }}
                  className={`h-full transition-all duration-500 ${
                    homeBetter ? 'opacity-100' : 'opacity-55'
                  }`}
                />
                <div
                  style={{
                    width: `${100 - homePct}%`,
                    backgroundColor: distinctAway,
                  }}
                  className={`h-full transition-all duration-500 ${
                    awayBetter ? 'opacity-100' : 'opacity-55'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RecentFormCard({
  title,
  items,
  onInspectTeam,
}: {
  title: string;
  items: SoccerRecentFormMatch[];
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-3 text-xs font-extrabold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-100">
        {title}
      </div>
      {items.length === 0 ? (
        <div className="py-8 text-center text-xs text-zinc-400">暂无近期战绩</div>
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {items.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black ${
                    m.result === 'W'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                      : m.result === 'L'
                      ? 'bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300'
                      : 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {m.result === 'W' ? '胜' : m.result === 'L' ? '负' : '平'}
                </span>
                <span className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  {m.competitionCn}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (onInspectTeam && m.opponentId) {
                      onInspectTeam({
                        id: m.opponentId,
                        nameCn: m.opponentNameCn,
                        logo: m.opponentLogo,
                      });
                    }
                  }}
                  className="inline-flex min-w-0 items-center gap-1.5 font-bold text-zinc-800 hover:underline dark:text-zinc-100"
                >
                  {m.opponentLogo && (
                    <img
                      src={m.opponentLogo}
                      alt={m.opponentNameCn}
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  )}
                  <span className="truncate">
                    {m.isHome ? '主 vs ' : '客 @ '}
                    {m.opponentNameCn}
                  </span>
                </button>
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums">
                <span className="font-black text-zinc-900 dark:text-white">
                  {m.scoreText}
                </span>
                <span className="text-[11px] text-zinc-400">{m.beijingDate.slice(5)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SoccerDetailSheet({
  seedMatch,
  detail,
  loading,
  error,
  noSpoiler = false,
  onClose,
  onInspectTeam,
  onInspectPlayer,
  onShareLink,
  copiedShare = false,
}: SoccerDetailSheetProps) {
  const isMobile = useIsMobile();
  const dragControls = useDragControls();
  const match = detail?.match ?? seedMatch;

  const [tab, setTab] = useState<SoccerDetailTab>('timeline');
  const [revealed, setRevealed] = useState<boolean>(false);
  const [replaySnap, setReplaySnap] = useState<SoccerReplaySnapshot | null>(null);

  useEffect(() => {
    if (!seedMatch) return;
    setRevealed(false);
    setReplaySnap(null);
    setTab(seedMatch.state === 'pre' ? 'preview' : 'timeline');
  }, [seedMatch?.id]);

  useEffect(() => {
    if (!seedMatch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seedMatch, onClose]);

  const spoilerMasked = Boolean(
    match && noSpoiler && !revealed && (match.state === 'in' || match.state === 'post')
  );

  const homeGoals = useMemo(
    () => (match ? match.goals.filter((g) => g.teamSide === 'home') : []),
    [match]
  );
  const awayGoals = useMemo(
    () => (match ? match.goals.filter((g) => g.teamSide === 'away') : []),
    [match]
  );

  const showReplayScore = Boolean(replaySnap && tab === 'timeline');

  return (
    <AnimatePresence>
      {match && (
        <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.aside
            initial={isMobile ? { y: '100%' } : { x: '100%' }}
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={isMobile ? { y: '100%' } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 110 || info.velocity.y > 500)) {
                onClose();
              }
            }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-zinc-200/80 bg-zinc-50 shadow-2xl md:h-full md:max-h-none md:max-w-2xl md:rounded-none md:rounded-l-3xl md:border-t-0 md:border-l dark:border-zinc-800 dark:bg-zinc-950"
          >
            {/* Mobile Drag Handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="flex touch-none justify-center pt-2.5 pb-1 md:hidden"
            >
              <div className="h-1.5 w-11 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            {/* Top Action Bar */}
            <div className="flex items-center justify-between border-b border-zinc-200/75 px-4 py-2.5 sm:px-6 sm:py-3.5 dark:border-zinc-800/80">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                    SOCCER_COMPETITION_PILL_CLS[match.leagueKey] ||
                    SOCCER_COMPETITION_PILL_CLS.other
                  }`}
                >
                  {match.leagueNameCn}
                </span>
                {match.stageNoteCn && (
                  <span className="truncate text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {match.stageNoteCn}
                  </span>
                )}
                {match.excitement && (
                  <ExcitementBadge excitement={match.excitement} compact />
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {noSpoiler && (match.state === 'in' || match.state === 'post') && (
                  <button
                    type="button"
                    onClick={() => setRevealed((v) => !v)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/12 px-2.5 text-xs font-bold text-violet-700 dark:text-violet-300"
                  >
                    {revealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>恢复防剧透</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>揭晓比分</span>
                      </>
                    )}
                  </button>
                )}

                {onShareLink && (
                  <button
                    type="button"
                    onClick={onShareLink}
                    title="复制本场比赛直达链接"
                    className="flex h-8 items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 text-xs font-bold text-zinc-600 transition hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    {copiedShare ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">已复制</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">分享</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭详情"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600 transition hover:bg-zinc-300 hover:text-zinc-950 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              {/* Scoreboard Hero */}
              <div className="relative overflow-hidden rounded-3xl border border-zinc-200/85 bg-white p-4 shadow-2xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.14]"
                  style={{
                    background: `linear-gradient(90deg, ${match.home.color} 0%, transparent 50%, ${match.away.color} 100%)`,
                  }}
                />

                <div className="relative grid grid-cols-3 items-center gap-2 text-center">
                  {/* Home Club */}
                  <button
                    type="button"
                    onClick={() =>
                      onInspectTeam &&
                      match.home.id &&
                      onInspectTeam({
                        id: match.home.id,
                        nameCn: match.home.fullNameCn,
                        logo: match.home.logo,
                        color: match.home.color,
                        leagueKey:
                          match.leagueKey !== 'other'
                            ? (match.leagueKey as SoccerLeagueKey)
                            : undefined,
                      })
                    }
                    className="group flex flex-col items-center gap-2"
                  >
                    <div
                      style={{ backgroundColor: `${match.home.color}14` }}
                      className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200/70 p-2.5 transition group-hover:scale-105 sm:h-16 sm:w-16 dark:border-zinc-700/70 dark:bg-zinc-800"
                    >
                      {match.home.logo && (
                        <img
                          src={match.home.logo}
                          alt={match.home.nameCn}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-zinc-900 group-hover:underline sm:text-base dark:text-white">
                        {match.home.nameCn}
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400">
                        主队{' '}
                        {match.home.record && !spoilerMasked
                          ? `· ${match.home.record}`
                          : ''}
                      </div>
                    </div>
                  </button>

                  {/* Center Score / Replay Score / Kickoff */}
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold tabular-nums ${
                        showReplayScore && replaySnap?.isPlaying
                          ? 'bg-amber-500/16 text-amber-700 dark:text-amber-300'
                          : match.state === 'in'
                          ? 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {(match.state === 'in' || (showReplayScore && replaySnap?.isPlaying)) && (
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      )}
                      {showReplayScore && replaySnap
                        ? `实况回放 ${replaySnap.minute}'`
                        : spoilerMasked
                        ? '防剧透回放就绪'
                        : match.statusText}
                    </span>

                    {showReplayScore && replaySnap ? (
                      <div className="flex items-center gap-2.5 sm:gap-3.5">
                        <RollingNumber
                          value={replaySnap.homeScore}
                          className="text-3xl font-black text-zinc-950 sm:text-4xl dark:text-white"
                        />
                        <span className="text-xl font-black text-zinc-300 dark:text-zinc-600">
                          :
                        </span>
                        <RollingNumber
                          badgeSide="right"
                          value={replaySnap.awayScore}
                          className="text-3xl font-black text-zinc-950 sm:text-4xl dark:text-white"
                        />
                      </div>
                    ) : spoilerMasked ? (
                      <button
                        type="button"
                        onClick={() => setRevealed(true)}
                        className="mt-1 rounded-2xl bg-violet-500/12 px-4 py-2 text-xs font-extrabold text-violet-700 transition hover:bg-violet-500/20 dark:text-violet-300"
                      >
                        点击揭晓终场分
                      </button>
                    ) : match.state === 'pre' ? (
                      <div className="score-display text-2xl font-black text-zinc-400 sm:text-3xl dark:text-zinc-600">
                        VS
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 sm:gap-3.5">
                        <RollingNumber
                          value={match.home.score}
                          className="text-3xl font-black text-zinc-950 sm:text-4xl dark:text-white"
                        />
                        <span className="text-xl font-black text-zinc-300 dark:text-zinc-600">
                          :
                        </span>
                        <RollingNumber
                          badgeSide="right"
                          value={match.away.score}
                          className="text-3xl font-black text-zinc-950 sm:text-4xl dark:text-white"
                        />
                      </div>
                    )}

                    {!spoilerMasked && !showReplayScore && match.halftimeScore && (
                      <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
                        半场 {match.halftimeScore}
                      </span>
                    )}
                  </div>

                  {/* Away Club */}
                  <button
                    type="button"
                    onClick={() =>
                      onInspectTeam &&
                      match.away.id &&
                      onInspectTeam({
                        id: match.away.id,
                        nameCn: match.away.fullNameCn,
                        logo: match.away.logo,
                        color: match.away.color,
                        leagueKey:
                          match.leagueKey !== 'other'
                            ? (match.leagueKey as SoccerLeagueKey)
                            : undefined,
                      })
                    }
                    className="group flex flex-col items-center gap-2"
                  >
                    <div
                      style={{ backgroundColor: `${match.away.color}14` }}
                      className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200/70 p-2.5 transition group-hover:scale-105 sm:h-16 sm:w-16 dark:border-zinc-700/70 dark:bg-zinc-800"
                    >
                      {match.away.logo && (
                        <img
                          src={match.away.logo}
                          alt={match.away.nameCn}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-zinc-900 group-hover:underline sm:text-base dark:text-white">
                        {match.away.nameCn}
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400">
                        客队{' '}
                        {match.away.record && !spoilerMasked
                          ? `· ${match.away.record}`
                          : ''}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Goal Scorers Summary Columns */}
                {!spoilerMasked && (homeGoals.length > 0 || awayGoals.length > 0) && (
                  <div className="relative mt-4 grid grid-cols-2 gap-4 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                    <div className="space-y-1 text-right">
                      {homeGoals.map((g, idx) => {
                        const canP = Boolean(
                          onInspectPlayer && g.playerId && /^\d+$/.test(g.playerId)
                        );
                        return (
                          <div key={idx} className="text-zinc-600 dark:text-zinc-300">
                            <button
                              type="button"
                              disabled={!canP}
                              onClick={() => {
                                if (canP && g.playerId) {
                                  onInspectPlayer?.({
                                    id: g.playerId,
                                    nameCn: g.playerNameCn,
                                    teamId: match.home.id,
                                    teamNameCn: match.home.nameCn,
                                    teamLogo: match.home.logo,
                                    teamColor: match.home.color,
                                  });
                                }
                              }}
                              className={`font-bold ${
                                canP ? 'hover:underline' : 'cursor-default'
                              }`}
                            >
                              {g.playerNameCn}
                            </button>{' '}
                            <span className="text-zinc-400 tabular-nums">
                              {g.minute}
                              {g.isPenalty ? '(点)' : g.isOwnGoal ? '(乌)' : ''}
                            </span>{' '}
                            ⚽
                          </div>
                        );
                      })}
                    </div>
                    <div className="space-y-1 text-left">
                      {awayGoals.map((g, idx) => {
                        const canP = Boolean(
                          onInspectPlayer && g.playerId && /^\d+$/.test(g.playerId)
                        );
                        return (
                          <div key={idx} className="text-zinc-600 dark:text-zinc-300">
                            ⚽{' '}
                            <button
                              type="button"
                              disabled={!canP}
                              onClick={() => {
                                if (canP && g.playerId) {
                                  onInspectPlayer?.({
                                    id: g.playerId,
                                    nameCn: g.playerNameCn,
                                    teamId: match.away.id,
                                    teamNameCn: match.away.nameCn,
                                    teamLogo: match.away.logo,
                                    teamColor: match.away.color,
                                  });
                                }
                              }}
                              className={`font-bold ${
                                canP ? 'hover:underline' : 'cursor-default'
                              }`}
                            >
                              {g.playerNameCn}
                            </button>{' '}
                            <span className="text-zinc-400 tabular-nums">
                              {g.minute}
                              {g.isPenalty ? '(点)' : g.isOwnGoal ? '(乌)' : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Venue / Referee / Attendance Meta */}
                {(match.venue || detail?.referee || detail?.attendance) && (
                  <div className="relative mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-zinc-100 pt-2.5 text-[11px] text-zinc-400 dark:border-zinc-800/80 dark:text-zinc-500">
                    {match.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {match.venue}
                        {detail?.venueCity ? ` (${detail.venueCity})` : ''}
                      </span>
                    )}
                    {detail?.referee && (
                      <span className="inline-flex items-center gap-1">
                        <Shield className="h-3 w-3" />
                        主裁: {detail.referee}
                      </span>
                    )}
                    {detail?.attendance && (
                      <span className="tabular-nums">
                        现场观众: {detail.attendance.toLocaleString()}人
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Detail Sub-Tabs */}
              <div className="mt-4 grid grid-cols-4 rounded-2xl bg-zinc-200/75 p-1 dark:bg-zinc-800/90">
                {(
                  [
                    { id: 'timeline' as const, label: '攻势/回放', icon: Clock },
                    { id: 'lineups' as const, label: '首发阵型', icon: Users },
                    { id: 'stats' as const, label: '技术统计', icon: BarChart3 },
                    { id: 'preview' as const, label: '近期战绩', icon: History },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-colors sm:text-[13px] ${
                        active
                          ? 'text-zinc-950 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="soccer-detail-tab"
                          transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                          className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                        />
                      )}
                      <Icon className="relative z-10 hidden h-3.5 w-3.5 sm:block" />
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div className="mt-4 pb-6">
                {loading && !detail ? (
                  <div className="space-y-3 py-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-16 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
                      />
                    ))}
                  </div>
                ) : error && !detail ? (
                  <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                    {error}
                  </div>
                ) : spoilerMasked && tab === 'stats' ? (
                  <div className="flex flex-col items-center justify-center rounded-3xl border border-violet-500/25 bg-violet-500/[0.04] px-6 py-12 text-center">
                    <EyeOff className="h-7 w-7 text-violet-500" />
                    <p className="mt-2.5 text-sm font-extrabold text-zinc-900 dark:text-white">
                      防剧透保护开启中
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      全场技术统计包含射正与比分倾向。你可以切到「攻势/回放」体验 0 : 0 无剧透实况回放，或立即揭晓。
                    </p>
                    <div className="mt-4 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTab('timeline')}
                        className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-zinc-950"
                      >
                        进入 0 : 0 实况回放
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevealed(true)}
                        className="rounded-full bg-violet-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-500"
                      >
                        揭晓全场数据
                      </button>
                    </div>
                  </div>
                ) : detail ? (
                  tab === 'timeline' ? (
                    <TimelineEventsView
                      match={match}
                      events={detail.events}
                      commentary={detail.commentary}
                      stats={detail.stats}
                      spoilerMasked={spoilerMasked}
                      onUnlockSpoiler={() => setRevealed(true)}
                      onReplaySnapshotChange={setReplaySnap}
                      onInspectPlayer={onInspectPlayer}
                    />
                  ) : tab === 'lineups' ? (
                    <TacticalPitchView
                      match={match}
                      homeLineup={detail.homeLineup}
                      awayLineup={detail.awayLineup}
                      spoilerMasked={spoilerMasked}
                      onInspectPlayer={onInspectPlayer}
                    />
                  ) : tab === 'stats' ? (
                    <StatsComparisonView
                      stats={detail.stats}
                      homeName={match.home.nameCn}
                      awayName={match.away.nameCn}
                      homeColor={match.home.color}
                      awayColor={match.away.color}
                    />
                  ) : (
                    <div className="space-y-4">
                      {detail.h2h.length > 0 && (
                        <RecentFormCard
                          title="双方近期交锋记录"
                          items={detail.h2h}
                          onInspectTeam={onInspectTeam}
                        />
                      )}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <RecentFormCard
                          title={`${match.home.nameCn} · 近5场战绩`}
                          items={detail.homeRecent}
                          onInspectTeam={onInspectTeam}
                        />
                        <RecentFormCard
                          title={`${match.away.nameCn} · 近5场战绩`}
                          items={detail.awayRecent}
                          onInspectTeam={onInspectTeam}
                        />
                      </div>
                    </div>
                  )
                ) : (
                  <div className="flex items-center justify-center py-12 text-xs text-zinc-400">
                    <Activity className="mr-1.5 h-4 w-4 animate-spin" />
                    正在同步比赛详情…
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
