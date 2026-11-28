import { useId, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Radio } from 'lucide-react';
import type { GameFlowSummary, LeadFlowPoint, TeamSide } from '../types/nba';
import { resolveDistinctColors } from './NbaPlayerRadar';

interface NbaLeadFlowChartProps {
  points: LeadFlowPoint[];
  summary: GameFlowSummary;
  away: TeamSide;
  home: TeamSide;
  replayCursorSec?: number | null;
  maskFuture?: boolean;
  compact?: boolean;
  onSeekSec?: (sec: number) => void;
}

export function NbaLeadFlowChart({
  points,
  summary,
  away,
  home,
  replayCursorSec = null,
  maskFuture = false,
  compact = false,
  onSeekSec,
}: NbaLeadFlowChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const uid = useId().replace(/:/g, '');

  const visiblePoints = useMemo(() => {
    if (!maskFuture || replayCursorSec === null || replayCursorSec === undefined) {
      return points;
    }
    const sliced = points.filter((p) => p.sec <= replayCursorSec + 0.75);
    if (sliced.length >= 2) return sliced;
    if (sliced.length === 1) {
      return [
        sliced[0],
        {
          ...sliced[0],
          sec: Math.max(sliced[0].sec + 1, replayCursorSec),
        },
      ];
    }
    return [
      { sec: 0, period: 1, clock: '12:00', awayScore: 0, homeScore: 0, margin: 0 },
      {
        sec: Math.max(1, replayCursorSec),
        period: 1,
        clock: '12:00',
        awayScore: 0,
        homeScore: 0,
        margin: 0,
      },
    ];
  }, [points, maskFuture, replayCursorSec]);

  const effectiveSummary = useMemo(() => {
    if (!maskFuture || replayCursorSec === null) return summary;
    let maxAwayLead = 0;
    let maxHomeLead = 0;
    let leadChanges = 0;
    let ties = 0;
    let lastSign = 0;
    for (let i = 1; i < visiblePoints.length; i++) {
      const pt = visiblePoints[i];
      const prev = visiblePoints[i - 1];
      if (pt.margin > maxHomeLead) maxHomeLead = pt.margin;
      if (-pt.margin > maxAwayLead) maxAwayLead = -pt.margin;
      if (pt.margin === 0 && prev.margin !== 0) ties += 1;
      const s = Math.sign(pt.margin);
      if (s !== 0) {
        if (lastSign !== 0 && s !== lastSign) leadChanges += 1;
        lastSign = s;
      }
    }
    return {
      maxAwayLead,
      maxHomeLead,
      leadChanges,
      ties,
      bestRun: null,
    };
  }, [maskFuture, replayCursorSec, summary, visiblePoints]);

  if (points.length < 2) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-6 text-center text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60">
        比赛开球后将实时绘制双方分差流向与高潮攻击波
      </div>
    );
  }

  const [awayColor, homeColor] = resolveDistinctColors(away.color, home.color);

  const width = 600;
  const height = compact ? 142 : 164;
  const midY = height / 2;
  const padY = 16;

  const maxSec = maskFuture
    ? 2880
    : Math.max(2880, points[points.length - 1]?.sec || 2880);
  const maxAbsMargin = Math.max(
    10,
    effectiveSummary.maxHomeLead,
    effectiveSummary.maxAwayLead,
    ...visiblePoints.map((p) => Math.abs(p.margin))
  );

  const coords = visiblePoints.map((pt) => {
    const x = Math.min(width, Math.max(0, (pt.sec / maxSec) * width));
    const y = midY - (pt.margin / maxAbsMargin) * (midY - padY);
    return { x, y, pt };
  });

  const lineD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const lastX = coords[coords.length - 1].x;
  const areaD = `${lineD} L ${lastX.toFixed(1)} ${midY} L ${coords[0].x.toFixed(1)} ${midY} Z`;

  // Resolve nearest point to replayCursorSec when synced
  let replayCoordIdx: number | null = null;
  if (replayCursorSec !== null && replayCursorSec !== undefined) {
    let best = 0;
    let bestAhead = -Infinity;
    coords.forEach((c, idx) => {
      if (c.pt.sec <= replayCursorSec + 0.75 && c.pt.sec >= bestAhead) {
        bestAhead = c.pt.sec;
        best = idx;
      }
    });
    replayCoordIdx = best;
  }

  const cursorX =
    replayCursorSec !== null && replayCursorSec !== undefined
      ? Math.min(width, Math.max(0, (replayCursorSec / maxSec) * width))
      : null;

  const active =
    hoverIdx !== null && coords[hoverIdx]
      ? coords[hoverIdx]
      : replayCoordIdx !== null && coords[replayCoordIdx]
      ? coords[replayCoordIdx]
      : coords[coords.length - 1];

  const homeAhead = active.pt.margin > 0;
  const awayAhead = active.pt.margin < 0;

  const quarterMarkers = [
    { sec: 720, label: 'Q1' },
    { sec: 1440, label: '半场' },
    { sec: 2160, label: 'Q3' },
    { sec: 2880, label: 'Q4' },
  ];

  return (
    <div className="space-y-3">
      {/* Storyline Highlight Pills */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-zinc-200/80 bg-white px-3 py-1 font-bold tabular-nums text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            最大领先：{away.nameCn} +{effectiveSummary.maxAwayLead} / {home.nameCn} +
            {effectiveSummary.maxHomeLead}
          </span>
          <span className="rounded-full border border-zinc-200/80 bg-white px-3 py-1 font-semibold tabular-nums text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            {effectiveSummary.leadChanges} 次交替领先 · {effectiveSummary.ties} 次平分
          </span>
          {effectiveSummary.bestRun && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/10 px-3 py-1 font-bold tabular-nums text-amber-700 dark:border-amber-400/35 dark:text-amber-300">
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              <span>
                最强高潮：
                {effectiveSummary.bestRun.side === 'home' ? home.nameCn : away.nameCn}{' '}
                {effectiveSummary.bestRun.periodLabel} {effectiveSummary.bestRun.ptsFor}-
                {effectiveSummary.bestRun.ptsAgainst} 攻击波
              </span>
            </span>
          )}
        </div>
      )}

      {/* Dual-Area Lead Tracker Chart */}
      <div
        className={`rounded-2xl border border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60 ${
          compact ? 'p-3.5' : 'p-4.5'
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-800 dark:text-zinc-100">
              比分分差流向
            </span>
            {cursorX !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/14 px-2 py-0.5 text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                <Radio className="h-2.5 w-2.5 animate-pulse text-amber-500" />
                <span>游标同步</span>
              </span>
            )}
          </div>
          <span className="font-extrabold tabular-nums text-zinc-800 dark:text-zinc-100">
            {active.pt.period <= 4
              ? `Q${active.pt.period}`
              : `OT${active.pt.period - 4}`}{' '}
            {active.pt.clock} · {away.nameCn} {active.pt.awayScore}-
            {active.pt.homeScore} {home.nameCn}
            {homeAhead && (
              <span style={{ color: homeColor }} className="ml-1.5">
                ({home.nameCn} +{active.pt.margin})
              </span>
            )}
            {awayAhead && (
              <span style={{ color: awayColor }} className="ml-1.5">
                ({away.nameCn} +{Math.abs(active.pt.margin)})
              </span>
            )}
          </span>
        </div>

        <div className="pointer-events-none flex justify-between text-xs font-bold">
          <span style={{ color: homeColor }}>↑ 主队 {home.nameCn} 领先</span>
          <span className="tabular-nums text-zinc-400">+{maxAbsMargin}分</span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className={`${
            compact ? 'h-32' : 'h-36'
          } w-full touch-none select-none overflow-visible ${
            onSeekSec ? 'cursor-pointer' : ''
          }`}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const targetX =
              Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * width;
            let best = 0;
            let bestDist = Infinity;
            coords.forEach((c, idx) => {
              const d = Math.abs(c.x - targetX);
              if (d < bestDist) {
                bestDist = d;
                best = idx;
              }
            });
            setHoverIdx(best);
          }}
          onMouseLeave={() => setHoverIdx(null)}
          onClick={(e) => {
            if (!onSeekSec) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const targetSec = Math.round(ratio * maxSec);
            if (maskFuture && replayCursorSec !== null && targetSec > replayCursorSec) {
              return;
            }
            onSeekSec(targetSec);
          }}
        >
          <defs>
            <clipPath id={`clip-home-${uid}`}>
              <rect
                x={0}
                y={0}
                width={cursorX !== null && !maskFuture ? cursorX : width}
                height={midY}
              />
            </clipPath>
            <clipPath id={`clip-away-${uid}`}>
              <rect
                x={0}
                y={midY}
                width={cursorX !== null && !maskFuture ? cursorX : width}
                height={midY}
              />
            </clipPath>
            {cursorX !== null && !maskFuture && (
              <>
                <clipPath id={`clip-future-home-${uid}`}>
                  <rect x={cursorX} y={0} width={width - cursorX} height={midY} />
                </clipPath>
                <clipPath id={`clip-future-away-${uid}`}>
                  <rect x={cursorX} y={midY} width={width - cursorX} height={midY} />
                </clipPath>
              </>
            )}
            <linearGradient id={`grad-home-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={homeColor} stopOpacity={0.36} />
              <stop offset="100%" stopColor={homeColor} stopOpacity={0.03} />
            </linearGradient>
            <linearGradient id={`grad-away-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={awayColor} stopOpacity={0.03} />
              <stop offset="100%" stopColor={awayColor} stopOpacity={0.36} />
            </linearGradient>
          </defs>

          {/* Quarter Divider Lines */}
          {quarterMarkers.map((qm) => {
            if (qm.sec >= maxSec) return null;
            const qx = (qm.sec / maxSec) * width;
            return (
              <line
                key={qm.label}
                x1={qx}
                y1={8}
                x2={qx}
                y2={height - 8}
                stroke="currentColor"
                strokeDasharray="3 4"
                className="text-zinc-200/90 dark:text-zinc-800"
              />
            );
          })}

          {/* Zero Tie Baseline */}
          <line
            x1={0}
            y1={midY}
            x2={width}
            y2={midY}
            stroke="currentColor"
            strokeDasharray="4 4"
            className="text-zinc-300 dark:text-zinc-700"
          />

          {/* Muted Future Curve when unlocked replay cursor is active */}
          {cursorX !== null && !maskFuture && (
            <g opacity={0.22}>
              <path
                d={lineD}
                fill="none"
                stroke={homeColor}
                strokeWidth={2}
                strokeLinejoin="round"
                clipPath={`url(#clip-future-home-${uid})`}
              />
              <path
                d={lineD}
                fill="none"
                stroke={awayColor}
                strokeWidth={2}
                strokeLinejoin="round"
                clipPath={`url(#clip-future-away-${uid})`}
              />
            </g>
          )}

          {/* Clipped Area Fills */}
          <path
            d={areaD}
            fill={`url(#grad-home-${uid})`}
            clipPath={`url(#clip-home-${uid})`}
          />
          <path
            d={areaD}
            fill={`url(#grad-away-${uid})`}
            clipPath={`url(#clip-away-${uid})`}
          />

          {/* Clipped Stroke Lines */}
          <motion.path
            d={lineD}
            fill="none"
            stroke={homeColor}
            strokeWidth={2.4}
            strokeLinejoin="round"
            clipPath={`url(#clip-home-${uid})`}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          />
          <motion.path
            d={lineD}
            fill="none"
            stroke={awayColor}
            strokeWidth={2.4}
            strokeLinejoin="round"
            clipPath={`url(#clip-away-${uid})`}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          />

          {/* Replay Playhead Cursor */}
          {cursorX !== null && (
            <g>
              <line
                x1={cursorX}
                y1={4}
                x2={cursorX}
                y2={height - 4}
                stroke="#f59e0b"
                strokeWidth={1.8}
                strokeDasharray="3 2"
              />
            </g>
          )}

          {/* Hover Scrubber Cursor */}
          {hoverIdx !== null && (
            <line
              x1={active.x}
              y1={4}
              x2={active.x}
              y2={height - 4}
              stroke="currentColor"
              strokeWidth={1}
              className="text-zinc-400/70 dark:text-zinc-500/70"
            />
          )}

          <circle
            cx={active.x}
            cy={active.y}
            r={4.8}
            fill={homeAhead ? homeColor : awayAhead ? awayColor : '#71717a'}
            className="stroke-white stroke-2 dark:stroke-zinc-900"
          />
        </svg>

        <div className="pointer-events-none flex justify-between text-xs font-bold">
          <span style={{ color: awayColor }}>↓ 客队 {away.nameCn} 领先</span>
          <div className="flex items-center gap-3 font-semibold text-zinc-400 tabular-nums">
            <span>Q1</span>
            <span>Q2</span>
            <span>Q3</span>
            <span>Q4</span>
            {maxSec > 2880 && <span>OT</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
