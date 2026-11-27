import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TrendingUp, X } from 'lucide-react';
import type { PlayerCardSeed, PlayerGameLogItem } from '../types/nba';
import { usePlayerGameLog } from '../hooks/useNbaData';
import { JerseyBadge, NbaPositionBadge } from './PositionBadge';

interface PlayerTrendSheetProps {
  seed: PlayerCardSeed | null;
  onClose: () => void;
}

type TrendMetric = 'pts' | 'reb' | 'ast' | 'fg3Made';

const METRIC_META: Record<
  TrendMetric,
  { label: string; unit: string }
> = {
  pts: { label: '得分', unit: '分' },
  reb: { label: '篮板', unit: '板' },
  ast: { label: '助攻', unit: '助' },
  fg3Made: { label: '三分', unit: '记' },
};

function RadialGauge({
  label,
  pct,
  sub,
  color,
}: {
  label: string;
  pct: number;
  sub: string;
  color: string;
}) {
  const r = 25;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circ * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center rounded-2xl border border-zinc-200/80 bg-white p-2.5 sm:p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="relative flex h-14 w-14 items-center justify-center sm:h-16 sm:w-16">
        <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
          <circle
            cx={30}
            cy={30}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            className="text-zinc-100 dark:text-zinc-800"
          />
          <motion.circle
            cx={30}
            cy={30}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </svg>
        <span className="score-display absolute text-xs font-black tabular-nums text-zinc-900 sm:text-[13px] dark:text-white">
          {pct.toFixed(1)}%
        </span>
      </div>
      <span className="mt-1.5 text-[11px] font-bold whitespace-nowrap text-zinc-800 sm:text-xs dark:text-zinc-100">
        {label}
      </span>
      <span className="mt-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums text-zinc-500 sm:text-xs dark:text-zinc-400">
        {sub}
      </span>
    </div>
  );
}

