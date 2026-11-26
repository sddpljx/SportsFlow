import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { Flame } from 'lucide-react';
import type { GameFlowSummary, LeadFlowPoint, TeamSide } from '../types/nba';
import { resolveDistinctColors } from './NbaPlayerRadar';

interface NbaLeadFlowChartProps {
  points: LeadFlowPoint[];
  summary: GameFlowSummary;
  away: TeamSide;
  home: TeamSide;
}

export function NbaLeadFlowChart({
  points,
  summary,
  away,
  home,
}: NbaLeadFlowChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const uid = useId().replace(/:/g, '');

  if (points.length < 2) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-6 text-center text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60">
        比赛开球后将实时绘制双方分差流向与高潮攻击波
      </div>
    );
  }

  const [awayColor, homeColor] = resolveDistinctColors(away.color, home.color);

  const width = 600;
  const height = 164;
  const midY = height / 2;
  const padY = 16;

  const maxSec = Math.max(2880, points[points.length - 1]?.sec || 2880);
  const maxAbsMargin = Math.max(
    10,
    summary.maxHomeLead,
    summary.maxAwayLead,
    ...points.map((p) => Math.abs(p.margin))
  );

  // Positive margin = Home lead (UP -> y < midY); Negative margin = Away lead (DOWN -> y > midY)
  const coords = points.map((pt) => {
    const x = Math.min(width, Math.max(0, (pt.sec / maxSec) * width));
    const y = midY - (pt.margin / maxAbsMargin) * (midY - padY);
    return { x, y, pt };
  });

  const lineD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const lastX = coords[coords.length - 1].x;
  const areaD = `${lineD} L ${lastX.toFixed(1)} ${midY} L ${coords[0].x.toFixed(1)} ${midY} Z`;

  const active =
    hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];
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
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="rounded-full border border-zinc-200/80 bg-white px-2.5 py-1 font-semibold tabular-nums text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          最大领先：{away.nameCn} +{summary.maxAwayLead} / {home.nameCn} +
          {summary.maxHomeLead}
        </span>
        <span className="rounded-full border border-zinc-200/80 bg-white px-2.5 py-1 font-medium tabular-nums text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          {summary.leadChanges} 次交替领先 · {summary.ties} 次平分
        </span>
        {summary.bestRun && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/10 px-2.5 py-1 font-semibold tabular-nums text-amber-700 dark:border-amber-400/35 dark:text-amber-300">
            <Flame className="h-3 w-3 text-amber-500" />
            <span>
              最强高潮：
              {summary.bestRun.side === 'home' ? home.nameCn : away.nameCn}{' '}
              {summary.bestRun.periodLabel} {summary.bestRun.ptsFor}-
              {summary.bestRun.ptsAgainst} 攻击波
            </span>
          </span>
        )}
      </div>

      {/* Dual-Area Lead Tracker Chart */}
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-zinc-700 dark:text-zinc-200">
            比分分差流向
          </span>
          <span className="font-bold tabular-nums text-zinc-700 dark:text-zinc-200">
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

        <div className="pointer-events-none flex justify-between text-[10px] font-semibold">
          <span style={{ color: homeColor }}>↑ 主队 {home.nameCn} 领先</span>
          <span className="tabular-nums text-zinc-400">+{maxAbsMargin}分</span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-36 w-full touch-none select-none overflow-visible"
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
        >
          <defs>
            <clipPath id={`clip-home-${uid}`}>
              <rect x={0} y={0} width={width} height={midY} />
            </clipPath>
            <clipPath id={`clip-away-${uid}`}>
              <rect x={0} y={midY} width={width} height={midY} />
            </clipPath>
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
            transition={{ duration: 0.55, ease: 'easeOut' }}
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
            transition={{ duration: 0.55, ease: 'easeOut' }}
          />

          {/* Scrubber Cursor */}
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
            r={4.5}
            fill={homeAhead ? homeColor : awayAhead ? awayColor : '#71717a'}
            className="stroke-white stroke-2 dark:stroke-zinc-900"
          />
        </svg>

        <div className="pointer-events-none flex justify-between text-[10px] font-semibold">
          <span style={{ color: awayColor }}>↓ 客队 {away.nameCn} 领先</span>
          <div className="flex items-center gap-3 font-medium text-zinc-400 tabular-nums">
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
