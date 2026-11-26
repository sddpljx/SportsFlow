import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Activity, Users } from 'lucide-react';
import type {
  GameDetailResponse,
  NormalizedGame,
  PlayerStatLine,
  WinProbPoint,
} from '../types/nba';
import { RollingNumber } from './RollingNumber';

interface GameDetailSheetProps {
  seedGame: NormalizedGame | null;
  detail: GameDetailResponse | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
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

function WinProbChart({
  points,
  awayName,
  homeName,
  awayColor,
  homeColor,
}: {
  points: WinProbPoint[];
  awayName: string;
  homeName: string;
  awayColor: string;
  homeColor: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length < 2) return null;

  const width = 600;
  const height = 140;
  const padY = 12;

  const coords = points.map((pt, idx) => {
    const x = (idx / (points.length - 1)) * width;
    // Top = Away 100% (homePct=0), Bottom = Home 100% (homePct=100) -> or Top = Home 100%!
    // Let's put Home 100% at Top (y=padY), 50% at Midline, Away 100% at Bottom!
    const y = padY + ((100 - pt.homePct) / 100) * (height - padY * 2);
    return { x, y, homePct: pt.homePct };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const activePoint =
    hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];
  const homeAdv = activePoint.homePct >= 50;

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-zinc-700 dark:text-zinc-200">
          实时胜率走势
        </span>
        <span className="font-semibold tabular-nums text-zinc-600 dark:text-zinc-300">
          {homeAdv
            ? `${homeName} ${activePoint.homePct.toFixed(1)}%`
            : `${awayName} ${(100 - activePoint.homePct).toFixed(1)}%`}
        </span>
      </div>

      <div className="relative">
        <div className="pointer-events-none flex justify-between text-[10px] font-medium text-zinc-400">
          <span>{homeName} 100%</span>
          <span>50%</span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-32 w-full touch-none overflow-visible"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setHoverIdx(Math.round(ratio * (coords.length - 1)));
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* 50% Midline */}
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
            stroke={homeAdv ? homeColor : awayColor}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />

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
            r={4.5}
            fill={homeAdv ? homeColor : awayColor}
            className="stroke-white stroke-2 dark:stroke-zinc-900"
          />
        </svg>

        <div className="pointer-events-none flex justify-between text-[10px] font-medium text-zinc-400">
          <span>{awayName} 100%</span>
          <span className="tabular-nums">Q1 → Q4</span>
        </div>
      </div>
    </div>
  );
}

