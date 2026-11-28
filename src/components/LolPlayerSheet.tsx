import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, ChevronRight, TrendingUp, X } from 'lucide-react';
import type { LolPlayerSeed, LolPlayerTrendGameItem } from '../types/lol';
import { useLolPlayerTrend } from '../hooks/useLolData';
import { LolRoleBadge, PlayerHeadshot } from './PositionBadge';
import { SinglePlayerHexagon } from './LolPlayerRadar';

interface LolPlayerSheetProps {
  seed: LolPlayerSeed | null;
  onSelectMatchGame?: (matchId: string, gameNum: number) => void;
  onClose: () => void;
}

type LolTrendMetric = 'rating' | 'kda' | 'damageShare' | 'gpm';

const METRIC_META: Record<
  LolTrendMetric,
  { label: string; unit: string; format: (v: number) => string }
> = {
  rating: { label: '单局评分', unit: '分', format: (v) => v.toFixed(1) },
  kda: { label: 'KDA指数', unit: '', format: (v) => v.toFixed(1) },
  damageShare: { label: '伤害占比', unit: '%', format: (v) => `${v.toFixed(0)}%` },
  gpm: { label: '分均经济', unit: '/m', format: (v) => `${Math.round(v)}` },
};

function formatSignedGold(val: number | null | undefined): string {
  if (typeof val !== 'number') return '—';
  if (Math.abs(val) < 50) return '均势';
  const sign = val > 0 ? '+' : '-';
  const abs = Math.abs(val);
  return abs >= 1000 ? `${sign}${(abs / 1000).toFixed(1)}k` : `${sign}${abs}G`;
}

