import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { PlayerCardSeed, PlayerStatLine, TeamSide } from '../types/nba';
import { NbaPositionBadge } from './PositionBadge';

interface NbaPlayerRadarProps {
  away: TeamSide;
  home: TeamSide;
  awayPlayers: PlayerStatLine[];
  homePlayers: PlayerStatLine[];
  focusPlayer?: { id: string; side: 'away' | 'home' } | null;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}

interface ComputedMetrics {
  player: PlayerStatLine;
  side: 'away' | 'home';
  fgMade: number;
  fgAtt: number;
  fg3Made: number;
  fg3Att: number;
  ftMade: number;
  ftAtt: number;
  tsPct: number;
  gmSc: number;
  plusMinusNum: number;
  axes: [number, number, number, number, number, number];
}

function parseSplit(str: string): [number, number] {
  if (!str || !str.includes('-')) return [0, 0];
  const [m, a] = str.split('-').map((v) => Number(v) || 0);
  return [m, a];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [82, 82, 91];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function resolveDistinctColors(awayColor: string, homeColor: string): [string, string] {
  const [r1, g1, b1] = hexToRgb(awayColor);
  const [r2, g2, b2] = hexToRgb(homeColor);
  const dist = Math.hypot(r1 - r2, g1 - g2, b1 - b2);
  if (dist < 72) {
    return ['#0284c7', '#f59e0b'];
  }
  return [awayColor, homeColor];
}

function buildMetrics(p: PlayerStatLine, side: 'away' | 'home'): ComputedMetrics {
  const [fgMade, fgAtt] = parseSplit(p.fg);
  const [fg3Made, fg3Att] = parseSplit(p.fg3);
  const [ftMade, ftAtt] = parseSplit(p.ft);

  const tsDenom = 2 * (fgAtt + 0.44 * ftAtt);
  const tsPct = tsDenom > 0 ? Math.round((p.pts / tsDenom) * 1000) / 10 : 0;

  const gmScRaw =
    p.pts +
    0.4 * fgMade -
    0.7 * fgAtt -
    0.4 * (ftAtt - ftMade) +
    0.7 * p.oreb +
    0.3 * p.dreb +
    p.stl +
    0.7 * p.ast +
    0.7 * p.blk -
    0.4 * p.pf -
    p.to;
  const gmSc = Math.round(gmScRaw * 10) / 10;
  const plusMinusNum = Number(p.plusMinus) || 0;

  const sampleWeight = clamp((fgAtt + 0.44 * ftAtt) / 6, 0.25, 1);
  const blendedTs = tsPct * sampleWeight + 52 * (1 - sampleWeight);

  const sPts = clamp((p.pts / 38) * 100, 10, 100);
  const sAst = clamp((p.ast / 13) * 100, 10, 100);
  const sTs = clamp(((blendedTs - 34) / 42) * 100, 12, 100);
  const sImpact = clamp(((gmSc + plusMinusNum * 0.22 + 4) / 34) * 100, 12, 100);
  const sDef = clamp(((p.stl + p.blk) / 5.5) * 100, 10, 100);
  const sReb = clamp((p.reb / 15) * 100, 10, 100);

  return {
    player: p,
    side,
    fgMade,
    fgAtt,
    fg3Made,
    fg3Att,
    ftMade,
    ftAtt,
    tsPct,
    gmSc,
    plusMinusNum,
    axes: [sPts, sAst, sTs, sImpact, sDef, sReb],
  };
}

const AXIS_LABELS = [
  '得分火力',
  '组织串联',
  '真实命中',
  '比赛贡献',
  '防守威慑',
  '篮板保护',
] as const;

export function NbaPlayerRadar({
  away,
  home,
  awayPlayers,
  homePlayers,
  focusPlayer,
  onInspectPlayer,
}: NbaPlayerRadarProps) {
  const awayActive = useMemo(
    () =>
      awayPlayers
        .filter((p) => !p.didNotPlay)
        .map((p) => buildMetrics(p, 'away'))
        .sort((a, b) => b.gmSc - a.gmSc || b.player.pts - a.player.pts),
    [awayPlayers]
  );

  const homeActive = useMemo(
    () =>
      homePlayers
        .filter((p) => !p.didNotPlay)
        .map((p) => buildMetrics(p, 'home'))
        .sort((a, b) => b.gmSc - a.gmSc || b.player.pts - a.player.pts),
    [homePlayers]
  );

  const [awayPickId, setAwayPickId] = useState<string>('');
  const [homePickId, setHomePickId] = useState<string>('');

  useEffect(() => {
    if (awayActive.length > 0 && !awayActive.some((m) => m.player.id === awayPickId)) {
      setAwayPickId(awayActive[0].player.id);
    }
  }, [awayActive, awayPickId]);

  useEffect(() => {
    if (homeActive.length > 0 && !homeActive.some((m) => m.player.id === homePickId)) {
      setHomePickId(homeActive[0].player.id);
    }
  }, [homeActive, homePickId]);

  useEffect(() => {
    if (!focusPlayer) return;
    if (focusPlayer.side === 'away') setAwayPickId(focusPlayer.id);
    else setHomePickId(focusPlayer.id);
  }, [focusPlayer]);

  if (awayActive.length === 0 || homeActive.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-zinc-400">
        比赛尚未开打，暂无球星六维对位数据
      </div>
    );
  }

  const leftM = awayActive.find((m) => m.player.id === awayPickId) ?? awayActive[0];
  const rightM = homeActive.find((m) => m.player.id === homePickId) ?? homeActive[0];
  const [leftColor, rightColor] = resolveDistinctColors(away.color, home.color);

  const cx = 195;
  const cy = 156;
  const maxR = 104;

  const vertexAt = (idx: number, pct: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
    const r = (pct / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  const polygonPoints = (axes: number[]) =>
    axes
      .map((val, i) => {
        const [x, y] = vertexAt(i, val);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const rawStatPair = (idx: number): [string, string] => {
    switch (idx) {
      case 0:
        return [`${leftM.player.pts}`, `${rightM.player.pts}`];
      case 1:
        return [`${leftM.player.ast}`, `${rightM.player.ast}`];
      case 2:
        return [`${leftM.tsPct.toFixed(0)}%`, `${rightM.tsPct.toFixed(0)}%`];
      case 3:
        return [leftM.gmSc.toFixed(1), rightM.gmSc.toFixed(1)];
      case 4:
        return [
          `${leftM.player.stl + leftM.player.blk}`,
          `${rightM.player.stl + rightM.player.blk}`,
        ];
      default:
        return [`${leftM.player.reb}`, `${rightM.player.reb}`];
    }
  };

  const renderScoringBar = (m: ComputedMetrics, team: TeamSide, color: string) => {
    const pts3 = m.fg3Made * 3;
    const pts2 = Math.max(0, (m.fgMade - m.fg3Made) * 2);
    const pts1 = m.ftMade;
    const total = Math.max(1, pts3 + pts2 + pts1);

    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="max-w-[8rem] truncate text-sm font-extrabold text-zinc-900 sm:max-w-[12rem] dark:text-white">
              {m.player.nameCn}
            </span>
            <span className="shrink-0 text-xs text-zinc-400">{team.nameCn}</span>
          </div>
          <span className="score-display shrink-0 text-base font-black whitespace-nowrap tabular-nums text-zinc-900 dark:text-white">
            {m.player.pts} 分
          </span>
        </div>

        {/* Stacked Scoring Composition Bar */}
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          {pts2 > 0 && (
            <div
              style={{ width: `${(pts2 / total) * 100}%`, backgroundColor: color }}
              className="h-full opacity-90"
            />
          )}
          {pts3 > 0 && (
            <div
              style={{ width: `${(pts3 / total) * 100}%` }}
              className="h-full bg-amber-500"
            />
          )}
          {pts1 > 0 && (
            <div
              style={{ width: `${(pts1 / total) * 100}%` }}
              className="h-full bg-emerald-500"
            />
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-xs font-semibold tabular-nums text-zinc-600 dark:text-zinc-300">
          <span>两分 {pts2}分</span>
          <span className="text-amber-600 dark:text-amber-400">三分 {pts3}分</span>
          <span className="text-emerald-600 dark:text-emerald-400">罚球 {pts1}分</span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-2.5 text-center tabular-nums dark:border-zinc-800">
          <div>
            <div className="text-xs text-zinc-400">真实命中</div>
            <div className="mt-0.5 text-sm font-extrabold text-zinc-800 dark:text-zinc-100">
              {m.tsPct.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">GmSc贡献</div>
            <div className="mt-0.5 text-sm font-extrabold text-zinc-800 dark:text-zinc-100">
              {m.gmSc.toFixed(1)}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">在场 +/-</div>
            <div
              className={`mt-0.5 text-sm font-extrabold ${
                m.plusMinusNum > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : m.plusMinusNum < 0
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-zinc-500'
              }`}
            >
              {m.plusMinusNum > 0 && !String(m.player.plusMinus).startsWith('+')
                ? `+${m.plusMinusNum}`
                : m.player.plusMinus}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Head-to-Head Player Selector Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[
          {
            m: leftM,
            team: away,
            list: awayActive,
            selectedId: leftM.player.id,
            onSelect: setAwayPickId,
            color: leftColor,
          },
          {
            m: rightM,
            team: home,
            list: homeActive,
            selectedId: rightM.player.id,
            onSelect: setHomePickId,
            color: rightColor,
          },
        ].map(({ m, team, list, selectedId, onSelect, color }, sideIdx) => (
          <div
            key={sideIdx}
            className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <div className="flex items-center gap-3">
              <div
                className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 bg-white dark:bg-zinc-800"
                style={{ borderColor: color }}
              >
                {m.player.headshot ? (
                  <img
                    src={m.player.headshot}
                    alt={m.player.nameCn}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                    {m.player.nameCn.slice(0, 2)}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <select
                    value={selectedId}
                    onChange={(e) => onSelect(e.target.value)}
                    aria-label={`选择${team.nameCn}对比球员`}
                    className="w-full cursor-pointer truncate rounded-lg bg-transparent py-0.5 text-sm font-extrabold text-zinc-900 focus:outline-none dark:text-white"
                  >
                    {list.map((entry) => (
                      <option
                        key={entry.player.id}
                        value={entry.player.id}
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {entry.player.nameCn} ({entry.player.pts}分 {entry.player.reb}板{' '}
                        {entry.player.ast}助)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium">{team.nameCn}</span>
                    {m.player.position && (
                      <NbaPositionBadge position={m.player.position} size="xs" />
                    )}
                  </div>
                  {onInspectPlayer && /^\d+$/.test(m.player.id) && (
                    <button
                      type="button"
                      onClick={() =>
                        onInspectPlayer({
                          id: m.player.id,
                          name: m.player.name,
                          nameCn: m.player.nameCn,
                          headshot: m.player.headshot,
                          jersey: m.player.jersey,
                          position: m.player.position,
                          teamAbbr: team.abbr,
                          teamNameCn: team.nameCn,
                          teamColor: team.color,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-0.5 font-bold text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
                    >
                      <span>近10场</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Six-Axis Hexagon Radar Canvas */}
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/75 p-4.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="mx-auto max-w-[420px]">
          <svg viewBox="0 0 390 314" className="w-full select-none overflow-visible">
            {[25, 50, 75, 100].map((ring) => (
              <polygon
                key={ring}
                points={polygonPoints([ring, ring, ring, ring, ring, ring])}
                fill="none"
                stroke="currentColor"
                strokeWidth={ring === 100 ? 1.5 : 1}
                strokeDasharray={ring === 50 ? '3 3' : undefined}
                className="text-zinc-200 dark:text-zinc-800"
              />
            ))}

            {AXIS_LABELS.map((_, idx) => {
              const [vx, vy] = vertexAt(idx, 100);
              return (
                <line
                  key={idx}
                  x1={cx}
                  y1={cy}
                  x2={vx}
                  y2={vy}
                  stroke="currentColor"
                  strokeWidth={1}
                  className="text-zinc-200 dark:text-zinc-800"
                />
              );
            })}

            <motion.polygon
              initial={false}
              points={polygonPoints(leftM.axes)}
              animate={{ points: polygonPoints(leftM.axes) }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              fill={leftColor}
              fillOpacity={0.22}
              stroke={leftColor}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />

            <motion.polygon
              initial={false}
              points={polygonPoints(rightM.axes)}
              animate={{ points: polygonPoints(rightM.axes) }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              fill={rightColor}
              fillOpacity={0.22}
              stroke={rightColor}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />

            {leftM.axes.map((v, i) => {
              const [vx, vy] = vertexAt(i, v);
              return (
                <circle
                  key={`l-${i}`}
                  cx={vx}
                  cy={vy}
                  r={4}
                  fill={leftColor}
                  className="stroke-white stroke-[1.5] dark:stroke-zinc-900"
                />
              );
            })}
            {rightM.axes.map((v, i) => {
              const [vx, vy] = vertexAt(i, v);
              return (
                <circle
                  key={`r-${i}`}
                  cx={vx}
                  cy={vy}
                  r={4}
                  fill={rightColor}
                  className="stroke-white stroke-[1.5] dark:stroke-zinc-900"
                />
              );
            })}

            {AXIS_LABELS.map((label, i) => {
              const [lx, ly] = vertexAt(i, 128);
              const [vLeft, vRight] = rawStatPair(i);
              const anchor =
                i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end';
              return (
                <g key={label}>
                  <text
                    x={lx}
                    y={ly - 5}
                    textAnchor={anchor}
                    className="fill-zinc-700 text-xs font-bold dark:fill-zinc-200"
                  >
                    {label}
                  </text>
                  <text
                    x={lx}
                    y={ly + 11}
                    textAnchor={anchor}
                    className="text-[11.5px] font-extrabold tabular-nums"
                  >
                    <tspan fill={leftColor}>{vLeft}</tspan>
                    <tspan className="fill-zinc-400"> / </tspan>
                    <tspan fill={rightColor}>{vRight}</tspan>
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Scoring Structure & Efficiency Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {renderScoringBar(leftM, away, leftColor)}
        {renderScoringBar(rightM, home, rightColor)}
      </div>
    </div>
  );
}
