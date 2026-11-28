import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Crosshair, Radio } from 'lucide-react';
import type { NbaShotPoint, PlayerStatLine, ShotZone, TeamSide } from '../types/nba';
import { resolveDistinctColors } from './NbaPlayerRadar';

export function nbaClockToElapsedSec(period: number, clock: string): number {
  const clean = String(clock || '').trim();
  let rem = 0;
  if (clean.includes(':')) {
    const [mStr, sStr] = clean.split(':');
    rem = (Number(mStr) || 0) * 60 + (parseFloat(sStr || '0') || 0);
  } else {
    rem = parseFloat(clean) || 0;
  }
  const periodLen = period <= 4 ? 720 : 300;
  const prior =
    period <= 4 ? (Math.max(1, period) - 1) * 720 : 2880 + (period - 5) * 300;
  return prior + Math.max(0, periodLen - rem);
}

interface NbaShotChartProps {
  shots: NbaShotPoint[];
  away: TeamSide;
  home: TeamSide;
  awayPlayers: PlayerStatLine[];
  homePlayers: PlayerStatLine[];
  replayCursorSec?: number | null;
  compact?: boolean;
}

function zoneStats(list: NbaShotPoint[], zone: ShotZone) {
  const filtered = list.filter((s) => s.zone === zone);
  const att = filtered.length;
  const made = filtered.filter((s) => s.made).length;
  const pct = att > 0 ? Math.round((made / att) * 1000) / 10 : null;
  return { made, att, pct };
}

function getZoneHeatFill(pct: number | null, benchmark: number): string {
  if (pct === null) return 'transparent';
  const delta = pct - benchmark;
  if (delta >= 6) return 'rgba(16, 185, 129, 0.18)'; // Hot (Emerald)
  if (delta >= -3) return 'rgba(245, 158, 11, 0.13)'; // League avg (Amber)
  return 'rgba(244, 63, 94, 0.14)'; // Cold (Rose)
}