function PlayerTable({ players, totals }: { players: PlayerStatLine[]; totals: Record<string, string> }) {
  const activePlayers = players.filter((p) => !p.didNotPlay);
  const starters = activePlayers.filter((p) => p.starter);
  const bench = activePlayers.filter((p) => !p.starter);
  const dnpList = players.filter((p) => p.didNotPlay);

  const renderRows = (list: PlayerStatLine[], groupLabel: string) => {
    if (list.length === 0) return null;
    return (
      <>
        <tr className="bg-zinc-100/70 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">
          <td className="sticky left-0 z-10 bg-zinc-100/95 px-3 py-1.5 text-left dark:bg-zinc-800/95">
            {groupLabel}
          </td>
          <td className="px-2 py-1.5 text-right">时间</td>
          <td className="px-2 py-1.5 text-right">得分</td>
          <td className="px-2 py-1.5 text-right">篮板</td>
          <td className="px-2 py-1.5 text-right">助攻</td>
          <td className="px-2 py-1.5 text-right">投篮</td>
          <td className="px-2 py-1.5 text-right">三分</td>
          <td className="px-2 py-1.5 text-right">罚球</td>
          <td className="px-2 py-1.5 text-right">断/帽</td>
          <td className="px-3 py-1.5 text-right">+/-</td>
        </tr>
        {list.map((p) => {
          const pmNum = Number(p.plusMinus);
          return (
            <tr
              key={p.id}
              className="border-b border-zinc-100 text-xs transition-colors hover:bg-zinc-50 dark:border-zinc-800/70 dark:hover:bg-zinc-800/35"
            >
              <td className="sticky left-0 z-10 max-w-[138px] truncate bg-white px-3 py-2 font-medium text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                <span>{p.nameCn}</span>
                {p.position && (
                  <span className="ml-1 text-[10px] font-normal text-zinc-400">
                    {p.position}
                  </span>
                )}
              </td>
              <td className="px-2 py-2 text-right text-zinc-500 tabular-nums dark:text-zinc-400">
                {p.min}
              </td>
              <td
                className={`px-2 py-2 text-right font-bold tabular-nums ${
                  p.pts >= 25
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-900 dark:text-white'
                }`}
              >
                {p.pts}
              </td>
              <td className="px-2 py-2 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                {p.reb}
              </td>
              <td className="px-2 py-2 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                {p.ast}
              </td>
              <td className="px-2 py-2 text-right text-zinc-600 tabular-nums whitespace-nowrap dark:text-zinc-400">
                {p.fg}
              </td>
              <td className="px-2 py-2 text-right text-zinc-600 tabular-nums whitespace-nowrap dark:text-zinc-400">
                {p.fg3}
              </td>
              <td className="px-2 py-2 text-right text-zinc-600 tabular-nums whitespace-nowrap dark:text-zinc-400">
                {p.ft}
              </td>
              <td className="px-2 py-2 text-right text-zinc-500 tabular-nums whitespace-nowrap dark:text-zinc-400">
                {p.stl}/{p.blk}
              </td>
              <td
                className={`px-3 py-2 text-right font-semibold tabular-nums ${
                  pmNum > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : pmNum < 0
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-zinc-400'
                }`}
              >
                {p.plusMinus}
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
      <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full border-collapse">
          <tbody>
            {renderRows(starters, '首发阵容')}
            {renderRows(bench, '替补轮换')}
            {totals.PTS && (
              <tr className="bg-zinc-50 text-xs font-semibold text-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-100">
                <td className="sticky left-0 z-10 bg-zinc-50 px-3 py-2 dark:bg-zinc-800">
                  全队总计
                </td>
                <td className="px-2 py-2 text-right tabular-nums">—</td>
                <td className="px-2 py-2 text-right font-bold tabular-nums">{totals.PTS}</td>
                <td className="px-2 py-2 text-right tabular-nums">{totals.REB}</td>
                <td className="px-2 py-2 text-right tabular-nums">{totals.AST}</td>
                <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">{totals.FG}</td>
                <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">{totals['3PT']}</td>
                <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">{totals.FT}</td>
                <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                  {totals.STL || 0}/{totals.BLK || 0}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">—</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {dnpList.length > 0 && (
        <div className="px-1 text-[11px] text-zinc-400 dark:text-zinc-500">
          未出场：{dnpList.map((d) => d.nameCn).join('、')}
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
  onClose,
}: GameDetailSheetProps) {
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<'boxscore' | 'team'>('boxscore');
  const [teamSide, setTeamSide] = useState<'away' | 'home'>('away');

  const game = detail?.game ?? seedGame;

  // Reset sub-tabs when opening a new game
  useEffect(() => {
    if (seedGame?.id) {
      setTab('boxscore');
      setTeamSide('away');
    }
  }, [seedGame?.id]);

  // Escape key + body scroll lock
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

  return (
    <AnimatePresence>
      {game && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          {/* Responsive Sheet (Mobile drag-to-dismiss Bottom Sheet / Desktop Spring Panel) */}
          <motion.div
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.94, y: 16 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            drag={isMobile ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 110 || info.velocity.y > 550)) {
                onClose();
              }
            }}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-h-[86vh] md:max-w-3xl md:rounded-3xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Mobile Drag Handle */}
            {isMobile && (
              <div className="flex justify-center pt-2.5 pb-1">
                <div className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>
            )}

            {/* Match Scoreboard Hero */}
            <div className="relative border-b border-zinc-100 px-5 pt-3 pb-4 md:px-6 md:pt-5 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭详情"
                className="absolute right-4 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center justify-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span
                  className={
                    game.state === 'in'
                      ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                      : ''
                  }
                >
                  {game.statusText}
                </span>
                {game.venue && (
                  <>
                    <span>·</span>
                    <span className="truncate max-w-[200px]">{game.venue}</span>
                  </>
                )}
              </div>

              <div className="mt-3 grid grid-cols-3 items-center gap-2">
                {/* Away */}
                <div className="flex flex-col items-center text-center">
                  <img
                    src={game.away.logo}
                    alt={game.away.nameCn}
                    className="h-12 w-12 object-contain md:h-14 md:w-14"
                  />
                  <span className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                    {game.away.fullNameCn}
                  </span>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {game.away.record} · 客场
                  </span>
                </div>

                {/* Big Center Score */}
                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center gap-3">
                    <RollingNumber
                      value={game.away.score}
                      className="text-3xl font-extrabold tracking-tight md:text-4xl"
                    />
                    <span className="text-lg font-light text-zinc-300 dark:text-zinc-600">:</span>
                    <RollingNumber
                      value={game.home.score}
                      className="text-3xl font-extrabold tracking-tight md:text-4xl"
                    />
                  </div>

                  {/* Quarter table */}
                  {(game.away.linescores.length > 0 || game.home.linescores.length > 0) && (
                    <div className="mt-2.5 grid grid-flow-col auto-cols-fr gap-x-2.5 rounded-xl bg-zinc-100/80 px-3 py-1 text-[11px] tabular-nums dark:bg-zinc-800/80">
                      {Array.from({ length: maxPeriods }).map((_, idx) => (
                        <div key={idx} className="flex flex-col items-center">
                          <span className="text-[10px] text-zinc-400">
                            {idx < 4 ? `Q${idx + 1}` : `OT${idx - 3}`}
                          </span>
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            {game.away.linescores[idx] ?? '-'}
                          </span>
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            {game.home.linescores[idx] ?? '-'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Home */}
                <div className="flex flex-col items-center text-center">
                  <img
                    src={game.home.logo}
                    alt={game.home.nameCn}
                    className="h-12 w-12 object-contain md:h-14 md:w-14"
                  />
                  <span className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                    {game.home.fullNameCn}
                  </span>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {game.home.record} · 主场
                  </span>
                </div>
              </div>

              {/* View Switcher Tabs */}
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                  {[
                    { id: 'boxscore' as const, label: '球员统计', icon: Users },
                    { id: 'team' as const, label: '球队对比 & 走势', icon: Activity },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                        <Icon className="relative z-10 h-3.5 w-3.5" />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {tab === 'boxscore' && (
                  <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                    {(['away', 'home'] as const).map((side) => {
                      const t = side === 'away' ? game.away : game.home;
                      const active = teamSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setTeamSide(side)}
                          className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? 'text-zinc-900 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {active && (
                            <motion.div
                              layoutId="detail-team-tab"
                              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                            />
                          )}
                          <span className="relative z-10">{t.nameCn}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6">
              {loading && !detail ? (
                <div className="space-y-2.5 py-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-9 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/70"
                    />
                  ))}
                </div>
              ) : error && !detail ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : detail ? (
                tab === 'boxscore' ? (
                  <PlayerTable
                    players={
                      teamSide === 'away'
                        ? detail.boxscore.away.players
                        : detail.boxscore.home.players
                    }
                    totals={
                      teamSide === 'away'
                        ? detail.boxscore.away.totals
                        : detail.boxscore.home.totals
                    }
                  />
                ) : (
                  <div className="space-y-5">
                    <WinProbChart
                      points={detail.winProbSeries}
                      awayName={game.away.nameCn}
                      homeName={game.home.nameCn}
                      awayColor={game.away.color}
                      homeColor={game.home.color}
                    />

                    <div className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="flex justify-between text-xs font-semibold text-zinc-500">
                        <span>{game.away.fullNameCn}</span>
                        <span>单项对比</span>
                        <span>{game.home.fullNameCn}</span>
                      </div>

                      {detail.teamStats.map((st) => {
                        const sum = st.awayValue + st.homeValue || 1;
                        const awayRatio = Math.round((st.awayValue / sum) * 100);
                        const homeRatio = 100 - awayRatio;
                        // For turnovers, fewer is better
                        const lowerBetter = st.key === 'totalTurnovers';
                        const awayBetter = lowerBetter
                          ? st.awayValue < st.homeValue
                          : st.awayValue > st.homeValue;
                        const homeBetter = lowerBetter
                          ? st.homeValue < st.awayValue
                          : st.homeValue > st.awayValue;

                        return (
                          <div key={st.key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span
                                className={
                                  awayBetter
                                    ? 'font-bold text-zinc-900 dark:text-white'
                                    : 'text-zinc-500 dark:text-zinc-400'
                                }
                              >
                                {st.awayDisplay}
                              </span>
                              <span className="text-[11px] font-medium text-zinc-400">
                                {st.labelCn}
                              </span>
                              <span
                                className={
                                  homeBetter
                                    ? 'font-bold text-zinc-900 dark:text-white'
                                    : 'text-zinc-500 dark:text-zinc-400'
                                }
                              >
                                {st.homeDisplay}
                              </span>
                            </div>
                            <div className="flex h-1.5 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                              <motion.div
                                initial={{ width: '50%' }}
                                animate={{ width: `${awayRatio}%` }}
                                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                                style={{ backgroundColor: game.away.color }}
                                className={`h-full rounded-l-full ${
                                  awayBetter ? 'opacity-90' : 'opacity-35'
                                }`}
                              />
                              <motion.div
                                initial={{ width: '50%' }}
                                animate={{ width: `${homeRatio}%` }}
                                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                                style={{ backgroundColor: game.home.color }}
                                className={`h-full rounded-r-full ${
                                  homeBetter ? 'opacity-90' : 'opacity-35'
                                }`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
