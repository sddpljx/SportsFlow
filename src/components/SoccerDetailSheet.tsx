import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Activity,
  BarChart3,
  Check,
  Clock,
  Eye,
  EyeOff,
  History,
  MapPin,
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
  onShareLink?: () => void;
  copiedShare?: boolean;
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

function parseFormationRows(formation: string, starters: SoccerLineupPlayer[]): SoccerLineupPlayer[][] {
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
  homeName,
  awayName,
  homeColor,
  awayColor,
  homeLineup,
  awayLineup,
  spoilerMasked,
}: {
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  homeLineup: SoccerTeamLineup;
  awayLineup: SoccerTeamLineup;
  spoilerMasked: boolean;
}) {
  const [distinctHome, distinctAway] = resolveDistinctColors(homeColor, awayColor);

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

  const renderNode = (p: SoccerLineupPlayer, color: string, xPct: number, yPct: number) => (
    <div
      key={p.id}
      style={{ left: `${xPct}%`, top: `${yPct}%` }}
      className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center"
    >
      <div className="relative">
        <div
          style={{ backgroundColor: color }}
          className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[11px] font-black text-white shadow-md tabular-nums sm:h-8 sm:w-8 sm:text-xs"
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
      <span className="mt-1 max-w-[4.6rem] truncate rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-2xs sm:max-w-[5.8rem] sm:text-[11px]">
        {p.nameCn}
      </span>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Formation Header Bar */}
      <div className="flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50/80 px-4 py-2.5 text-xs font-bold dark:border-zinc-800 dark:bg-zinc-800/60">
        <div className="flex items-center gap-2">
          <span
            style={{ backgroundColor: distinctHome }}
            className="h-2.5 w-2.5 rounded-full"
          />
          <span className="text-zinc-900 dark:text-white">{homeName}</span>
          {homeLineup.formation && (
            <span className="rounded-md bg-white px-2 py-0.5 font-extrabold tabular-nums text-zinc-600 shadow-2xs dark:bg-zinc-900 dark:text-zinc-300">
              {homeLineup.formation}
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold text-zinc-400">首发战术站位</span>
        <div className="flex items-center gap-2">
          {awayLineup.formation && (
            <span className="rounded-md bg-white px-2 py-0.5 font-extrabold tabular-nums text-zinc-600 shadow-2xs dark:bg-zinc-900 dark:text-zinc-300">
              {awayLineup.formation}
            </span>
          )}
          <span className="text-zinc-900 dark:text-white">{awayName}</span>
          <span
            style={{ backgroundColor: distinctAway }}
            className="h-2.5 w-2.5 rounded-full"
          />
        </div>
      </div>

      {/* Vertical Tactical Pitch (Home top -> attacking down; Away bottom -> attacking up) */}
      <div className="relative mx-auto aspect-[3/4.3] w-full max-w-lg overflow-hidden rounded-3xl border border-emerald-700/40 bg-gradient-to-b from-emerald-700 via-emerald-600 to-emerald-700 shadow-inner select-none sm:aspect-[3/3.9]">
        {/* Subtle Mow Stripes */}
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 36px, transparent 36px, transparent 72px)',
          }}
        />

        {/* Pitch Markings SVG */}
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
          {/* Top Penalty Box */}
          <rect x="78" y="14" width="144" height="58" />
          <rect x="112" y="14" width="76" height="22" />
          {/* Bottom Penalty Box */}
          <rect x="78" y="348" width="144" height="58" />
          <rect x="112" y="384" width="76" height="22" />
        </svg>

        {/* Home Starters (Top half: y = 8% .. 45%) */}
        {homeRows.map((row, rIdx) => {
          const yPct =
            homeRows.length <= 1
              ? 10
              : 8 + (rIdx / (homeRows.length - 1)) * 37;
          return row.map((player, cIdx) => {
            const xPct = ((cIdx + 1) / (row.length + 1)) * 100;
            return renderNode(player, distinctHome, xPct, yPct);
          });
        })}

        {/* Away Starters (Bottom half: GK at 92%, forwards near 55%) */}
        {awayRows.map((row, rIdx) => {
          const yPct =
            awayRows.length <= 1
              ? 90
              : 92 - (rIdx / (awayRows.length - 1)) * 37;
          // Mirror left-right for opposing direction
          const reversed = rIdx === 0 ? row : [...row].reverse();
          return reversed.map((player, cIdx) => {
            const xPct = ((cIdx + 1) / (reversed.length + 1)) * 100;
            return renderNode(player, distinctAway, xPct, yPct);
          });
        })}
      </div>

      {/* Substitutes & Bench Grid */}
      {(homeLineup.bench.length > 0 || awayLineup.bench.length > 0) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { label: `${homeName} · 替补席`, list: homeLineup.bench, color: distinctHome },
            { label: `${awayName} · 替补席`, list: awayLineup.bench, color: distinctAway },
          ].map((grp) => (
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
                {grp.list.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 shrink-0 text-right font-bold text-zinc-400 tabular-nums">
                        {p.jersey || '—'}
                      </span>
                      <span className="truncate font-bold text-zinc-800 dark:text-zinc-100">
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
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TimelineEventsView({
  events,
  commentary,
  homeName,
  awayName,
}: {
  events: SoccerKeyEventItem[];
  commentary: { sequence: number; clock: string; text: string }[];
  homeName: string;
  awayName: string;
}) {
  if (events.length === 0 && commentary.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/70 py-14 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        比赛尚未产生关键事件记录
      </div>
    );
  }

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
    <div className="space-y-5">
      {events.length > 0 && (
        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between text-xs font-extrabold text-zinc-500 dark:text-zinc-400">
            <span>{homeName}（主）</span>
            <span>比赛关键事件轴</span>
            <span>{awayName}（客）</span>
          </div>

          <div className="relative space-y-2.5 before:absolute before:top-2 before:bottom-2 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-zinc-200 dark:before:bg-zinc-800">
            {events.map((ev) => {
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
              return (
                <div
                  key={ev.id}
                  className={`relative z-10 flex items-center gap-2 ${
                    isHome ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  <div
                    className={`w-[calc(50%-1.5rem)] rounded-2xl border px-3 py-2 text-xs shadow-2xs ${
                      isHome ? 'text-right' : 'text-left'
                    } ${meta.cls}`}
                  >
                    <div
                      className={`flex items-center gap-1.5 font-bold ${
                        isHome ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <span>{meta.icon}</span>
                      <span>{ev.detailCn}</span>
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
      )}

      {commentary.length > 0 && (
        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-3 text-xs font-extrabold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
            实时场面播报（最新倒序）
          </div>
          <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800/70">
            {commentary.map((c) => (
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
  onShareLink,
  copiedShare = false,
}: SoccerDetailSheetProps) {
  const isMobile = useIsMobile();
  const dragControls = useDragControls();
  const match = detail?.match ?? seedMatch;

  const [tab, setTab] = useState<SoccerDetailTab>('timeline');
  const [revealed, setRevealed] = useState<boolean>(false);

  useEffect(() => {
    if (!seedMatch) return;
    setRevealed(false);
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
                        主队 {match.home.record && !spoilerMasked ? `· ${match.home.record}` : ''}
                      </div>
                    </div>
                  </button>

                  {/* Center Score / Kickoff */}
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold tabular-nums ${
                        match.state === 'in'
                          ? 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {match.state === 'in' && (
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      )}
                      {spoilerMasked ? '比分已隐藏' : match.statusText}
                    </span>

                    {spoilerMasked ? (
                      <button
                        type="button"
                        onClick={() => setRevealed(true)}
                        className="mt-1 rounded-2xl bg-violet-500/12 px-4 py-2 text-xs font-extrabold text-violet-700 transition hover:bg-violet-500/20 dark:text-violet-300"
                      >
                        点击揭晓比分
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

                    {!spoilerMasked && match.halftimeScore && (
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
                        客队 {match.away.record && !spoilerMasked ? `· ${match.away.record}` : ''}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Goal Scorers Summary Columns */}
                {!spoilerMasked && (homeGoals.length > 0 || awayGoals.length > 0) && (
                  <div className="relative mt-4 grid grid-cols-2 gap-4 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                    <div className="space-y-1 text-right">
                      {homeGoals.map((g, idx) => (
                        <div key={idx} className="text-zinc-600 dark:text-zinc-300">
                          <span className="font-bold">{g.playerNameCn}</span>{' '}
                          <span className="text-zinc-400 tabular-nums">
                            {g.minute}
                            {g.isPenalty ? '(点)' : g.isOwnGoal ? '(乌)' : ''}
                          </span>{' '}
                          ⚽
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1 text-left">
                      {awayGoals.map((g, idx) => (
                        <div key={idx} className="text-zinc-600 dark:text-zinc-300">
                          ⚽ <span className="font-bold">{g.playerNameCn}</span>{' '}
                          <span className="text-zinc-400 tabular-nums">
                            {g.minute}
                            {g.isPenalty ? '(点)' : g.isOwnGoal ? '(乌)' : ''}
                          </span>
                        </div>
                      ))}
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
                    { id: 'timeline' as const, label: '事件轴', icon: Clock },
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
                ) : spoilerMasked && (tab === 'timeline' || tab === 'stats') ? (
                  <div className="flex flex-col items-center justify-center rounded-3xl border border-violet-500/25 bg-violet-500/[0.04] px-6 py-12 text-center">
                    <EyeOff className="h-7 w-7 text-violet-500" />
                    <p className="mt-2.5 text-sm font-extrabold text-zinc-900 dark:text-white">
                      防剧透保护开启中
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      你可以先切换到「首发阵型」或「近期战绩」查看阵容，避免泄露进球时间与比分
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="mt-4 rounded-full bg-violet-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-500"
                    >
                      揭晓本场比分与事件轴
                    </button>
                  </div>
                ) : detail ? (
                  tab === 'timeline' ? (
                    <TimelineEventsView
                      events={detail.events}
                      commentary={detail.commentary}
                      homeName={match.home.nameCn}
                      awayName={match.away.nameCn}
                    />
                  ) : tab === 'lineups' ? (
                    <TacticalPitchView
                      homeName={match.home.nameCn}
                      awayName={match.away.nameCn}
                      homeColor={match.home.color}
                      awayColor={match.away.color}
                      homeLineup={detail.homeLineup}
                      awayLineup={detail.awayLineup}
                      spoilerMasked={spoilerMasked}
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