export function LolPlayerSheet({
  seed,
  onSelectMatchGame,
  onClose,
}: LolPlayerSheetProps) {
  const { data, loading, error } = useLolPlayerTrend(seed);
  const [metric, setMetric] = useState<LolTrendMetric>('rating');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    if (seed) {
      setMetric('rating');
      setSelectedIdx(null);
    }
  }, [seed?.displayName, seed?.teamCode]);

  // Capture Escape first so underlying LolDetailSheet or LolTeamSheet stays open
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

  const accentColor = '#0ea5e9';
  const displayName = data?.player.displayName || seed?.displayName || '选手';
  const fullName = data?.player.fullName;
  const headshot = data?.player.headshot || seed?.headshot;
  const teamCode = data?.player.teamCode || seed?.teamCode || '';
  const teamLogo = data?.player.teamLogo || seed?.teamLogo || '';
  const role = data?.player.role || seed?.role || 'mid';
  const roleCn = data?.player.roleCn || seed?.roleCn || '选手';

  const renderTrendChart = (games: LolPlayerTrendGameItem[]) => {
    if (games.length === 0) {
      return (
        <div className="py-10 text-center text-sm text-zinc-400">
          近期暂无已完赛官方实时帧数据
        </div>
      );
    }

    const values = games.map((g) => g[metric]);
    const avgVal =
      values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
    const maxVal = Math.max(avgVal * 1.22, ...values, 5);

    const width = 520;
    const height = 182;
    const topPad = 24;
    const bottomPad = 42;
    const chartH = height - topPad - bottomPad;
    const avgY = topPad + chartH * (1 - Math.min(1, avgVal / maxVal));

    const slotW = width / games.length;
    const barW = Math.min(28, Math.max(16, slotW * 0.56));

    const activeIdx =
      selectedIdx !== null && games[selectedIdx] ? selectedIdx : games.length - 1;
    const activeGame = games[activeIdx];

    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/75 p-4 dark:border-zinc-800 dark:bg-zinc-900/65">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="font-bold text-zinc-800 dark:text-zinc-100">
              近 {games.length} 小局{METRIC_META[metric].label}走势
            </span>
            <span className="text-xs font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
              近期均值：{METRIC_META[metric].format(avgVal)}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full select-none overflow-visible"
          >
            <line
              x1={0}
              y1={topPad + chartH}
              x2={width}
              y2={topPad + chartH}
              stroke="currentColor"
              strokeWidth={1}
              className="text-zinc-200 dark:text-zinc-800"
            />

            {games.map((g, idx) => {
              const val = g[metric];
              const h = Math.max(6, (val / maxVal) * chartH);
              const cx = slotW * idx + slotW / 2;
              const x = cx - barW / 2;
              const y = topPad + chartH - h;
              const aboveAvg = val >= avgVal;
              const isSelected = activeIdx === idx;

              return (
                <g
                  key={`${g.gameId}-${idx}`}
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
                      delay: idx * 0.02,
                    }}
                    fill={aboveAvg ? accentColor : 'currentColor'}
                    fillOpacity={aboveAvg ? (isSelected ? 0.96 : 0.8) : 1}
                    className={
                      aboveAvg
                        ? ''
                        : isSelected
                        ? 'text-zinc-400 dark:text-zinc-500'
                        : 'text-zinc-300/85 dark:text-zinc-700'
                    }
                  />

                  <text
                    x={cx}
                    y={y - 6}
                    textAnchor="middle"
                    className={`text-[11px] font-extrabold tabular-nums ${
                      aboveAvg
                        ? 'fill-zinc-900 dark:fill-white'
                        : 'fill-zinc-500 dark:fill-zinc-400'
                    }`}
                  >
                    {METRIC_META[metric].format(val)}
                  </text>

                  <circle
                    cx={cx}
                    cy={topPad + chartH + 11}
                    r={3}
                    className={g.win ? 'fill-emerald-500' : 'fill-rose-400'}
                  />

                  <text
                    x={cx}
                    y={topPad + chartH + 28}
                    textAnchor="middle"
                    className={`text-[10.5px] tabular-nums ${
                      isSelected
                        ? 'fill-zinc-900 font-extrabold dark:fill-white'
                        : 'fill-zinc-500 font-medium dark:fill-zinc-400'
                    }`}
                  >
                    {g.opponentCode}
                  </text>
                </g>
              );
            })}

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

          {/* Active Game Detail Strip */}
          {activeGame && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-zinc-200/80 bg-white px-3 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={activeGame.championAvatar}
                  alt={activeGame.championNameCn}
                  className="h-9 w-9 shrink-0 rounded-xl bg-zinc-900 object-cover ring-1 ring-zinc-300/60 dark:ring-zinc-700"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold text-zinc-900 dark:text-white">
                      {activeGame.championNameCn}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                        activeGame.win
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      }`}
                    >
                      {activeGame.win ? '胜' : '负'}
                    </span>
                    <span className="text-zinc-500 tabular-nums dark:text-zinc-400">
                      vs {activeGame.opponentCode} · 第{activeGame.gameNumber}局
                    </span>
                    {activeGame.isMvp && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/18 px-1.5 py-0.5 text-[10px] font-black text-amber-700 dark:text-amber-300">
                        <Award className="h-2.5 w-2.5" />
                        MVP
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-zinc-600 tabular-nums dark:text-zinc-300">
                    <span>
                      {activeGame.kills}/{activeGame.deaths}/{activeGame.assists}
                    </span>
                    <span>伤害 {activeGame.damageShare.toFixed(0)}%</span>
                    <span>参团 {activeGame.killParticipation.toFixed(0)}%</span>
                    {typeof activeGame.goldDiffAt15 === 'number' && (
                      <span>15&apos; {formatSignedGold(activeGame.goldDiffAt15)}</span>
                    )}
                  </div>
                </div>
              </div>

              {onSelectMatchGame && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectMatchGame(activeGame.matchId, activeGame.gameNumber)
                  }
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-950"
                >
                  <span>复盘本局</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              )}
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
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-h-[88vh] md:max-w-2xl md:rounded-3xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3.5 sm:px-6 dark:border-zinc-800">
              <div className="flex min-w-0 items-center gap-3.5">
                <PlayerHeadshot
                  src={headshot}
                  nameCn={displayName}
                  teamColor={accentColor}
                  sizeClass="h-13 w-13"
                  roundedClass="rounded-2xl"
                />

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-extrabold text-zinc-900 dark:text-white">
                      {displayName}
                    </h2>
                    <LolRoleBadge role={role} roleCn={roleCn} />
                    {teamCode && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2 py-0.5 text-xs font-extrabold text-white dark:bg-zinc-800">
                        {teamLogo && (
                          <img
                            src={teamLogo}
                            alt={teamCode}
                            className="h-3.5 w-3.5 object-contain"
                          />
                        )}
                        <span>{teamCode}</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {fullName ? `${fullName} · ` : ''}职业赛场近期多局六维画像与英雄池档案
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="关闭选手档案"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
              {loading && !data ? (
                <div className="space-y-3 py-4">
                  <div className="h-24 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70" />
                  <div className="h-60 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70" />
                </div>
              ) : error && !data ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : !data ? null : (
                <>
                  {/* KPI Summary Grid */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-center tabular-nums dark:border-zinc-800 dark:bg-zinc-800/50">
                      <div className="text-[11px] font-semibold text-zinc-400">
                        近 {data.summary.gamesCount} 小局胜率
                      </div>
                      <div className="score-display mt-0.5 text-lg font-black text-zinc-900 dark:text-white">
                        {data.summary.winPct.toFixed(0)}%
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {data.summary.wins}胜 {data.summary.gamesCount - data.summary.wins}负
                      </div>
                    </div>

                    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-center tabular-nums dark:border-zinc-800 dark:bg-zinc-800/50">
                      <div className="text-[11px] font-semibold text-zinc-400">
                        综合 KDA
                      </div>
                      <div className="score-display mt-0.5 text-lg font-black text-sky-600 dark:text-sky-400">
                        {data.summary.avgKda.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {data.summary.avgKills}/{data.summary.avgDeaths}/
                        {data.summary.avgAssists}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-center tabular-nums dark:border-zinc-800 dark:bg-zinc-800/50">
                      <div className="text-[11px] font-semibold text-zinc-400">
                        伤害 / 参团率
                      </div>
                      <div className="score-display mt-0.5 text-lg font-black text-zinc-900 dark:text-white">
                        {data.summary.avgDamageShare.toFixed(0)}% /{' '}
                        {data.summary.avgKillParticipation.toFixed(0)}%
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        15&apos; {formatSignedGold(data.summary.avgGoldDiffAt15)}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-center tabular-nums dark:border-zinc-800 dark:bg-zinc-800/50">
                      <div className="text-[11px] font-semibold text-zinc-400">
                        场均评分 & 荣誉
                      </div>
                      <div className="score-display mt-0.5 text-lg font-black text-amber-600 dark:text-amber-400">
                        {data.summary.avgRating.toFixed(1)}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {data.summary.mvpCount} MVP · {data.summary.svpCount} SVP
                      </div>
                    </div>
                  </div>

                  {/* Personal Multi-Game Hexagon Radar + Signature Champion Pool */}
                  {data.summary.gamesCount > 0 && (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.15fr_1fr]">
                      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="mb-1 text-xs font-extrabold text-zinc-700 dark:text-zinc-200">
                          近期综合六边形能力画像
                        </div>
                        <SinglePlayerHexagon
                          axes={data.summary.radarAxes}
                          color={accentColor}
                          valueLabels={[
                            `${data.summary.avgDamageShare.toFixed(1)}%`,
                            `${data.summary.avgKillParticipation.toFixed(0)}%`,
                            `${data.summary.avgKda.toFixed(2)}`,
                            `${data.summary.avgGpm}/m`,
                            formatSignedGold(data.summary.avgGoldDiffAt15),
                            `${data.summary.avgVisionPerMin.toFixed(2)}/m`,
                          ]}
                        />
                      </div>

                      <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="mb-2.5 text-xs font-extrabold text-zinc-700 dark:text-zinc-200">
                          近期招牌英雄池 ({data.championPool.length})
                        </div>
                        <div className="space-y-2">
                          {data.championPool.slice(0, 5).map((ch) => {
                            const wp = Math.round((ch.wins / ch.games) * 100);
                            return (
                              <div
                                key={ch.championId}
                                className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-2.5 py-2 text-xs tabular-nums dark:bg-zinc-800/60"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <img
                                    src={ch.championAvatar}
                                    alt={ch.championNameCn}
                                    className="h-8 w-8 shrink-0 rounded-lg bg-zinc-900 object-cover"
                                  />
                                  <div className="min-w-0">
                                    <div className="truncate font-extrabold text-zinc-900 dark:text-white">
                                      {ch.championNameCn}
                                    </div>
                                    <div className="text-[11px] text-zinc-400">
                                      {ch.avgKda.toFixed(1)} KDA · {ch.avgRating.toFixed(1)}分
                                    </div>
                                  </div>
                                </div>

                                <div className="shrink-0 text-right">
                                  <div
                                    className={`font-extrabold ${
                                      wp >= 50
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-zinc-600 dark:text-zinc-300'
                                    }`}
                                  >
                                    {wp}% 胜率
                                  </div>
                                  <div className="text-[11px] text-zinc-400">
                                    {ch.wins}胜 {ch.games - ch.wins}负
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Metric Switcher + Bar Trend Chart */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-700 dark:text-zinc-200">
                        <TrendingUp className="h-3.5 w-3.5 text-sky-500" />
                        <span>逐局竞技状态曲线</span>
                      </span>

                      <div className="inline-flex rounded-xl bg-zinc-100 p-0.5 text-xs dark:bg-zinc-800">
                        {(
                          ['rating', 'kda', 'damageShare', 'gpm'] as LolTrendMetric[]
                        ).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setMetric(k)}
                            className={`rounded-lg px-2.5 py-1 font-bold transition ${
                              metric === k
                                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            {METRIC_META[k].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {renderTrendChart(data.games)}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
