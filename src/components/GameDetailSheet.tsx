import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  X,
  Activity,
  Users,
  Crosshair,
  Hexagon,
  Swords,
  PlayCircle,
  Radio,
  HeartPulse,
  Sparkles,
  Eye,
  EyeOff,
  Award,
  Share2,
  Check,
  Flame,
} from 'lucide-react';
import type {
  BoxscorePeriodKey,
  GameDetailResponse,
  NbaTeamHubSeed,
  NormalizedGame,
  PlayerCardSeed,
  PlayerStatLine,
  TeamSide,
  WinProbPoint,
} from '../types/nba';
import { RollingNumber } from './RollingNumber';
import { ExcitementBadge } from './GameCard';
import {
  JerseyBadge,
  NbaPositionBadge,
  PlayerHeadshot,
} from './PositionBadge';
import { NbaShotChart } from './NbaShotChart';
import { NbaPlayerRadar, resolveDistinctColors } from './NbaPlayerRadar';
import { NbaLeadFlowChart } from './NbaLeadFlowChart';
import {
  NbaPlayByPlayView,
  type ReplayScoreSnapshot,
} from './NbaPlayByPlayView';
import {
  NbaPregamePreview,
  type PregameFocusSection,
} from './NbaPregamePreview';

export type DetailTab = 'preview' | 'boxscore' | 'live' | 'shots' | 'radar' | 'team';

interface GameDetailSheetProps {
  seedGame: NormalizedGame | null;
  detail: GameDetailResponse | null;
  loading: boolean;
  error: string | null;
  initialTab?: DetailTab;
  autoStartReplay?: boolean;
  noSpoiler?: boolean;
  openNonce?: number;
  onClose: () => void;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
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

function parseShotPair(raw?: string): { made: number; att: number; pct: number | null } {
  if (!raw || !raw.includes('-')) return { made: 0, att: 0, pct: null };
  const [mStr, aStr] = raw.split('-');
  const made = Number(mStr) || 0;
  const att = Number(aStr) || 0;
  return {
    made,
    att,
    pct: att > 0 ? Math.round((made / att) * 100) : null,
  };
}

function ShootingSplitCell({
  raw,
  accentColor,
  bold = false,
}: {
  raw?: string;
  accentColor: string;
  bold?: boolean;
}) {
  const { made, att, pct } = parseShotPair(raw);
  if (att === 0) {
    return (
      <span className="text-xs font-medium text-zinc-300 tabular-nums dark:text-zinc-600">
        0/0
      </span>
    );
  }

  return (
    <div className="inline-flex flex-col items-end gap-1 tabular-nums">
      <span
        className={`text-[13px] leading-none whitespace-nowrap ${
          bold
            ? 'font-extrabold text-zinc-900 dark:text-zinc-100'
            : 'font-semibold text-zinc-800 dark:text-zinc-200'
        }`}
      >
        {made}/{att}
      </span>
      <div className="flex items-center gap-1">
        <div className="h-1 w-8 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            style={{
              width: `${Math.min(100, pct ?? 0)}%`,
              backgroundColor: (pct ?? 0) >= 50 ? '#10b981' : accentColor,
            }}
            className="h-full rounded-full opacity-85"
          />
        </div>
        <span className="text-[11px] font-medium leading-none text-zinc-400 dark:text-zinc-500">
          {pct}%
        </span>
      </div>
    </div>
  );
}