export function NbaShotChart({
  shots,
  away,
  home,
  awayPlayers,
  homePlayers,
  replayCursorSec = null,
  compact = false,
}: NbaShotChartProps) {
  const [side, setSide] = useState<'away' | 'home' | 'both'>(() =>
    compact ? 'both' : 'away'
  );
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('all');
  const [onlyClutch, setOnlyClutch] = useState<boolean>(false);
  const [showHeatZones, setShowHeatZones] = useState<boolean>(() => !compact);
  const [activeShotId, setActiveShotId] = useState<string | null>(null);

  const [distinctAwayColor, distinctHomeColor] = resolveDistinctColors(
    away.color,
    home.color
  );

  const timeFilteredShots = useMemo(() => {
    if (replayCursorSec === null || replayCursorSec === undefined) return shots;
    return shots.filter(
      (s) => nbaClockToElapsedSec(s.period, s.clock) <= replayCursorSec + 0.75
    );
  }, [shots, replayCursorSec]);

  const activeTeam = side === 'home' ? home : away;
  const roster =
    side === 'both'
      ? [...awayPlayers, ...homePlayers]
      : side === 'away'
      ? awayPlayers
      : homePlayers;

  const sideShots = useMemo(
    () =>
      side === 'both'
        ? timeFilteredShots
        : timeFilteredShots.filter((s) => s.side === side),
    [timeFilteredShots, side]
  );

  // Build quick-filter pills for top shooters on this team
  const shooterPills = useMemo(() => {
    const counts = new Map<string, { id: string; nameCn: string; att: number; made: number }>();
    for (const s of sideShots) {
      if (!s.playerId) continue;
      const cur = counts.get(s.playerId) || {
        id: s.playerId,
        nameCn:
          s.playerNameCn ||
          roster.find((p) => p.id === s.playerId)?.nameCn ||
          '球员',
        att: 0,
        made: 0,
      };
      cur.att += 1;
      if (s.made) cur.made += 1;
      counts.set(s.playerId, cur);
    }
    return Array.from(counts.values())
      .sort((a, b) => b.att - a.att)
      .slice(0, 7);
  }, [sideShots, roster]);

  const visibleShots = useMemo(() => {
    return sideShots.filter((s) => {
      if (selectedPlayerId !== 'all' && s.playerId !== selectedPlayerId) return false;
      if (onlyClutch && !s.isClutch) return false;
      return true;
    });
  }, [sideShots, selectedPlayerId, onlyClutch]);

  const paintStat = useMemo(() => zoneStats(visibleShots, 'paint'), [visibleShots]);
  const midStat = useMemo(() => zoneStats(visibleShots, 'midrange'), [visibleShots]);
  const threeStat = useMemo(() => zoneStats(visibleShots, 'three'), [visibleShots]);

  const totalMade = visibleShots.filter((s) => s.made).length;
  const totalAtt = visibleShots.length;
  const totalPct = totalAtt > 0 ? ((totalMade / totalAtt) * 100).toFixed(1) : '0.0';

  const latestSyncedShot = useMemo(() => {
    if (replayCursorSec === null || visibleShots.length === 0) return null;
    return visibleShots[visibleShots.length - 1];
  }, [replayCursorSec, visibleShots]);

  const activeShot = useMemo(
    () =>
      visibleShots.find((s) => s.id === activeShotId) ?? latestSyncedShot ?? null,
    [visibleShots, activeShotId, latestSyncedShot]
  );

  if (shots.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/50 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
        <Crosshair className="mb-2 h-6 w-6 text-zinc-400" />
        <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
          暂无本场投篮坐标数据
        </p>
        <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
          比赛开球后将自动记录每次运动战出手的真实落点
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Top Controls: Team Toggle + Clutch + Heat Overlay */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {(
            [
              { id: 'away' as const, label: away.nameCn, logo: away.logo },
              { id: 'home' as const, label: home.nameCn, logo: home.logo },
              { id: 'both' as const, label: '双队同屏', logo: '' },
            ] as const
          ).map((tItem) => {
            const active = side === tItem.id;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => {
                  setSide(tItem.id);
                  setSelectedPlayerId('all');
                  setActiveShotId(null);
                }}
                className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 sm:py-1.5 ${
                  active
                    ? 'text-zinc-900 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId={compact ? 'shot-team-pill-compact' : 'shot-team-pill'}
                    transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                  />
                )}
                {tItem.logo && (
                  <img
                    src={tItem.logo}
                    alt={tItem.label}
                    className="relative z-10 h-4 w-4 shrink-0 object-contain"
                  />
                )}
                <span className="relative z-10">{tItem.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {replayCursorSec !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/14 px-2.5 py-1 text-[11px] font-extrabold text-amber-700 tabular-nums dark:text-amber-300">
              <Radio className="h-3 w-3 animate-pulse text-amber-500" />
              <span>已出 {visibleShots.length} 球</span>
            </span>
          )}
          {!compact && (
            <>
              <button
                type="button"
                onClick={() => setOnlyClutch((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:py-1.5 ${
                  onlyClutch
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-700 dark:border-amber-400/40 dark:text-amber-300'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800/90 dark:text-zinc-300'
                }`}
              >
                <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>末节关键时刻</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHeatZones((v) => !v)}
                className={`rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap transition sm:px-3 sm:py-1.5 ${
                  showHeatZones && side !== 'both'
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/40 dark:text-emerald-300'
                    : 'border-zinc-200 bg-white text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/90 dark:text-zinc-400'
                }`}
              >
                热区底色
              </button>
            </>
          )}
        </div>
      </div>

      {/* Player Filter Strip */}
      {!compact && side !== 'both' && shooterPills.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => {
              setSelectedPlayerId('all');
              setActiveShotId(null);
            }}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
              selectedPlayerId === 'all'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            全队 ({sideShots.length})
          </button>
          {shooterPills.map((sp) => {
            const active = selectedPlayerId === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  setSelectedPlayerId(sp.id);
                  setActiveShotId(null);
                }}
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums transition ${
                  active
                    ? 'bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {sp.nameCn} {sp.made}/{sp.att}
              </button>
            );
          })}
        </div>
      )}

      {/* Half-Court SVG Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/75">
        {/* Legend + Summary Header */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[13px]">
          <div className="flex items-center gap-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {side === 'both' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: distinctAwayColor }}
                  />
                  {away.nameCn}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: distinctHomeColor }}
                  />
                  {home.nameCn}
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: activeTeam.color }}
                />
                命中 ({totalMade})
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="font-bold leading-none text-zinc-400">×</span>
              不中 ({totalAtt - totalMade})
            </span>
          </div>

          <span className="font-extrabold tabular-nums text-zinc-800 dark:text-zinc-100">
            运动战 {totalMade}/{totalAtt} ({totalPct}%)
          </span>
        </div>

        <div className={compact ? 'mx-auto max-w-[340px]' : 'mx-auto max-w-[460px]'}>
          <svg
            viewBox="0 0 500 470"
            className="w-full select-none overflow-visible rounded-xl bg-white shadow-2xs dark:bg-zinc-950/90"
          >
            {/* Optional Zone Heat Tint */}
            {showHeatZones && side !== 'both' && (
              <g>
                {/* Beyond 3pt arc */}
                <path
                  d="M 0 0 L 30 0 L 30 142 A 237.5 237.5 0 0 0 470 142 L 470 0 L 500 0 L 500 470 L 0 470 Z"
                  fill={getZoneHeatFill(threeStat.pct, 36)}
                />
                {/* Midrange (inside 3pt arc, outside paint) */}
                <path
                  fillRule="evenodd"
                  d="M 30 0 L 30 142 A 237.5 237.5 0 0 0 470 142 L 470 0 Z M 170 0 L 330 0 L 330 190 L 170 190 Z"
                  fill={getZoneHeatFill(midStat.pct, 42)}
                />
                {/* Paint / Key */}
                <rect
                  x={170}
                  y={0}
                  width={160}
                  height={190}
                  fill={getZoneHeatFill(paintStat.pct, 56)}
                />
              </g>
            )}

            {/* NBA Half-Court Lines (1ft = 10px, rim center = 250, 52.5) */}
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="text-zinc-200 dark:text-zinc-800"
            >
              {/* Outer boundary */}
              <rect x={1} y={1} width={498} height={468} rx={8} />

              {/* Paint / Key (16ft x 19ft) */}
              <rect x={170} y={0} width={160} height={190} />

              {/* Free-throw circle: solid bottom half + dashed top half */}
              <path d="M 190 190 A 60 60 0 0 0 310 190" />
              <path
                d="M 190 190 A 60 60 0 0 1 310 190"
                strokeDasharray="6 6"
              />

              {/* Restricted Area (4ft radius around rim) */}
              <path d="M 210 40 L 210 52.5 A 40 40 0 0 0 290 52.5 L 290 40" />

              {/* 3-Point Line (22ft corners + 23.75ft arc) */}
              <path d="M 30 0 L 30 142 A 237.5 237.5 0 0 0 470 142 L 470 0" />

              {/* Center Court Circles */}
              <path d="M 190 470 A 60 60 0 0 1 310 470" />
              <path d="M 230 470 A 20 20 0 0 1 270 470" />

              {/* Backboard & Rim */}
              <line
                x1={220}
                y1={40}
                x2={280}
                y2={40}
                strokeWidth={3}
                className="text-zinc-400 dark:text-zinc-600"
              />
              <circle
                cx={250}
                cy={52.5}
                r={7.5}
                strokeWidth={2.5}
                className="text-amber-500"
              />
            </g>

            {/* Missed Shots First (so Made Shots sit crisply on top) */}
            <g>
              {visibleShots
                .filter((s) => !s.made)
                .map((s) => {
                  const sx = Math.max(12, Math.min(488, s.x * 10));
                  const sy = Math.max(14, Math.min(458, 52.5 + s.y * 10));
                  const isHovered = activeShotId === s.id;
                  const r = isHovered ? 6.5 : 4.5;
                  return (
                    <g
                      key={s.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveShotId(s.id)}
                      onMouseLeave={() => setActiveShotId(null)}
                      onClick={() =>
                        setActiveShotId((prev) => (prev === s.id ? null : s.id))
                      }
                    >
                      <circle cx={sx} cy={sy} r={10} fill="transparent" />
                      <line
                        x1={sx - r}
                        y1={sy - r}
                        x2={sx + r}
                        y2={sy + r}
                        strokeWidth={isHovered ? 2.4 : 1.8}
                        strokeLinecap="round"
                        className="stroke-zinc-400/80 dark:stroke-zinc-500/85"
                      />
                      <line
                        x1={sx + r}
                        y1={sy - r}
                        x2={sx - r}
                        y2={sy + r}
                        strokeWidth={isHovered ? 2.4 : 1.8}
                        strokeLinecap="round"
                        className="stroke-zinc-400/80 dark:stroke-zinc-500/85"
                      />
                    </g>
                  );
                })}
            </g>

            {/* Made Shots */}
            <g>
              {visibleShots
                .filter((s) => s.made)
                .map((s) => {
                  const sx = Math.max(12, Math.min(488, s.x * 10));
                  const sy = Math.max(14, Math.min(458, 52.5 + s.y * 10));
                  const isHovered = activeShotId === s.id;
                  const isLatest = latestSyncedShot?.id === s.id;
                  const dotFill =
                    side === 'both'
                      ? s.side === 'away'
                        ? distinctAwayColor
                        : distinctHomeColor
                      : activeTeam.color;
                  return (
                    <motion.circle
                      key={s.id}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{
                        scale: isHovered || isLatest ? 1.38 : 1,
                        opacity: 0.94,
                      }}
                      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                      cx={sx}
                      cy={sy}
                      r={s.pts === 3 ? 6 : 5.2}
                      fill={dotFill}
                      className="cursor-pointer stroke-white stroke-[1.5] dark:stroke-zinc-950"
                      onMouseEnter={() => setActiveShotId(s.id)}
                      onMouseLeave={() => setActiveShotId(null)}
                      onClick={() =>
                        setActiveShotId((prev) => (prev === s.id ? null : s.id))
                      }
                    />
                  );
                })}
            </g>

            {/* Pulsing Halo on Most Recent Replay Shot */}
            {latestSyncedShot && (
              <g className="pointer-events-none">
                {(() => {
                  const lx = Math.max(12, Math.min(488, latestSyncedShot.x * 10));
                  const ly = Math.max(14, Math.min(458, 52.5 + latestSyncedShot.y * 10));
                  const ringColor = latestSyncedShot.made ? '#f59e0b' : '#a1a1aa';
                  return (
                    <>
                      <motion.circle
                        key={`pulse-${latestSyncedShot.id}`}
                        cx={lx}
                        cy={ly}
                        r={8}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth={2.5}
                        initial={{ scale: 0.8, opacity: 0.95 }}
                        animate={{ scale: 2.3, opacity: 0 }}
                        transition={{ duration: 1.15, repeat: Infinity, ease: 'easeOut' }}
                      />
                      <circle
                        cx={lx}
                        cy={ly}
                        r={9.5}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth={2}
                      />
                    </>
                  );
                })()}
              </g>
            )}
          </svg>
        </div>

        {/* Interactive Play Tooltip Bar */}
        <div className="mt-3 flex min-h-8 items-center justify-center rounded-xl bg-white/90 px-3.5 py-2 text-center text-[13px] shadow-2xs dark:bg-zinc-950/75">
          {activeShot ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-bold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {activeShot.period <= 4
                  ? `Q${activeShot.period}`
                  : `OT${activeShot.period - 4}`}{' '}
                {activeShot.clock}
              </span>
              <span
                className={`font-bold ${
                  activeShot.made
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {activeShot.text}
              </span>
            </div>
          ) : (
            <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
              悬停或轻触球场落点查看回合明细
            </span>
          )}
        </div>
      </div>

      {/* 3-Zone Shooting Breakdown Cards */}
      {!compact && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { label: '内线 / 篮下', stat: paintStat, avgLabel: '均值 ~56%' },
            { label: '中距离跳投', stat: midStat, avgLabel: '均值 ~42%' },
            { label: '三分线外', stat: threeStat, avgLabel: '均值 ~36%' },
          ].map((z) => (
            <div
              key={z.label}
              className="rounded-2xl border border-zinc-200/80 bg-white p-2.5 text-center sm:p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="text-[11px] font-bold whitespace-nowrap text-zinc-600 sm:text-xs dark:text-zinc-300">
                {z.label}
              </div>
              <div className="score-display mt-1 text-lg font-black tabular-nums text-zinc-950 sm:text-xl dark:text-white">
                {z.stat.pct !== null ? `${z.stat.pct.toFixed(1)}%` : '—'}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums text-zinc-600 sm:text-xs dark:text-zinc-300">
                {z.stat.made}/{z.stat.att} 命中
              </div>
              <div className="mt-0.5 text-[11px] whitespace-nowrap text-zinc-400 sm:mt-1 sm:text-xs dark:text-zinc-500">
                {z.avgLabel}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