export function PlayerTrendSheet({ seed, onClose }: PlayerTrendSheetProps) {
  const { data, loading, error } = usePlayerGameLog(seed?.id ?? null);
  const [metric, setMetric] = useState<TrendMetric>('pts');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    if (seed?.id) {
      setMetric('pts');
      setSelectedIdx(null);
    }
  }, [seed?.id]);

  // Capture Escape first so underlying GameDetailSheet stays open
  useEffect(() => {
    if (!seed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [seed, onClose]);

  const accentColor = data?.teamColor || seed?.teamColor || '#10b981';
  const nameCn = data?.nameCn || seed?.nameCn || '球员';
  const nameEn = data?.name || seed?.name || '';
  const headshot =
    data?.headshot ||
    seed?.headshot ||
    (seed?.id
      ? `https://a.espncdn.com/i/headshots/nba/players/full/${seed.id}.png`
      : undefined);
  const teamNameCn = data?.teamNameCn || seed?.teamNameCn || '';
  const position = data?.position || seed?.position || '';
  const jersey = data?.jersey || seed?.jersey || '';

  const recentSummary = useMemo(() => {
    const games = data?.games ?? [];
    if (games.length === 0) return null;
    let fgM = 0;
    let fgA = 0;
    let fg3M = 0;
    let fg3A = 0;
    let ftM = 0;
    let ftA = 0;
    let pts = 0;
    for (const g of games) {
      fgM += g.fgMade;
      fgA += g.fgAtt;
      fg3M += g.fg3Made;
      fg3A += g.fg3Att;
      ftM += g.ftMade;
      ftA += g.ftAtt;
      pts += g.pts;
    }
    const pts3 = fg3M * 3;
    const pts2 = Math.max(0, (fgM - fg3M) * 2);
    const pts1 = ftM;
    return {
      fgM,
      fgA,
      fgPct: fgA > 0 ? (fgM / fgA) * 100 : 0,
      fg3M,
      fg3A,
      fg3Pct: fg3A > 0 ? (fg3M / fg3A) * 100 : 0,
      ftM,
      ftA,
      ftPct: ftA > 0 ? (ftM / ftA) * 100 : 0,
      pts2,
      pts3,
      pts1,
      totalPts: Math.max(1, pts2 + pts3 + pts1 || pts),
    };
  }, [data]);

  const renderChart = (games: PlayerGameLogItem[]) => {
    if (games.length === 0) {
      return (
        <div className="py-10 text-center text-sm text-zinc-400">
          暂无本赛季逐场比赛记录
        </div>
      );
    }

    const values = games.map((g) => g[metric]);
    const seasonAvg =
      data?.averages[metric] ??
      values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
    const maxVal = Math.max(seasonAvg * 1.25, ...values, 6);

    const width = 520;
    const height = 178;
    const topPad = 24;
    const bottomPad = 38;
    const chartH = height - topPad - bottomPad;
    const avgY = topPad + chartH * (1 - Math.min(1, seasonAvg / maxVal));

    const slotW = width / games.length;
    const barW = Math.min(30, Math.max(17, slotW * 0.56));

    const activeIdx =
      selectedIdx !== null && games[selectedIdx] ? selectedIdx : games.length - 1;
    const activeGame = games[activeIdx];

    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/75 p-4 dark:border-zinc-800 dark:bg-zinc-900/65">
          <div className="mb-2.5 flex items-center justify-between text-[13px]">
            <span className="font-bold text-zinc-800 dark:text-zinc-100">
              近 {games.length} 场{METRIC_META[metric].label}走势
            </span>
            <span className="text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
              赛季场均基准：{seasonAvg.toFixed(1)} {METRIC_META[metric].unit}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full select-none overflow-visible"
          >
            {/* Baseline */}
            <line
              x1={0}
              y1={topPad + chartH}
              x2={width}
              y2={topPad + chartH}
              stroke="currentColor"
              strokeWidth={1}
              className="text-zinc-200 dark:text-zinc-800"
            />

            {/* Bars */}
            {games.map((g, idx) => {
              const val = g[metric];
              const h = Math.max(4, (val / maxVal) * chartH);
              const cx = slotW * idx + slotW / 2;
              const x = cx - barW / 2;
              const y = topPad + chartH - h;
              const aboveAvg = val >= seasonAvg;
              const isSelected = activeIdx === idx;

              return (
                <g
                  key={g.eventId}
                  className="cursor-pointer"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <rect
                    x={slotW * idx}
                    y={0}
                    width={slotW}
                    height={height}
                    fill="transparent"
                  />

                  <motion.rect
                    x={x}
                    width={barW}
                    rx={6}
                    initial={{ y: topPad + chartH, height: 0 }}
                    animate={{ y, height: h }}
                    transition={{
                      type: 'spring',
                      stiffness: 340,
                      damping: 28,
                      delay: idx * 0.025,
                    }}
                    fill={aboveAvg ? accentColor : 'currentColor'}
                    fillOpacity={aboveAvg ? (isSelected ? 0.96 : 0.82) : 1}
                    className={
                      aboveAvg
                        ? ''
                        : isSelected
                        ? 'text-zinc-400 dark:text-zinc-500'
                        : 'text-zinc-300/85 dark:text-zinc-700'
                    }
                  />

                  {/* Value above bar */}
                  <text
                    x={cx}
                    y={y - 6}
                    textAnchor="middle"
                    className={`text-xs font-extrabold tabular-nums ${
                      aboveAvg
                        ? 'fill-zinc-900 dark:fill-white'
                        : 'fill-zinc-500 dark:fill-zinc-400'
                    }`}
                  >
                    {val}
                  </text>

                  {/* Win/Loss micro-dot */}
                  {g.result && (
                    <circle
                      cx={cx}
                      cy={topPad + chartH + 11}
                      r={3}
                      className={
                        g.result === 'W' ? 'fill-emerald-500' : 'fill-rose-400'
                      }
                    />
                  )}

                  {/* Opponent label */}
                  <text
                    x={cx}
                    y={topPad + chartH + 27}
                    textAnchor="middle"
                    className={`text-[11px] tabular-nums ${
                      isSelected
                        ? 'fill-zinc-900 font-extrabold dark:fill-white'
                        : 'fill-zinc-500 font-medium dark:fill-zinc-400'
                    }`}
                  >
                    {g.isHome ? '' : '@'}
                    {g.opponentNameCn || g.opponentAbbr}
                  </text>
                </g>
              );
            })}

            {/* Season Average Dashed Benchmark Line */}
            <line
              x1={0}
              y1={avgY}
              x2={width}
              y2={avgY}
              stroke="currentColor"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              className="pointer-events-none text-amber-500/90 dark:text-amber-400/90"
            />
          </svg>

          {/* Selected Single-Game Strip */}
          {activeGame && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-[13px] shadow-2xs dark:bg-zinc-950/85">
              <div className="flex items-center gap-2 font-bold text-zinc-800 dark:text-zinc-200">
                <span className="text-xs font-medium tabular-nums text-zinc-400">
                  {activeGame.date}
                </span>
                <span>
                  {activeGame.isHome ? '主场 vs' : '客场 @'}{' '}
                  {activeGame.opponentNameCn || activeGame.opponentAbbr}
                </span>
                {activeGame.result && (
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${
                      activeGame.result === 'W'
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
                    }`}
                  >
                    {activeGame.result === 'W' ? '胜' : '负'} {activeGame.scoreText}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold tabular-nums text-zinc-700 dark:text-zinc-200">
                <span>{activeGame.pts}分</span>
                <span>{activeGame.reb}板</span>
                <span>{activeGame.ast}助</span>
                <span className="font-medium text-zinc-500 dark:text-zinc-400">
                  投篮 {activeGame.fgMade}/{activeGame.fgAtt}
                </span>
                <span className="font-medium text-zinc-500 dark:text-zinc-400">
                  三分 {activeGame.fg3Made}/{activeGame.fg3Att}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {seed && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-w-xl md:rounded-3xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Header Card */}
            <div className="relative shrink-0 overflow-x-clip border-b border-zinc-100 px-4 pt-3.5 pb-3.5 sm:px-5 sm:pt-4.5 sm:pb-4.5 dark:border-zinc-800">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-[0.1] dark:opacity-[0.17]"
                style={{
                  background: `radial-gradient(circle at 20% 0%, ${accentColor}, transparent 75%)`,
                }}
              />

              <button
                type="button"
                onClick={onClose}
                aria-label="关闭球员卡"
                className="absolute top-3 right-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 sm:top-4 sm:right-4 sm:h-9 sm:w-9 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative flex items-center gap-3 pr-8 sm:gap-4">
                <div
                  className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 bg-zinc-100 sm:h-16 sm:w-16 dark:bg-zinc-800"
                  style={{ borderColor: accentColor }}
                >
                  {headshot ? (
                    <img
                      src={headshot}
                      alt={nameCn}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-base font-extrabold text-zinc-400">
                      {nameCn.slice(0, 2)}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h3 className="truncate text-lg font-black tracking-tight text-zinc-900 sm:text-xl dark:text-white">
                      {nameCn}
                    </h3>
                    <JerseyBadge jersey={jersey} size="md" />
                    <NbaPositionBadge position={position} size="md" />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 sm:text-[13px] dark:text-zinc-400">
                    {teamNameCn && (
                      <span className="font-bold text-zinc-700 dark:text-zinc-200">
                        {teamNameCn}
                      </span>
                    )}
                    {nameEn && nameEn !== nameCn && (
                      <span className="truncate text-zinc-400">· {nameEn}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Season Averages 4-Cell Strip */}
              {data && (
                <div className="mt-3 grid grid-cols-4 gap-1.5 text-center tabular-nums sm:mt-4 sm:gap-2.5">
                  {[
                    { label: '场均得分', val: data.averages.pts.toFixed(1), accent: false },
                    { label: '场均篮板', val: data.averages.reb.toFixed(1), accent: false },
                    { label: '场均助攻', val: data.averages.ast.toFixed(1), accent: false },
                    {
                      label: '真实命中',
                      val: `${data.averages.tsPct.toFixed(1)}%`,
                      accent: true,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-zinc-200/70 bg-zinc-50/90 px-1.5 py-2 sm:px-2 sm:py-2.5 dark:border-zinc-800 dark:bg-zinc-800/65"
                    >
                      <div className="text-[11px] font-semibold whitespace-nowrap text-zinc-500 sm:text-xs dark:text-zinc-400">
                        {item.label}
                      </div>
                      <div
                        className={`score-display mt-0.5 text-base font-black sm:text-xl ${
                          item.accent
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-950 dark:text-white'
                        }`}
                      >
                        {item.val}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 md:p-5">
              {loading && !data ? (
                <div className="space-y-3 py-4">
                  <div className="h-44 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70" />
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="h-28 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70" />
                    <div className="h-28 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70" />
                    <div className="h-28 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70" />
                  </div>
                </div>
              ) : error && !data ? (
                <div className="rounded-2xl border border-rose-200/70 bg-rose-50/70 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                  {error}
                </div>
              ) : data ? (
                <>
                  {/* Metric Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold text-zinc-700 dark:text-zinc-200">
                      <TrendingUp className="h-4 w-4 text-emerald-500" />
                      <span>状态起伏 ({data.seasonLabel})</span>
                    </div>

                    <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                      {(['pts', 'reb', 'ast', 'fg3Made'] as const).map((k) => {
                        const active = metric === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setMetric(k)}
                            className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                              active
                                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            {METRIC_META[k].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {renderChart(data.games)}

                  {/* Recent 10-Game Shooting Rings + Scoring Breakdown */}
                  {recentSummary && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2.5">
                        <RadialGauge
                          label="投篮命中率"
                          pct={recentSummary.fgPct}
                          sub={`${recentSummary.fgM}/${recentSummary.fgA}`}
                          color={accentColor}
                        />
                        <RadialGauge
                          label="三分命中率"
                          pct={recentSummary.fg3Pct}
                          sub={`${recentSummary.fg3M}/${recentSummary.fg3A}`}
                          color="#f59e0b"
                        />
                        <RadialGauge
                          label="罚球命中率"
                          pct={recentSummary.ftPct}
                          sub={`${recentSummary.ftM}/${recentSummary.ftA}`}
                          color="#10b981"
                        />
                      </div>

                      <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between text-[13px] font-bold text-zinc-800 dark:text-zinc-100">
                          <span>近 {data.games.length} 场得分构成</span>
                          <span className="text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                            合计{' '}
                            {recentSummary.pts2 +
                              recentSummary.pts3 +
                              recentSummary.pts1}{' '}
                            分
                          </span>
                        </div>

                        <div className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            style={{
                              width: `${
                                (recentSummary.pts2 / recentSummary.totalPts) * 100
                              }%`,
                              backgroundColor: accentColor,
                            }}
                            className="h-full"
                          />
                          <div
                            style={{
                              width: `${
                                (recentSummary.pts3 / recentSummary.totalPts) * 100
                              }%`,
                            }}
                            className="h-full bg-amber-500"
                          />
                          <div
                            style={{
                              width: `${
                                (recentSummary.pts1 / recentSummary.totalPts) * 100
                              }%`,
                            }}
                            className="h-full bg-emerald-500"
                          />
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tabular-nums text-zinc-600 dark:text-zinc-300">
                          <span>
                            两分球{' '}
                            {Math.round(
                              (recentSummary.pts2 / recentSummary.totalPts) * 100
                            )}
                            % ({recentSummary.pts2}分)
                          </span>
                          <span className="text-amber-600 dark:text-amber-400">
                            三分球{' '}
                            {Math.round(
                              (recentSummary.pts3 / recentSummary.totalPts) * 100
                            )}
                            % ({recentSummary.pts3}分)
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400">
                            罚球{' '}
                            {Math.round(
                              (recentSummary.pts1 / recentSummary.totalPts) * 100
                            )}
                            % ({recentSummary.pts1}分)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