function WinProbChart({
  points,
  awayName,
  homeName,
  awayColor,
  homeColor,
  replayRatio = null,
  maskFuture = false,
}: {
  points: WinProbPoint[];
  awayName: string;
  homeName: string;
  awayColor: string;
  homeColor: string;
  replayRatio?: number | null;
  maskFuture?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-6 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60">
        暂无实时胜率曲线数据
      </div>
    );
  }

  const [distinctAway, distinctHome] = resolveDistinctColors(awayColor, homeColor);
  const width = 600;
  const height = 148;
  const padY = 14;

  const cutoffIdx =
    replayRatio !== null && replayRatio !== undefined
      ? Math.max(1, Math.min(points.length - 1, Math.round(replayRatio * (points.length - 1))))
      : null;

  const effectivePoints =
    maskFuture && cutoffIdx !== null ? points.slice(0, cutoffIdx + 1) : points;

  const coords = effectivePoints.map((pt, idx) => {
    const denom = maskFuture ? Math.max(1, points.length - 1) : Math.max(1, effectivePoints.length - 1);
    const x = (idx / denom) * width;
    const y = padY + ((100 - pt.homePct) / 100) * (height - padY * 2);
    return { x, y, homePct: pt.homePct };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const cursorIdx =
    cutoffIdx !== null ? Math.min(coords.length - 1, cutoffIdx) : null;

  const activePoint =
    hoverIdx !== null && coords[hoverIdx]
      ? coords[hoverIdx]
      : cursorIdx !== null && coords[cursorIdx]
      ? coords[cursorIdx]
      : coords[coords.length - 1];
  const homeAdv = activePoint.homePct >= 50;

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4.5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-2.5 flex items-center justify-between text-[13px]">
        <span className="font-bold text-zinc-800 dark:text-zinc-100">
          实时胜率走势
        </span>
        <span className="font-extrabold tabular-nums text-zinc-800 dark:text-zinc-100">
          {homeAdv
            ? `${homeName} ${activePoint.homePct.toFixed(1)}%`
            : `${awayName} ${(100 - activePoint.homePct).toFixed(1)}%`}
        </span>
      </div>

      <div className="relative">
        <div className="pointer-events-none flex justify-between text-xs font-semibold text-zinc-400">
          <span>{homeName} 100%</span>
          <span>50%</span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-36 w-full touch-none overflow-visible"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setHoverIdx(Math.round(ratio * (coords.length - 1)));
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <line
            x1={0}
            y1={height / 2}
            x2={width}
            y2={height / 2}
            stroke="currentColor"
            strokeDasharray="4 4"
            className="text-zinc-300 dark:text-zinc-700"
          />

          <motion.path
            d={pathD}
            fill="none"
            stroke={homeAdv ? distinctHome : distinctAway}
            strokeWidth={2.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />

          {cursorIdx !== null && coords[cursorIdx] && (
            <line
              x1={coords[cursorIdx].x}
              y1={0}
              x2={coords[cursorIdx].x}
              y2={height}
              stroke="#f59e0b"
              strokeWidth={1.8}
              strokeDasharray="3 2"
            />
          )}

          {hoverIdx !== null && (
            <line
              x1={activePoint.x}
              y1={0}
              x2={activePoint.x}
              y2={height}
              stroke="currentColor"
              strokeWidth={1}
              className="text-zinc-400/60 dark:text-zinc-500/60"
            />
          )}

          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r={5}
            fill={homeAdv ? distinctHome : distinctAway}
            className="stroke-white stroke-2 dark:stroke-zinc-900"
          />
        </svg>

        <div className="pointer-events-none flex justify-between text-xs font-semibold text-zinc-400">
          <span>{awayName} 100%</span>
          <span className="tabular-nums">Q1 → Q4</span>
        </div>
      </div>
    </div>
  );
}

function PlayerTable({
  players,
  totals,
  team,
  side,
  onInspectPlayer,
  onComparePlayer,
}: {
  players: PlayerStatLine[];
  totals: Record<string, string>;
  team: TeamSide;
  side: 'away' | 'home';
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
  onComparePlayer?: (id: string, side: 'away' | 'home') => void;
}) {
  const activePlayers = players.filter((p) => !p.didNotPlay);
  const starters = activePlayers.filter((p) => p.starter);
  const bench = activePlayers.filter((p) => !p.starter);
  const dnpList = players.filter((p) => p.didNotPlay);

  const maxPts = useMemo(
    () => Math.max(20, ...activePlayers.map((p) => p.pts)),
    [activePlayers]
  );

  // Top 3 Impact Stars on this team for editorial visual hierarchy
  const topImpactStars = useMemo(() => {
    return [...activePlayers]
      .sort((a, b) => {
        const impactA = a.pts + a.reb * 0.6 + a.ast * 0.8 + (a.stl + a.blk) * 1.1;
        const impactB = b.pts + b.reb * 0.6 + b.ast * 0.8 + (b.stl + b.blk) * 1.1;
        return impactB - impactA;
      })
      .slice(0, 3);
  }, [activePlayers]);

  const openPlayerCard = (p: PlayerStatLine) => {
    if (!onInspectPlayer || !/^\d+$/.test(p.id)) return;
    onInspectPlayer({
      id: p.id,
      name: p.name,
      nameCn: p.nameCn,
      headshot: p.headshot,
      jersey: p.jersey,
      position: p.position,
      teamAbbr: team.abbr,
      teamNameCn: team.nameCn,
      teamColor: team.color,
    });
  };

  const renderRows = (list: PlayerStatLine[], groupLabel: string, subEn: string) => {
    if (list.length === 0) return null;
    return (
      <>
        <tr className="border-b border-zinc-200/70 bg-zinc-50/95 text-xs font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/70 dark:text-zinc-400">
          <td className="sticky left-0 z-10 bg-zinc-50/98 px-2.5 py-2 text-left whitespace-nowrap sm:px-4 sm:py-2.5 dark:bg-zinc-800/98">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span
                style={{ backgroundColor: team.color }}
                className="h-3.5 w-1 shrink-0 rounded-full"
              />
              <span className="text-zinc-800 dark:text-zinc-100">{groupLabel}</span>
              <span className="hidden text-[11px] font-semibold tracking-wider text-zinc-400 uppercase sm:inline dark:text-zinc-500">
                {subEn}
              </span>
            </div>
          </td>
          <td className="px-2 py-2 text-right whitespace-nowrap sm:px-2.5 sm:py-2.5">时间</td>
          <td className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3 sm:py-2.5">得分</td>
          <td className="px-2 py-2 text-right whitespace-nowrap sm:px-2.5 sm:py-2.5">篮板</td>
          <td className="px-2 py-2 text-right whitespace-nowrap sm:px-2.5 sm:py-2.5">助攻</td>
          <td className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3 sm:py-2.5">投篮</td>
          <td className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3 sm:py-2.5">三分</td>
          <td className="px-2.5 py-2 text-right whitespace-nowrap sm:px-3 sm:py-2.5">罚球</td>
          <td className="px-2.5 py-2 text-right whitespace-nowrap sm:py-2.5">断 / 帽</td>
          <td className="px-3 py-2 text-right whitespace-nowrap sm:px-4 sm:py-2.5">正负值</td>
        </tr>
        {list.map((p) => {
          const pmNum = Number(p.plusMinus) || 0;
          const pmDisplay =
            pmNum > 0 && !String(p.plusMinus).startsWith('+')
              ? `+${pmNum}`
              : p.plusMinus;
          const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(p.id));
          const ptsRatio = Math.min(100, Math.round((p.pts / maxPts) * 100));

          return (
            <tr
              key={p.id}
              onClick={() => openPlayerCard(p)}
              className={`group border-b border-zinc-100 text-[13px] transition-colors hover:bg-zinc-50/95 sm:text-sm dark:border-zinc-800/70 dark:hover:bg-zinc-800/40 ${
                canInspect ? 'cursor-pointer' : ''
              }`}
            >
              {/* Rich Player Identity Cell */}
              <td className="sticky left-0 z-10 min-w-[138px] max-w-[156px] bg-white px-2.5 py-2.5 group-hover:bg-zinc-50 sm:min-w-[216px] sm:max-w-[244px] sm:px-4 sm:py-3 dark:bg-zinc-900 dark:group-hover:bg-zinc-800/70">
                <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <PlayerHeadshot
                      src={p.headshot}
                      nameCn={p.nameCn}
                      teamColor={team.color}
                      sizeClass="h-8 w-8 sm:h-10 sm:w-10"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="max-w-[5.75rem] truncate text-[13px] font-bold text-zinc-900 group-hover:underline sm:max-w-[9rem] sm:text-sm dark:text-zinc-50">
                          {p.nameCn}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 sm:mt-1 sm:gap-1.5">
                        {p.jersey && (
                          <span className="text-[11px] font-semibold text-zinc-400 tabular-nums sm:text-xs dark:text-zinc-500">
                            #{p.jersey}
                          </span>
                        )}
                        {p.position && (
                          <NbaPositionBadge position={p.position} size="xs" showCode={false} />
                        )}
                      </div>
                    </div>
                  </div>

                  {onComparePlayer && (
                    <button
                      type="button"
                      title="送入球星六维雷达 PK"
                      onClick={(e) => {
                        e.stopPropagation();
                        onComparePlayer(p.id, side);
                      }}
                      className="hidden shrink-0 rounded-lg border border-transparent p-1.5 text-zinc-400 opacity-0 transition hover:border-zinc-200 hover:bg-white hover:text-zinc-900 group-hover:opacity-100 sm:inline-flex dark:text-zinc-500 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <Swords className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </td>

              {/* MIN */}
              <td className="px-2.5 py-3 text-right text-[13px] font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
                {p.min}
              </td>

              {/* PTS with proportional visual bar */}
              <td className="px-3 py-3 text-right tabular-nums">
                <div className="inline-flex flex-col items-end gap-1">
                  <span
                    className={`score-display text-base font-black leading-none ${
                      p.pts >= 25
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {p.pts}
                  </span>
                  <div className="h-1 w-10 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      style={{
                        width: `${ptsRatio}%`,
                        backgroundColor: p.pts >= 25 ? '#f59e0b' : team.color,
                      }}
                      className="h-full rounded-full opacity-90"
                    />
                  </div>
                </div>
              </td>

              {/* REB (double-digit highlight) */}
              <td className="px-2.5 py-3 text-right tabular-nums">
                <span
                  className={
                    p.reb >= 10
                      ? 'inline-flex rounded-md bg-amber-500/14 px-1.5 py-0.5 text-sm font-extrabold text-amber-700 dark:bg-amber-400/18 dark:text-amber-300'
                      : 'text-sm font-semibold text-zinc-700 dark:text-zinc-200'
                  }
                >
                  {p.reb}
                </span>
              </td>

              {/* AST (double-digit highlight) */}
              <td className="px-2.5 py-3 text-right tabular-nums">
                <span
                  className={
                    p.ast >= 10
                      ? 'inline-flex rounded-md bg-sky-500/14 px-1.5 py-0.5 text-sm font-extrabold text-sky-700 dark:bg-sky-400/18 dark:text-sky-300'
                      : 'text-sm font-semibold text-zinc-700 dark:text-zinc-200'
                  }
                >
                  {p.ast}
                </span>
              </td>

              {/* FG / 3PT / FT with visual efficiency bar */}
              <td className="px-3 py-3 text-right">
                <ShootingSplitCell raw={p.fg} accentColor={team.color} />
              </td>
              <td className="px-3 py-3 text-right">
                <ShootingSplitCell raw={p.fg3} accentColor="#f59e0b" />
              </td>
              <td className="px-3 py-3 text-right">
                <ShootingSplitCell raw={p.ft} accentColor="#10b981" />
              </td>

              {/* STL / BLK */}
              <td className="px-2.5 py-3 text-right tabular-nums whitespace-nowrap">
                <span
                  className={
                    p.stl + p.blk >= 3
                      ? 'font-bold text-emerald-600 dark:text-emerald-400'
                      : 'text-[13px] font-medium text-zinc-500 dark:text-zinc-400'
                  }
                >
                  {p.stl} / {p.blk}
                </span>
              </td>

              {/* +/- Pill */}
              <td className="px-4 py-3 text-right tabular-nums">
                <span
                  className={`inline-flex min-w-[40px] justify-center rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                    pmNum > 0
                      ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300'
                      : pmNum < 0
                      ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/16 dark:text-rose-300'
                      : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {pmDisplay}
                </span>
              </td>
            </tr>
          );
        })}
      </>
    );
  };

  if (activePlayers.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-zinc-400">
        比赛尚未开始或暂无球员出场统计
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 1. Top 3 Team Impact Stars Banner */}
      {topImpactStars.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold whitespace-nowrap text-zinc-700 dark:text-zinc-200">
              <Award className="h-4 w-4 shrink-0 text-amber-500" />
              <span>{team.nameCn} 本场核心表现</span>
            </div>
            <span className="truncate text-[11px] text-zinc-400 sm:text-xs dark:text-zinc-500">
              点击球员看近10场走势
            </span>
          </div>

          <div className="no-scrollbar -mx-0.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-0.5 pb-0.5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0">
            {topImpactStars.map((p, rankIdx) => {
              const pmNum = Number(p.plusMinus) || 0;
              const pmDisplay =
                pmNum > 0 && !String(p.plusMinus).startsWith('+')
                  ? `+${pmNum}`
                  : p.plusMinus;
              const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(p.id));
              return (
                <div
                  key={`star-${p.id}`}
                  onClick={() => openPlayerCard(p)}
                  className={`relative min-w-[228px] shrink-0 snap-start overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-50/65 px-3 py-2.5 transition sm:min-w-0 sm:px-3.5 sm:py-2.5 dark:border-zinc-800 dark:bg-zinc-800/45 ${
                    canInspect
                      ? 'cursor-pointer hover:border-zinc-300 hover:bg-white dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80'
                      : ''
                  }`}
                >
                  <div
                    className="pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.13]"
                    style={{
                      background: `radial-gradient(circle at 15% 0%, ${team.color}, transparent 75%)`,
                    }}
                  />

                  <div className="relative flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerHeadshot
                        src={p.headshot}
                        nameCn={p.nameCn}
                        teamColor={team.color}
                        sizeClass="h-10 w-10"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="max-w-[7rem] truncate text-sm font-extrabold text-zinc-900 dark:text-white">
                            {p.nameCn}
                          </span>
                          {rankIdx === 0 && (
                            <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                              MVP
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <JerseyBadge jersey={p.jersey} />
                          <NbaPositionBadge position={p.position} size="xs" />
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-extrabold tabular-nums ${
                        pmNum > 0
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : pmNum < 0
                          ? 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
                          : 'bg-zinc-200/70 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {pmDisplay}
                    </span>
                  </div>

                  <div className="relative mt-2 flex items-baseline justify-between border-t border-zinc-200/60 pt-2 tabular-nums dark:border-zinc-700/60">
                    <div className="flex items-baseline gap-2.5">
                      <div>
                        <span className="score-display text-xl font-black text-zinc-950 dark:text-white">
                          {p.pts}
                        </span>
                        <span className="ml-0.5 text-xs font-semibold text-zinc-400">
                          分
                        </span>
                      </div>
                      <div>
                        <span className="text-sm font-extrabold text-zinc-800 dark:text-zinc-200">
                          {p.reb}
                        </span>
                        <span className="ml-0.5 text-xs text-zinc-400">板</span>
                      </div>
                      <div>
                        <span className="text-sm font-extrabold text-zinc-800 dark:text-zinc-200">
                          {p.ast}
                        </span>
                        <span className="ml-0.5 text-xs text-zinc-400">助</span>
                      </div>
                    </div>

                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      投篮 {p.fg.replace('-', '/')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Full Roster Analytics Table */}
      <div className="overflow-x-auto rounded-2xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full border-collapse">
          <tbody>
            {renderRows(starters, '首发五虎', 'STARTERS')}
            {renderRows(bench, '替补轮换', 'BENCH')}
            {totals.PTS && (
              <tr className="bg-zinc-50/95 text-[13px] font-bold text-zinc-900 sm:text-sm dark:bg-zinc-800/85 dark:text-zinc-100">
                <td className="sticky left-0 z-10 bg-zinc-50 px-2.5 py-3 whitespace-nowrap sm:px-4 sm:py-3.5 dark:bg-zinc-800">
                  <div className="flex items-center gap-2">
                    <img
                      src={team.logo}
                      alt={team.nameCn}
                      className="h-5 w-5 shrink-0 object-contain"
                    />
                    <span>全队总计</span>
                  </div>
                </td>
                <td className="px-2.5 py-3.5 text-right text-zinc-400 tabular-nums">—</td>
                <td className="score-display px-3 py-3.5 text-right text-base font-black tabular-nums">
                  {totals.PTS}
                </td>
                <td className="px-2.5 py-3.5 text-right tabular-nums">{totals.REB}</td>
                <td className="px-2.5 py-3.5 text-right tabular-nums">{totals.AST}</td>
                <td className="px-3 py-3.5 text-right">
                  <ShootingSplitCell raw={totals.FG} accentColor={team.color} bold />
                </td>
                <td className="px-3 py-3.5 text-right">
                  <ShootingSplitCell raw={totals['3PT']} accentColor="#f59e0b" bold />
                </td>
                <td className="px-3 py-3.5 text-right">
                  <ShootingSplitCell raw={totals.FT} accentColor="#10b981" bold />
                </td>
                <td className="px-2.5 py-3.5 text-right text-[13px] tabular-nums whitespace-nowrap">
                  {totals.STL || 0} / {totals.BLK || 0}
                </td>
                <td className="px-4 py-3.5 text-right text-zinc-400 tabular-nums">—</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {dnpList.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-semibold text-zinc-400">未出场球员：</span>
          {dnpList.map((d) => (
            <span
              key={d.id}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
            >
              <span>{d.nameCn}</span>
              {d.position && (
                <span className="text-[11px] text-zinc-400">{d.position}</span>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function GameDetailSheet({
  seedGame,
  detail,
  loading,
  error,
  initialTab = 'boxscore',
  autoStartReplay = false,
  noSpoiler = false,
  openNonce = 0,
  onClose,
  onInspectPlayer,
  onInspectTeam,
  onShareLink,
  copiedShare = false,
}: GameDetailSheetProps) {
  const isMobile = useIsMobile();
  const dragControls = useDragControls();
  const [tab, setTab] = useState<DetailTab>(() => {
    if (seedGame?.state === 'pre') return 'preview';
    if (noSpoiler && (seedGame?.state === 'post' || seedGame?.state === 'in')) {
      return 'live';
    }
    return initialTab;
  });
  const [preSection, setPreSection] = useState<PregameFocusSection>('all');
  const [spoilerRevealed, setSpoilerRevealed] = useState<boolean>(false);
  const [teamSide, setTeamSide] = useState<'away' | 'home'>('away');
  const [boxPeriod, setBoxPeriod] = useState<BoxscorePeriodKey>('all');
  const [flowMode, setFlowMode] = useState<'lead' | 'winprob'>('lead');
  const [radarFocus, setRadarFocus] = useState<{
    id: string;
    side: 'away' | 'home';
  } | null>(null);
  const [replaySnap, setReplaySnap] = useState<ReplayScoreSnapshot | null>(null);
  const [syncChartsWithReplay, setSyncChartsWithReplay] = useState<boolean>(true);

  const game = detail?.game ?? seedGame;
  const activeReplay = replaySnap;
  const isSpoilerLocked = Boolean(
    noSpoiler &&
      !spoilerRevealed &&
      game &&
      (game.state === 'post' || game.state === 'in')
  );
  const totalInjuries =
    (detail?.preview?.away.injuries.length ?? 0) +
    (detail?.preview?.home.injuries.length ?? 0);

  useEffect(() => {
    if (seedGame?.id) {
      if (seedGame.state === 'pre') {
        setTab('preview');
      } else if (noSpoiler && (seedGame.state === 'post' || seedGame.state === 'in')) {
        setTab('live');
      } else {
        setTab(initialTab);
      }
      setPreSection('all');
      setSpoilerRevealed(false);
      setTeamSide('away');
      setBoxPeriod('all');
      setFlowMode('lead');
      setRadarFocus(null);
      setReplaySnap(null);
      setSyncChartsWithReplay(true);
    }
  }, [seedGame?.id, seedGame?.state === 'pre', noSpoiler, initialTab, openNonce]);

  useEffect(() => {
    if (!seedGame) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [seedGame, onClose]);

  const maxPeriods = useMemo(() => {
    if (!game) return 4;
    return Math.max(4, game.away.linescores.length, game.home.linescores.length);
  }, [game]);

  const unitBreakdown = useMemo(() => {
    if (!detail) return null;
    const calc = (list: PlayerStatLine[]) => {
      const active = list.filter((p) => !p.didNotPlay);
      const starterPts = active.filter((p) => p.starter).reduce((s, p) => s + p.pts, 0);
      const benchPts = active.filter((p) => !p.starter).reduce((s, p) => s + p.pts, 0);
      return { starterPts, benchPts };
    };
    return {
      away: calc(detail.boxscore.away.players),
      home: calc(detail.boxscore.home.players),
    };
  }, [detail]);

  return (
    <AnimatePresence>
      {game && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.div
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 16 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 110 || info.velocity.y > 550)) {
                onClose();
              }
            }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-h-[90vh] md:max-w-4xl md:rounded-3xl lg:max-w-[960px] dark:border-zinc-800 dark:bg-zinc-900"
          >
            {isMobile && (
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-0.5 active:cursor-grabbing"
              >
                <div className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>
            )}

            {/* Compact Broadcast Match Scoreboard Hero */}
            <div
              onPointerDown={(e) => {
                if (isMobile && !(e.target as HTMLElement).closest('button')) {
                  dragControls.start(e);
                }
              }}
              className="relative shrink-0 overflow-x-clip border-b border-zinc-100 px-3.5 pt-2 pb-2.5 sm:px-5 md:px-5 md:pt-3 md:pb-2.5 dark:border-zinc-800"
            >
              {/* Ambient dual-team hero wash */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.12]"
                style={{
                  background: `linear-gradient(90deg, ${game.away.color} 0%, transparent 50%, ${game.home.color} 100%)`,
                }}
              />

              {/* Row 1: Status + Excitement + Venue (Left) & Anti-Spoiler + Share + Close (Right) */}
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold text-zinc-500 sm:gap-2 dark:text-zinc-400">
                  {game.tournamentNote && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                      {game.tournamentNote}
                    </span>
                  )}
                  {activeReplay ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-amber-700 tabular-nums dark:bg-amber-400/16 dark:text-amber-300">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full bg-amber-500 ${
                          activeReplay.isPlaying ? 'animate-pulse' : ''
                        }`}
                      />
                      <span>
                        实况回放 ·{' '}
                        {activeReplay.period <= 4
                          ? `Q${activeReplay.period}`
                          : `OT${activeReplay.period - 4}`}{' '}
                        {activeReplay.clock}
                      </span>
                    </span>
                  ) : isSpoilerLocked ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/14 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-violet-700 dark:bg-violet-400/18 dark:text-violet-300">
                      <EyeOff className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden">防剧透 · 0:0</span>
                      <span className="hidden sm:inline">防剧透保护中 · 从 0 : 0 演进</span>
                    </span>
                  ) : (
                    <span
                      className={
                        game.state === 'in'
                          ? 'rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                          : 'rounded-md bg-zinc-100/90 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                      }
                    >
                      {game.statusText}
                    </span>
                  )}

                  {game.excitement && (
                    <ExcitementBadge excitement={game.excitement} showScore />
                  )}

                  {game.venue && !isSpoilerLocked && (
                    <span className="hidden max-w-[180px] truncate text-[11px] text-zinc-400 lg:inline dark:text-zinc-500">
                      · {game.venue}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {noSpoiler && (game.state === 'post' || game.state === 'in') && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isSpoilerLocked) {
                          setSpoilerRevealed(true);
                        } else {
                          setSpoilerRevealed(false);
                          setTab('live');
                        }
                      }}
                      className={`inline-flex h-7.5 items-center gap-1 rounded-full border px-2.5 text-xs font-bold whitespace-nowrap transition sm:h-8 ${
                        isSpoilerLocked
                          ? 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                          : 'border-violet-400/40 bg-violet-500/10 text-violet-700 hover:bg-violet-500/18 dark:text-violet-300'
                      }`}
                    >
                      {isSpoilerLocked ? (
                        <>
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">显示赛果</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">恢复防剧透</span>
                        </>
                      )}
                    </button>
                  )}

                  {onShareLink && (
                    <button
                      type="button"
                      onClick={onShareLink}
                      title="复制本场战报链接"
                      className="inline-flex h-7.5 items-center gap-1 rounded-full bg-zinc-100 px-2.5 text-xs font-bold text-zinc-600 transition hover:bg-zinc-200 hover:text-zinc-900 sm:h-8 sm:px-3 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                    >
                      {copiedShare ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          <span className="hidden sm:inline">已复制</span>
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
                    className="flex h-7.5 w-7.5 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 sm:h-8 sm:w-8 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Row 2: Horizontal Broadcast Matchup + Center Score & Integrated Quarter Capsule */}
              <div className="relative mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-5">
                {/* Away Team (Horizontal: Name/Record on left, Tinted Logo next to score on sm+) */}
                <div
                  onClick={() =>
                    onInspectTeam?.({
                      id: game.away.id,
                      abbr: game.away.abbr,
                      nameCn: game.away.fullNameCn,
                      logo: game.away.logo,
                      color: game.away.color,
                    })
                  }
                  title={onInspectTeam ? `查看 ${game.away.fullNameCn} 球队主页` : undefined}
                  className={`flex min-w-0 items-center justify-start gap-2.5 sm:flex-row-reverse sm:justify-start sm:gap-3 sm:text-right ${
                    onInspectTeam ? 'group/tm cursor-pointer' : ''
                  }`}
                >
                  <div
                    style={{ backgroundColor: `${game.away.color}14` }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-zinc-200/70 p-1.5 transition group-hover/tm:scale-105 sm:h-12 sm:w-12 sm:p-2 dark:border-zinc-700/70 dark:bg-zinc-800/80"
                  >
                    <img
                      src={game.away.logo}
                      alt={game.away.nameCn}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold leading-tight text-zinc-900 group-hover/tm:underline sm:text-[17px] dark:text-white">
                      <span className="sm:hidden">{game.away.nameCn}</span>
                      <span className="hidden sm:inline">{game.away.fullNameCn}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-zinc-500 tabular-nums sm:justify-end sm:text-xs dark:text-zinc-400">
                      <span className="truncate">
                        {isSpoilerLocked
                          ? '客场作战'
                          : `${game.away.record}${
                              detail?.preview?.away.splitLabelCn
                                ? ` · ${detail.preview.away.splitLabelCn}`
                                : ' · 客场'
                            }`}
                      </span>
                      {game.state === 'pre' && detail?.preview?.away.streakCn && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            detail.preview.away.isWinStreak
                              ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                              : 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
                          }`}
                        >
                          {detail.preview.away.streakCn}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Center Score + Tucked Quarter Capsule */}
                <div className="flex flex-col items-center justify-center px-1">
                  {game.state === 'pre' && !activeReplay ? (
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 items-center justify-center rounded-xl bg-zinc-100 px-2.5 text-xs font-black tracking-wider text-zinc-500 dark:bg-zinc-800 dark:text-zinc-300">
                        VS
                      </span>
                      <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-blue-700 tabular-nums dark:bg-blue-400/15 dark:text-blue-300">
                        {game.beijingTime} 开球
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 sm:gap-3.5">
                        <RollingNumber
                          value={
                            isSpoilerLocked
                              ? activeReplay
                                ? activeReplay.awayScore
                                : 0
                              : activeReplay
                              ? activeReplay.awayScore
                              : game.away.score
                          }
                          className={`text-2xl font-black leading-none sm:text-[36px] ${
                            !isSpoilerLocked &&
                            !activeReplay &&
                            game.state === 'post' &&
                            !game.away.winner
                              ? 'text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-950 dark:text-white'
                          }`}
                        />
                        <span className="text-lg font-light text-zinc-300 sm:text-xl dark:text-zinc-600">
                          :
                        </span>
                        <RollingNumber
                          badgeSide="right"
                          value={
                            isSpoilerLocked
                              ? activeReplay
                                ? activeReplay.homeScore
                                : 0
                              : activeReplay
                              ? activeReplay.homeScore
                              : game.home.score
                          }
                          className={`text-2xl font-black leading-none sm:text-[36px] ${
                            !isSpoilerLocked &&
                            !activeReplay &&
                            game.state === 'post' &&
                            !game.home.winner
                              ? 'text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-950 dark:text-white'
                          }`}
                        />
                      </div>

                      {/* Desktop Integrated Single-Line Quarter Capsule */}
                      {game.state !== 'pre' &&
                        !isSpoilerLocked &&
                        (game.away.linescores.length > 0 ||
                          game.home.linescores.length > 0) && (
                          <div className="mt-1.5 hidden sm:flex">
                            <div className="no-scrollbar inline-flex max-w-[340px] items-center divide-x divide-zinc-200/75 overflow-x-auto rounded-lg border border-zinc-200/75 bg-white/80 px-1.5 py-0.5 text-[11px] whitespace-nowrap tabular-nums backdrop-blur-xs dark:divide-zinc-700/75 dark:border-zinc-700/80 dark:bg-zinc-800/85">
                              {Array.from({ length: maxPeriods }).map((_, idx) => {
                                const aQ = game.away.linescores[idx];
                                const hQ = game.home.linescores[idx];
                                const aLead =
                                  typeof aQ === 'number' &&
                                  typeof hQ === 'number' &&
                                  aQ > hQ;
                                const hLead =
                                  typeof aQ === 'number' &&
                                  typeof hQ === 'number' &&
                                  hQ > aQ;
                                return (
                                  <span
                                    key={idx}
                                    className="inline-flex shrink-0 items-center gap-1 px-2"
                                  >
                                    <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500">
                                      {idx < 4 ? `Q${idx + 1}` : `OT${idx - 3}`}
                                    </span>
                                    <span
                                      className={
                                        aLead
                                          ? 'font-extrabold text-zinc-900 dark:text-white'
                                          : 'font-medium text-zinc-500 dark:text-zinc-400'
                                      }
                                    >
                                      {aQ ?? '-'}
                                    </span>
                                    <span className="text-zinc-300 dark:text-zinc-600">
                                      -
                                    </span>
                                    <span
                                      className={
                                        hLead
                                          ? 'font-extrabold text-zinc-900 dark:text-white'
                                          : 'font-medium text-zinc-500 dark:text-zinc-400'
                                      }
                                    >
                                      {hQ ?? '-'}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}
                    </>
                  )}
                </div>

                {/* Home Team (Horizontal Mirror: Tinted Logo next to score, Name/Record on right) */}
                <div
                  onClick={() =>
                    onInspectTeam?.({
                      id: game.home.id,
                      abbr: game.home.abbr,
                      nameCn: game.home.fullNameCn,
                      logo: game.home.logo,
                      color: game.home.color,
                    })
                  }
                  title={onInspectTeam ? `查看 ${game.home.fullNameCn} 球队主页` : undefined}
                  className={`flex min-w-0 flex-row-reverse items-center justify-start gap-2.5 text-right sm:flex-row sm:gap-3 sm:text-left ${
                    onInspectTeam ? 'group/tm cursor-pointer' : ''
                  }`}
                >
                  <div
                    style={{ backgroundColor: `${game.home.color}14` }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-zinc-200/70 p-1.5 transition group-hover/tm:scale-105 sm:h-12 sm:w-12 sm:p-2 dark:border-zinc-700/70 dark:bg-zinc-800/80"
                  >
                    <img
                      src={game.home.logo}
                      alt={game.home.nameCn}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold leading-tight text-zinc-900 group-hover/tm:underline sm:text-[17px] dark:text-white">
                      <span className="sm:hidden">{game.home.nameCn}</span>
                      <span className="hidden sm:inline">{game.home.fullNameCn}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-end gap-1.5 text-[11px] font-medium text-zinc-500 tabular-nums sm:justify-start sm:text-xs dark:text-zinc-400">
                      <span className="truncate">
                        {isSpoilerLocked
                          ? '主场作战'
                          : `${game.home.record}${
                              detail?.preview?.home.splitLabelCn
                                ? ` · ${detail.preview.home.splitLabelCn}`
                                : ' · 主场'
                            }`}
                      </span>
                      {game.state === 'pre' && detail?.preview?.home.streakCn && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            detail.preview.home.isWinStreak
                              ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                              : 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
                          }`}
                        >
                          {detail.preview.home.streakCn}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobile Compact Single-Row Quarter Strip */}
              {game.state !== 'pre' &&
                !isSpoilerLocked &&
                (game.away.linescores.length > 0 || game.home.linescores.length > 0) && (
                  <div className="mt-1.5 flex justify-center sm:hidden">
                    <div className="no-scrollbar inline-flex max-w-full items-center divide-x divide-zinc-200/70 overflow-x-auto rounded-lg border border-zinc-200/70 bg-zinc-50/95 px-1.5 py-0.5 text-[11px] whitespace-nowrap tabular-nums dark:divide-zinc-700/70 dark:border-zinc-800 dark:bg-zinc-800/75">
                      {Array.from({ length: maxPeriods }).map((_, idx) => {
                        const aQ = game.away.linescores[idx];
                        const hQ = game.home.linescores[idx];
                        const aLead =
                          typeof aQ === 'number' &&
                          typeof hQ === 'number' &&
                          aQ > hQ;
                        const hLead =
                          typeof aQ === 'number' &&
                          typeof hQ === 'number' &&
                          hQ > aQ;
                        return (
                          <span
                            key={idx}
                            className="inline-flex shrink-0 items-center gap-1 px-2"
                          >
                            <span className="font-bold text-zinc-400 dark:text-zinc-500">
                              {idx < 4 ? `Q${idx + 1}` : `OT${idx - 3}`}
                            </span>
                            <span
                              className={
                                aLead
                                  ? 'font-extrabold text-zinc-900 dark:text-white'
                                  : 'font-medium text-zinc-500 dark:text-zinc-400'
                              }
                            >
                              {aQ ?? '-'}
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-600">-</span>
                            <span
                              className={
                                hLead
                                  ? 'font-extrabold text-zinc-900 dark:text-white'
                                  : 'font-medium text-zinc-500 dark:text-zinc-400'
                              }
                            >
                              {hQ ?? '-'}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Row 3: Compact Navigation Bar & Team Switcher */}
              <div className="relative mt-2 flex items-center justify-between gap-2 sm:mt-2.5">
                {game.state === 'pre' ? (
                  <div className="no-scrollbar flex max-w-full items-center overflow-x-auto rounded-xl bg-zinc-100 p-0.5 dark:bg-zinc-800">
                    {(
                      [
                        { id: 'all' as const, label: '对阵前瞻', icon: Sparkles },
                        {
                          id: 'injuries' as const,
                          label: '伤病名单',
                          icon: HeartPulse,
                          badge: totalInjuries > 0 ? totalInjuries : undefined,
                        },
                        { id: 'matchup' as const, label: '交手 & 实力', icon: Activity },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = preSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setTab('preview');
                            setPreSection(item.id);
                          }}
                          className={`relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[12.5px] ${
                            active
                              ? 'text-zinc-900 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {active && (
                            <motion.div
                              layoutId="detail-pre-tab"
                              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                            />
                          )}
                          <Icon
                            className={`relative z-10 h-3.5 w-3.5 shrink-0 ${
                              item.id === 'injuries'
                                ? 'text-rose-500'
                                : item.id === 'all'
                                ? 'text-amber-500'
                                : 'text-emerald-500'
                            }`}
                          />
                          <span className="relative z-10">{item.label}</span>
                          {'badge' in item && item.badge !== undefined && (
                            <span className="relative z-10 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-600 tabular-nums dark:bg-rose-400/20 dark:text-rose-300">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="no-scrollbar flex max-w-full items-center overflow-x-auto rounded-xl bg-zinc-100 p-0.5 dark:bg-zinc-800">
                    {[
                      { id: 'boxscore' as const, label: '球员统计', icon: Users },
                      {
                        id: 'live' as const,
                        label: game.state === 'post' ? '实况回放' : '文字直播',
                        icon: game.state === 'post' ? PlayCircle : Radio,
                      },
                      { id: 'shots' as const, label: '投篮图', icon: Crosshair },
                      { id: 'radar' as const, label: '球星 PK', icon: Hexagon },
                      { id: 'team' as const, label: '走势 & 团队', icon: Activity },
                      {
                        id: 'preview' as const,
                        label: '伤病 & 交手',
                        icon: HeartPulse,
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      const showLiveDot = item.id === 'live' && game.state === 'in';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:px-3 sm:text-[12.5px] ${
                            active
                              ? 'text-zinc-900 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {active && (
                            <motion.div
                              layoutId="detail-main-tab"
                              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                            />
                          )}
                          <Icon
                            className={`relative z-10 h-3.5 w-3.5 shrink-0 ${
                              item.id === 'live' && game.state === 'post'
                                ? 'text-amber-500'
                                : showLiveDot
                                ? 'text-emerald-500'
                                : item.id === 'preview' && totalInjuries > 0
                                ? 'text-rose-500'
                                : ''
                            }`}
                          />
                          <span className="relative z-10">{item.label}</span>
                          {showLiveDot && (
                            <span className="relative z-10 h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {game.state !== 'pre' && tab === 'boxscore' && !isSpoilerLocked && (
                  <div className="hidden shrink-0 rounded-xl bg-zinc-100 p-0.5 md:inline-flex dark:bg-zinc-800">
                    {(['away', 'home'] as const).map((side) => {
                      const t = side === 'away' ? game.away : game.home;
                      const active = teamSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setTeamSide(side)}
                          className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12.5px] font-bold whitespace-nowrap transition-colors ${
                            active
                              ? 'text-zinc-900 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {active && (
                            <motion.div
                              layoutId="detail-team-tab-desktop"
                              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                            />
                          )}
                          <img
                            src={t.logo}
                            alt={t.nameCn}
                            className="relative z-10 h-4 w-4 shrink-0 object-contain"
                          />
                          <span className="relative z-10">{t.nameCn}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-3 md:px-5 md:py-3.5">
              {loading && !detail ? (
                <div className="space-y-3 py-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-12 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70"
                    />
                  ))}
                </div>
              ) : error && !detail ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : detail ? (
                game.state === 'pre' || tab === 'preview' ? (
                  <NbaPregamePreview
                    game={game}
                    preview={detail.preview}
                    focusSection={game.state === 'pre' ? preSection : 'all'}
                    maskCurrentGameScore={isSpoilerLocked}
                    onInspectPlayer={onInspectPlayer}
                  />
                ) : tab === 'live' ? (
                  <NbaPlayByPlayView
                    plays={detail.plays ?? []}
                    game={game}
                    shots={detail.shots}
                    leadFlow={detail.leadFlow}
                    flowSummary={detail.flowSummary}
                    awayPlayers={detail.boxscore.away.players}
                    homePlayers={detail.boxscore.home.players}
                    initialReplayIndex={replaySnap?.replayIndex ?? null}
                    autoStartReplay={(autoStartReplay || isSpoilerLocked) && game.state === 'post'}
                    spoilerLocked={isSpoilerLocked}
                    onUnlockSpoiler={() => setSpoilerRevealed(true)}
                    onReplayComplete={() => setSpoilerRevealed(true)}
                    onReplaySnapshotChange={setReplaySnap}
                    onInspectPlayer={onInspectPlayer}
                  />
                ) : tab === 'shots' ? (
                  <div className="space-y-3">
                    {(isSpoilerLocked || replaySnap !== null) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/[0.06] px-3.5 py-2 text-xs dark:border-amber-400/25 dark:bg-amber-400/[0.08]">
                        <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-200">
                          <Radio className="h-3.5 w-3.5 animate-pulse text-amber-500" />
                          <span>
                            {isSpoilerLocked || syncChartsWithReplay
                              ? `已同步过滤至回放节点：${
                                  replaySnap
                                    ? `${
                                        replaySnap.period <= 4
                                          ? `Q${replaySnap.period}`
                                          : `OT${replaySnap.period - 4}`
                                      } ${replaySnap.clock}（比分 ${replaySnap.awayScore}-${replaySnap.homeScore}）`
                                    : 'Q1 12:00 开球起点'
                                }`
                              : '当前显示全场终场全部投篮落点'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setTab('live')}
                            className="rounded-full bg-zinc-900 px-3 py-1 font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                          >
                            返回实况回放
                          </button>
                          {!isSpoilerLocked && replaySnap !== null && (
                            <button
                              type="button"
                              onClick={() => setSyncChartsWithReplay((v) => !v)}
                              className="rounded-full border border-zinc-300/80 bg-white px-3 py-1 font-semibold text-zinc-700 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                            >
                              {syncChartsWithReplay ? '看终场全场' : '恢复游标同步'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    <NbaShotChart
                      shots={detail.shots}
                      away={game.away}
                      home={game.home}
                      awayPlayers={detail.boxscore.away.players}
                      homePlayers={detail.boxscore.home.players}
                      replayCursorSec={
                        isSpoilerLocked
                          ? replaySnap?.sec ?? 0
                          : syncChartsWithReplay && replaySnap
                          ? replaySnap.sec
                          : null
                      }
                    />
                  </div>
                ) : tab === 'team' ? (
                  <div className="space-y-5">
                    {(isSpoilerLocked || replaySnap !== null) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/[0.06] px-3.5 py-2 text-xs dark:border-amber-400/25 dark:bg-amber-400/[0.08]">
                        <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-200">
                          <Radio className="h-3.5 w-3.5 animate-pulse text-amber-500" />
                          <span>
                            {isSpoilerLocked
                              ? '防剧透演进模式：仅展示截至当前回放节点的分差与胜率曲线'
                              : syncChartsWithReplay
                              ? `分差与胜率游标已同步至 ${
                                  replaySnap && replaySnap.period <= 4
                                    ? `Q${replaySnap.period}`
                                    : `OT${(replaySnap?.period ?? 5) - 4}`
                                } ${replaySnap?.clock ?? ''}`
                              : '当前显示全场终场走势'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setTab('live')}
                            className="rounded-full bg-zinc-900 px-3 py-1 font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                          >
                            返回实况回放
                          </button>
                          {!isSpoilerLocked && replaySnap !== null && (
                            <button
                              type="button"
                              onClick={() => setSyncChartsWithReplay((v) => !v)}
                              className="rounded-full border border-zinc-300/80 bg-white px-3 py-1 font-semibold text-zinc-700 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                            >
                              {syncChartsWithReplay ? '看终场全场' : '恢复游标同步'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Flow Switcher: Lead Flow vs Win Probability */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-end">
                        <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                          {[
                            { id: 'lead' as const, label: '分差流向 & 攻击波' },
                            { id: 'winprob' as const, label: '实时胜率曲线' },
                          ].map((m) => {
                            const active = flowMode === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setFlowMode(m.id)}
                                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                  active
                                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                                }`}
                              >
                                {m.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {flowMode === 'lead' ? (
                        <NbaLeadFlowChart
                          points={detail.leadFlow}
                          summary={detail.flowSummary}
                          away={game.away}
                          home={game.home}
                          replayCursorSec={
                            isSpoilerLocked
                              ? replaySnap?.sec ?? 0
                              : syncChartsWithReplay && replaySnap
                              ? replaySnap.sec
                              : null
                          }
                          maskFuture={isSpoilerLocked}
                        />
                      ) : (
                        <WinProbChart
                          points={detail.winProbSeries}
                          awayName={game.away.nameCn}
                          homeName={game.home.nameCn}
                          awayColor={game.away.color}
                          homeColor={game.home.color}
                          replayRatio={
                            isSpoilerLocked
                              ? Math.min(1, (replaySnap?.sec ?? 0) / 2880)
                              : syncChartsWithReplay && replaySnap
                              ? Math.min(1, replaySnap.sec / Math.max(2880, replaySnap.sec))
                              : null
                          }
                          maskFuture={isSpoilerLocked}
                        />
                      )}
                    </div>

                    {/* Hide full-game unit/team totals when spoilerLocked so final score never leaks */}
                    {!isSpoilerLocked &&
                      unitBreakdown &&
                      unitBreakdown.away.starterPts + unitBreakdown.home.starterPts > 0 && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {(
                            [
                              {
                                team: game.away,
                                split: unitBreakdown.away,
                              },
                              {
                                team: game.home,
                                split: unitBreakdown.home,
                              },
                            ] as const
                          ).map(({ team, split }) => {
                            const total = Math.max(1, split.starterPts + split.benchPts);
                            const stPct = Math.round((split.starterPts / total) * 100);
                            return (
                              <div
                                key={team.id}
                                className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                              >
                                <div className="flex items-center justify-between text-[13px] font-bold">
                                  <div className="flex items-center gap-2">
                                    <img
                                      src={team.logo}
                                      alt={team.nameCn}
                                      className="h-5 w-5 object-contain"
                                    />
                                    <span className="text-zinc-900 dark:text-zinc-100">
                                      {team.nameCn} 火力构成
                                    </span>
                                  </div>
                                  <span className="text-xs font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
                                    首发占比 {stPct}%
                                  </span>
                                </div>
                                <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                  <div
                                    style={{
                                      width: `${stPct}%`,
                                      backgroundColor: team.color,
                                    }}
                                    className="h-full opacity-90"
                                  />
                                  <div
                                    style={{ width: `${100 - stPct}%` }}
                                    className="h-full bg-amber-400/85"
                                  />
                                </div>
                                <div className="mt-2.5 flex justify-between text-xs font-semibold tabular-nums text-zinc-600 dark:text-zinc-300">
                                  <span>首发 {split.starterPts} 分</span>
                                  <span>替补 {split.benchPts} 分</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                    {!isSpoilerLocked && (
                      <div className="space-y-3.5 rounded-2xl border border-zinc-200/80 bg-white p-4.5 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5 text-xs font-extrabold text-zinc-700 sm:text-[13px] dark:border-zinc-800 dark:text-zinc-200">
                          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                            <img
                              src={game.away.logo}
                              alt={game.away.nameCn}
                              className="h-5 w-5 shrink-0 object-contain"
                            />
                            <span className="truncate sm:hidden">{game.away.nameCn}</span>
                            <span className="hidden truncate sm:inline">{game.away.fullNameCn}</span>
                          </div>
                          <span className="shrink-0 text-xs font-bold whitespace-nowrap text-zinc-400">
                            单项数据对比
                          </span>
                          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                            <span className="truncate sm:hidden">{game.home.nameCn}</span>
                            <span className="hidden truncate sm:inline">{game.home.fullNameCn}</span>
                            <img
                              src={game.home.logo}
                              alt={game.home.nameCn}
                              className="h-5 w-5 shrink-0 object-contain"
                            />
                          </div>
                        </div>

                        {detail.teamStats.map((st) => {
                          const sum = st.awayValue + st.homeValue || 1;
                          const awayRatio = Math.round((st.awayValue / sum) * 100);
                          const homeRatio = 100 - awayRatio;
                          const lowerBetter =
                            st.lowerBetter ?? st.key === 'totalTurnovers';
                          const awayBetter = lowerBetter
                            ? st.awayValue < st.homeValue
                            : st.awayValue > st.homeValue;
                          const homeBetter = lowerBetter
                            ? st.homeValue < st.awayValue
                            : st.homeValue > st.awayValue;

                          const [cAway, cHome] = resolveDistinctColors(
                            game.away.color,
                            game.home.color
                          );

                          return (
                            <div key={st.key} className="space-y-1.5">
                              <div className="flex items-center justify-between text-[13px] tabular-nums sm:text-sm">
                                <span
                                  className={
                                    awayBetter
                                      ? 'font-extrabold text-zinc-950 dark:text-white'
                                      : 'font-medium text-zinc-500 dark:text-zinc-400'
                                  }
                                >
                                  {st.awayDisplay}
                                </span>
                                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                                  {st.labelCn}
                                </span>
                                <span
                                  className={
                                    homeBetter
                                      ? 'font-extrabold text-zinc-950 dark:text-white'
                                      : 'font-medium text-zinc-500 dark:text-zinc-400'
                                  }
                                >
                                  {st.homeDisplay}
                                </span>
                              </div>
                              <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                <motion.div
                                  initial={{ width: '50%' }}
                                  animate={{ width: `${awayRatio}%` }}
                                  transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                                  style={{ backgroundColor: cAway }}
                                  className={`h-full rounded-l-full ${
                                    awayBetter ? 'opacity-90' : 'opacity-35'
                                  }`}
                                />
                                <motion.div
                                  initial={{ width: '50%' }}
                                  animate={{ width: `${homeRatio}%` }}
                                  transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                                  style={{ backgroundColor: cHome }}
                                  className={`h-full rounded-r-full ${
                                    homeBetter ? 'opacity-90' : 'opacity-35'
                                  }`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : isSpoilerLocked ? (
                  <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-violet-300/60 bg-violet-500/[0.04] px-6 py-16 text-center dark:border-violet-500/30 dark:bg-violet-500/[0.06]">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/12 text-violet-600 dark:bg-violet-400/18 dark:text-violet-300">
                      <EyeOff className="h-6 w-6" />
                    </div>
                    <h3 className="mt-3.5 text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                      防剧透模式正在保护本场终场数据
                    </h3>
                    <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      球员统计与球星雷达包含全场最终数据。你现在可直接切到「投篮图」或「走势 & 团队」查看随回放同步演进的无剧透图表，或立即手动揭晓。
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setTab('live')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4.5 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                      >
                        <PlayCircle className="h-4 w-4" />
                        <span>返回实况回放</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpoilerRevealed(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4.5 py-2 text-xs font-bold text-zinc-700 transition hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        <Eye className="h-4 w-4" />
                        <span>解除本场防剧透</span>
                      </button>
                    </div>
                  </div>
                ) : tab === 'boxscore' ? (
                  <div className="space-y-3.5">
                    {/* Mobile Away/Home Team Roster Switcher (saves a permanent row in Hero header) */}
                    <div className="grid grid-cols-2 rounded-2xl bg-zinc-100 p-1 md:hidden dark:bg-zinc-800">
                      {(['away', 'home'] as const).map((side) => {
                        const t = side === 'away' ? game.away : game.home;
                        const active = teamSide === side;
                        return (
                          <button
                            key={side}
                            type="button"
                            onClick={() => setTeamSide(side)}
                            className={`relative flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                              active
                                ? 'text-zinc-900 dark:text-white'
                                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            {active && (
                              <motion.div
                                layoutId="detail-team-tab-mobile"
                                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                                className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                              />
                            )}
                            <img
                              src={t.logo}
                              alt={t.nameCn}
                              className="relative z-10 h-4 w-4 shrink-0 object-contain"
                            />
                            <span className="relative z-10">{t.nameCn}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Quarter & Clutch Time Boxscore Filter Pills */}
                    {detail.periodSplits && Object.keys(detail.periodSplits).length > 0 && (
                      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {(
                          [
                            { id: 'all' as const, label: '全场总计' },
                            { id: 'q1' as const, label: 'Q1 首节' },
                            { id: 'q2' as const, label: 'Q2 次节' },
                            { id: 'q3' as const, label: 'Q3 第三节' },
                            { id: 'q4' as const, label: 'Q4 末节' },
                            ...(detail.periodSplits.ot
                              ? [{ id: 'ot' as const, label: 'OT 加时' }]
                              : []),
                            ...(detail.periodSplits.clutch
                              ? [{ id: 'clutch' as const, label: '关键时刻 Clutch', isClutch: true }]
                              : []),
                          ] as { id: BoxscorePeriodKey; label: string; isClutch?: boolean }[]
                        )
                          .filter((p) => p.id === 'all' || Boolean(detail.periodSplits?.[p.id]))
                          .map((p) => {
                            const active = boxPeriod === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setBoxPeriod(p.id)}
                                title={
                                  p.isClutch
                                    ? '官方关键时刻定义：第4节或加时最后5分钟、分差5分以内回合'
                                    : undefined
                                }
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap transition ${
                                  active
                                    ? p.isClutch
                                      ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-2xs'
                                      : 'bg-zinc-900 text-white shadow-2xs dark:bg-zinc-100 dark:text-zinc-950'
                                    : p.isClutch
                                    ? 'bg-amber-500/12 text-amber-700 ring-1 ring-amber-500/30 hover:bg-amber-500/20 dark:text-amber-300'
                                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white'
                                }`}
                              >
                                {p.isClutch && <Flame className="h-3 w-3 shrink-0" />}
                                <span>{p.label}</span>
                              </button>
                            );
                          })}
                      </div>
                    )}

                    <PlayerTable
                      players={
                        boxPeriod === 'all'
                          ? teamSide === 'away'
                            ? detail.boxscore.away.players
                            : detail.boxscore.home.players
                          : teamSide === 'away'
                          ? detail.periodSplits?.[boxPeriod]?.away.players ?? []
                          : detail.periodSplits?.[boxPeriod]?.home.players ?? []
                      }
                      totals={
                        boxPeriod === 'all'
                          ? teamSide === 'away'
                            ? detail.boxscore.away.totals
                            : detail.boxscore.home.totals
                          : teamSide === 'away'
                          ? detail.periodSplits?.[boxPeriod]?.away.totals ?? {}
                          : detail.periodSplits?.[boxPeriod]?.home.totals ?? {}
                      }
                      team={teamSide === 'away' ? game.away : game.home}
                      side={teamSide}
                      onInspectPlayer={onInspectPlayer}
                      onComparePlayer={
                        boxPeriod === 'all'
                          ? (id, s) => {
                              setRadarFocus({ id, side: s });
                              setTab('radar');
                            }
                          : undefined
                      }
                    />
                  </div>
                ) : (
                  <NbaPlayerRadar
                    away={game.away}
                    home={game.home}
                    awayPlayers={detail.boxscore.away.players}
                    homePlayers={detail.boxscore.home.players}
                    focusPlayer={radarFocus}
                    onInspectPlayer={onInspectPlayer}
                  />
                )
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
