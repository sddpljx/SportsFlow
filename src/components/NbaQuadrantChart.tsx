import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Star } from 'lucide-react';
import type { StandingEntry } from '../types/nba';
import type { FavoriteTeam } from '../types/user';

interface NbaQuadrantChartProps {
  east: StandingEntry[];
  west: StandingEntry[];
  scope: 'all' | 'west' | 'east';
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
}

interface PlottedTeam {
  entry: StandingEntry;
  confLabel: '西部' | '东部';
  offRank: number;
  defRank: number;
  rawX: number;
  rawY: number;
  x: number;
  y: number;
  isFav: boolean;
}

export function NbaQuadrantChart({
  east,
  west,
  scope,
  isFavoriteTeam,
  onToggleFavorite,
}: NbaQuadrantChartProps) {
  const [selectedAbbr, setSelectedAbbr] = useState<string | null>(null);

  const width = 680;
  const height = 430;
  const padLeft = 52;
  const padRight = 26;
  const padTop = 28;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { plotted, avgPpg, avgOppPpg, cx, cy, minX, maxX, minOpp, maxOpp } =
    useMemo(() => {
      const allTagged = [
        ...west.map((e) => ({ entry: e, confLabel: '西部' as const })),
        ...east.map((e) => ({ entry: e, confLabel: '东部' as const })),
      ].filter((item) => item.entry.ppgNum > 0 && item.entry.oppPpgNum > 0);

      if (allTagged.length === 0) {
        return {
          plotted: [] as PlottedTeam[],
          avgPpg: 114,
          avgOppPpg: 114,
          cx: padLeft + plotW / 2,
          cy: padTop + plotH / 2,
          minX: 105,
          maxX: 123,
          minOpp: 105,
          maxOpp: 123,
        };
      }

      // Compute league-wide offense & defense ranks across all 30 teams
      const byOff = [...allTagged].sort((a, b) => b.entry.ppgNum - a.entry.ppgNum);
      const byDef = [...allTagged].sort(
        (a, b) => a.entry.oppPpgNum - b.entry.oppPpgNum
      );
      const offRankMap = new Map<string, number>();
      const defRankMap = new Map<string, number>();
      byOff.forEach((t, i) => offRankMap.set(t.entry.team.abbr, i + 1));
      byDef.forEach((t, i) => defRankMap.set(t.entry.team.abbr, i + 1));

      const meanPpg =
        allTagged.reduce((s, t) => s + t.entry.ppgNum, 0) / allTagged.length;
      const meanOpp =
        allTagged.reduce((s, t) => s + t.entry.oppPpgNum, 0) / allTagged.length;

      const pMin = Math.min(...allTagged.map((t) => t.entry.ppgNum)) - 1.3;
      const pMax = Math.max(...allTagged.map((t) => t.entry.ppgNum)) + 1.3;
      const oMin = Math.min(...allTagged.map((t) => t.entry.oppPpgNum)) - 1.3;
      const oMax = Math.max(...allTagged.map((t) => t.entry.oppPpgNum)) + 1.3;

      const toX = (ppg: number) =>
        padLeft + ((ppg - pMin) / Math.max(1, pMax - pMin)) * plotW;
      // Lower oppPpg = stronger defense -> higher up (smaller Y)
      const toY = (opp: number) =>
        padTop + ((opp - oMin) / Math.max(1, oMax - oMin)) * plotH;

      const filtered = allTagged.filter((t) =>
        scope === 'all'
          ? true
          : scope === 'west'
          ? t.confLabel === '西部'
          : t.confLabel === '东部'
      );

      const nodes: PlottedTeam[] = filtered.map((t) => {
        const rx = toX(t.entry.ppgNum);
        const ry = toY(t.entry.oppPpgNum);
        return {
          entry: t.entry,
          confLabel: t.confLabel,
          offRank: offRankMap.get(t.entry.team.abbr) ?? 15,
          defRank: defRankMap.get(t.entry.team.abbr) ?? 15,
          rawX: rx,
          rawY: ry,
          x: rx,
          y: ry,
          isFav: Boolean(isFavoriteTeam?.(t.entry.team.abbr)),
        };
      });

      // Deterministic micro-relaxation so nearly identical teams don't completely eclipse each other
      const minDist = 20;
      for (let iter = 0; iter < 8; iter++) {
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const dx = nodes[j].x - nodes[i].x;
            const dy = nodes[j].y - nodes[i].y;
            const dist = Math.hypot(dx, dy);
            if (dist < minDist) {
              const push = (minDist - dist) * 0.35;
              const angle =
                dist > 0.01 ? Math.atan2(dy, dx) : ((i * 7 + j) % 6) * 1.04;
              const ox = Math.cos(angle) * push;
              const oy = Math.sin(angle) * push;
              nodes[i].x -= ox;
              nodes[i].y -= oy;
              nodes[j].x += ox;
              nodes[j].y += oy;
            }
          }
        }
        for (const n of nodes) {
          // Keep tethered within 11px of true coordinate and inside plot frame
          n.x = Math.max(
            padLeft + 14,
            Math.min(padLeft + plotW - 14, Math.max(n.rawX - 11, Math.min(n.rawX + 11, n.x)))
          );
          n.y = Math.max(
            padTop + 14,
            Math.min(padTop + plotH - 14, Math.max(n.rawY - 11, Math.min(n.rawY + 11, n.y)))
          );
        }
      }

      return {
        plotted: nodes,
        avgPpg: Math.round(meanPpg * 10) / 10,
        avgOppPpg: Math.round(meanOpp * 10) / 10,
        cx: toX(meanPpg),
        cy: toY(meanOpp),
        minX: pMin,
        maxX: pMax,
        minOpp: oMin,
        maxOpp: oMax,
      };
    }, [east, west, scope, isFavoriteTeam, plotW, plotH]);

  const activeTeam = useMemo(() => {
    if (plotted.length === 0) return null;
    if (selectedAbbr) {
      const hit = plotted.find((p) => p.entry.team.abbr === selectedAbbr);
      if (hit) return hit;
    }
    const favHit = plotted.find((p) => p.isFav);
    if (favHit) return favHit;
    // Default to #1 net-differential team in view
    return [...plotted].sort((a, b) => b.entry.diffNum - a.entry.diffNum)[0];
  }, [plotted, selectedAbbr]);

  if (plotted.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-10 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900">
        暂无球队场均得失分统计数据
      </div>
    );
  }

  // Sort render order so favorites and active selected team paint on top
  const orderedNodes = [...plotted].sort((a, b) => {
    const aSel = a.entry.team.abbr === activeTeam?.entry.team.abbr ? 2 : a.isFav ? 1 : 0;
    const bSel = b.entry.team.abbr === activeTeam?.entry.team.abbr ? 2 : b.isFav ? 1 : 0;
    return aSel - bSel;
  });

  const xTicks = [
    Math.ceil(minX + 1),
    avgPpg,
    Math.floor(maxX - 1),
  ];
  const yTicks = [
    Math.ceil(minOpp + 1),
    avgOppPpg,
    Math.floor(maxOpp - 1),
  ];

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white p-4 shadow-2xs sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5 text-[13px] sm:gap-2">
          <div>
            <span className="font-extrabold text-zinc-900 dark:text-white">
              球队场均攻防象限图
            </span>
            <span className="mt-0.5 block text-xs font-medium text-zinc-500 sm:mt-0 sm:ml-2 sm:inline dark:text-zinc-400">
              越靠右进攻越猛 · 越靠上失分越少（防守越强）
            </span>
          </div>
          <span className="text-xs font-semibold whitespace-nowrap tabular-nums text-zinc-500 dark:text-zinc-400">
            联盟基准：{avgPpg.toFixed(1)} 得 / {avgOppPpg.toFixed(1)} 失
          </span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full select-none overflow-visible"
        >
          {/* Quadrant Ambient Tints */}
          {/* Top-Right: Elite Contenders */}
          <rect
            x={cx}
            y={padTop}
            width={Math.max(0, padLeft + plotW - cx)}
            height={Math.max(0, cy - padTop)}
            rx={6}
            className="fill-emerald-500/[0.055] dark:fill-emerald-400/[0.07]"
          />
          {/* Top-Left: Grit Defense */}
          <rect
            x={padLeft}
            y={padTop}
            width={Math.max(0, cx - padLeft)}
            height={Math.max(0, cy - padTop)}
            rx={6}
            className="fill-sky-500/[0.04] dark:fill-sky-400/[0.05]"
          />
          {/* Bottom-Right: All Offense */}
          <rect
            x={cx}
            y={cy}
            width={Math.max(0, padLeft + plotW - cx)}
            height={Math.max(0, padTop + plotH - cy)}
            rx={6}
            className="fill-amber-500/[0.045] dark:fill-amber-400/[0.055]"
          />
          {/* Bottom-Left: Rebuild */}
          <rect
            x={padLeft}
            y={cy}
            width={Math.max(0, cx - padLeft)}
            height={Math.max(0, padTop + plotH - cy)}
            rx={6}
            className="fill-rose-500/[0.04] dark:fill-rose-400/[0.05]"
          />

          {/* Plot Border */}
          <rect
            x={padLeft}
            y={padTop}
            width={plotW}
            height={plotH}
            rx={10}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.2}
            className="text-zinc-200 dark:text-zinc-800"
          />

          {/* Quadrant Watermark Labels */}
          <text
            x={padLeft + plotW - 12}
            y={padTop + 20}
            textAnchor="end"
            className="fill-emerald-600/75 text-[11px] font-bold dark:fill-emerald-400/75"
          >
            攻守兼备 · 争冠梯队
          </text>
          <text
            x={padLeft + 12}
            y={padTop + 20}
            textAnchor="start"
            className="fill-sky-600/70 text-[11px] font-bold dark:fill-sky-400/70"
          >
            守强攻弱 · 铁血防守
          </text>
          <text
            x={padLeft + plotW - 12}
            y={padTop + plotH - 10}
            textAnchor="end"
            className="fill-amber-600/75 text-[11px] font-bold dark:fill-amber-400/75"
          >
            攻强守弱 · 华丽对攻
          </text>
          <text
            x={padLeft + 12}
            y={padTop + plotH - 10}
            textAnchor="start"
            className="fill-rose-500/65 text-[11px] font-bold dark:fill-rose-400/65"
          >
            攻防受阻 · 重建乐透
          </text>

          {/* League Average Crosshair */}
          <line
            x1={cx}
            y1={padTop}
            x2={cx}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeWidth={1.4}
            strokeDasharray="5 4"
            className="text-zinc-300 dark:text-zinc-700"
          />
          <line
            x1={padLeft}
            y1={cy}
            x2={padLeft + plotW}
            y2={cy}
            stroke="currentColor"
            strokeWidth={1.4}
            strokeDasharray="5 4"
            className="text-zinc-300 dark:text-zinc-700"
          />

          {/* X-Axis Ticks (PPG) */}
          {xTicks.map((val, i) => {
            const tx =
              padLeft + ((val - minX) / Math.max(1, maxX - minX)) * plotW;
            return (
              <text
                key={`xt-${i}`}
                x={tx}
                y={padTop + plotH + 17}
                textAnchor="middle"
                className="fill-zinc-400 text-[11px] font-semibold tabular-nums dark:fill-zinc-500"
              >
                {val.toFixed(1)}
              </text>
            );
          })}
          <text
            x={padLeft + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-zinc-500 text-xs font-bold dark:fill-zinc-400"
          >
            场均得分 PPG（进攻火力 →）
          </text>

          {/* Y-Axis Ticks (Opp PPG, inverted) */}
          {yTicks.map((val, i) => {
            const ty =
              padTop + ((val - minOpp) / Math.max(1, maxOpp - minOpp)) * plotH;
            return (
              <text
                key={`yt-${i}`}
                x={padLeft - 8}
                y={ty + 3.5}
                textAnchor="end"
                className="fill-zinc-400 text-[11px] font-semibold tabular-nums dark:fill-zinc-500"
              >
                {val.toFixed(1)}
              </text>
            );
          })}
          <text
            x={14}
            y={padTop + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${padTop + plotH / 2})`}
            className="fill-zinc-500 text-xs font-bold dark:fill-zinc-400"
          >
            场均失分 OppPPG（↑ 防守压制）
          </text>

          {/* Team Logo Nodes */}
          {orderedNodes.map((node) => {
            const isSelected =
              activeTeam?.entry.team.abbr === node.entry.team.abbr;
            const r = isSelected ? 17 : 13.5;

            return (
              <g
                key={node.entry.team.abbr}
                className="cursor-pointer"
                onMouseEnter={() => setSelectedAbbr(node.entry.team.abbr)}
                onClick={() => setSelectedAbbr(node.entry.team.abbr)}
              >
                {/* Favorite or Selected Halo */}
                {(node.isFav || isSelected) && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={r + 3.5}
                    fill="none"
                    stroke={node.isFav ? '#f59e0b' : node.entry.team.color}
                    strokeWidth={isSelected ? 2.4 : 1.8}
                    strokeOpacity={0.85}
                  />
                )}

                <circle
                  cx={node.x}
                  cy={node.y}
                  r={r}
                  className="fill-white stroke-zinc-200 stroke-[1.2] shadow-xs dark:fill-zinc-900 dark:stroke-zinc-700"
                />

                <image
                  href={node.entry.team.logo}
                  x={node.x - r * 0.78}
                  y={node.y - r * 0.78}
                  width={r * 1.56}
                  height={r * 1.56}
                  preserveAspectRatio="xMidYMid meet"
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Team Spotlight Bar */}
      {activeTeam && (
        <motion.div
          key={activeTeam.entry.team.abbr}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-200/85 bg-white p-4.5 shadow-2xs sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center gap-3.5">
            <img
              src={activeTeam.entry.team.logo}
              alt={activeTeam.entry.team.nameCn}
              className="h-12 w-12 shrink-0 object-contain"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-zinc-900 dark:text-white">
                  {activeTeam.entry.team.fullNameCn}
                </span>
                <span className="rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-bold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {activeTeam.confLabel} #{activeTeam.entry.seed}
                </span>
                {onToggleFavorite && (
                  <button
                    type="button"
                    onClick={() =>
                      onToggleFavorite({
                        sport: 'nba',
                        teamKey: activeTeam.entry.team.abbr,
                        teamName: activeTeam.entry.team.nameCn,
                        teamLogo: activeTeam.entry.team.logo,
                      })
                    }
                    className={`rounded-full p-0.5 transition active:scale-90 ${
                      activeTeam.isFav
                        ? 'text-amber-400'
                        : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600'
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${activeTeam.isFav ? 'fill-amber-400' : ''}`}
                    />
                  </button>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium tabular-nums text-zinc-500 sm:text-[13px] dark:text-zinc-400">
                <span className="whitespace-nowrap">
                  战绩 {activeTeam.entry.wins}胜 {activeTeam.entry.losses}负 (
                  {activeTeam.entry.winPct})
                </span>
                <span>·</span>
                <span className="whitespace-nowrap">近10场 {activeTeam.entry.last10}</span>
                {activeTeam.entry.streak && (
                  <>
                    <span>·</span>
                    <span className="whitespace-nowrap">{activeTeam.entry.streak}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-3 gap-2 border-t border-zinc-100 pt-3 text-center tabular-nums sm:w-auto sm:gap-5 sm:border-t-0 sm:pt-0 sm:text-right dark:border-zinc-800">
            <div>
              <div className="text-[11px] font-medium whitespace-nowrap text-zinc-400 sm:text-xs">
                场均得分 (#{activeTeam.offRank})
              </div>
              <div className="score-display mt-0.5 text-base font-black text-zinc-900 sm:text-lg dark:text-white">
                {activeTeam.entry.ppg}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium whitespace-nowrap text-zinc-400 sm:text-xs">
                场均失分 (#{activeTeam.defRank})
              </div>
              <div className="score-display mt-0.5 text-base font-black text-zinc-900 sm:text-lg dark:text-white">
                {activeTeam.entry.oppPpg}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium whitespace-nowrap text-zinc-400 sm:text-xs">
                场均净胜分
              </div>
              <div
                className={`score-display mt-0.5 text-base font-black sm:text-lg ${
                  activeTeam.entry.diffNum > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : activeTeam.entry.diffNum < 0
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-zinc-500'
                }`}
              >
                {activeTeam.entry.diff}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
