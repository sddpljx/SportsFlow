import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ChevronUp,
  Flame,
  History,
  Loader2,
} from 'lucide-react';
import type {
  NbaTeamHubSeed,
  NormalizedGame,
  PlayerCardSeed,
} from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import type { HistoryDateBlock } from '../hooks/useNbaData';
import { formatBeijingDateMeta } from './DateStrip';
import { GameCard } from './GameCard';
import { NbaDailyPerformers } from './NbaDailyPerformers';

interface UpcomingGroupView {
  date: string;
  meta: ReturnType<typeof formatBeijingDateMeta>;
  items: NormalizedGame[];
}

interface NbaUpcomingTimelineProps {
  todayBeijing: string;
  liveList: NormalizedGame[];
  upcomingDateGroups: UpcomingGroupView[];
  historyBlocks: HistoryDateBlock[];
  loadingHistory: boolean;
  hasMoreHistory: boolean;
  nextHintDate: string;
  recentCompletedCount?: number;
  onlyFavorites: boolean;
  noSpoiler?: boolean;
  rawUpcomingTotal: number;
  scrollSnapRef: React.MutableRefObject<{
    scrollHeight: number;
    scrollY: number;
  } | null>;
  onLoadPreviousMatchday: () => Promise<boolean>;
  onClearHistory: () => void;
  onDisableFavoritesFilter: () => void;
  onSelectGame: (game: NormalizedGame) => void;
  onOpenReplay: (game: NormalizedGame) => void;
  isFavoriteTeam: (abbr: string) => boolean;
  onToggleFavorite: (team: FavoriteTeam) => void;
  onInspectPlayer: (seed: PlayerCardSeed) => void;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
}

const WHEEL_OVERSCROLL_THRESHOLD = 105;
const TOUCH_PULL_THRESHOLD = 62;

export function NbaUpcomingTimeline({
  todayBeijing,
  liveList,
  upcomingDateGroups,
  historyBlocks,
  loadingHistory,
  hasMoreHistory,
  nextHintDate,
  recentCompletedCount = 0,
  onlyFavorites,
  noSpoiler = false,
  rawUpcomingTotal,
  scrollSnapRef,
  onLoadPreviousMatchday,
  onClearHistory,
  onDisableFavoritesFilter,
  onSelectGame,
  onOpenReplay,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectPlayer,
  onInspectTeam,
}: NbaUpcomingTimelineProps) {
  const [pullRatio, setPullRatio] = useState<number>(0);
  const [showJumpToUpcoming, setShowJumpToUpcoming] = useState<boolean>(false);

  const upcomingAnchorRef = useRef<HTMLDivElement | null>(null);
  const cooldownUntilRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);
  const wheelDecayTimerRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const pullRatioRef = useRef<number>(0);
  const prevHistoryCountRef = useRef<number>(historyBlocks.length);

  const updatePull = (val: number) => {
    pullRatioRef.current = val;
    setPullRatio(val);
  };

  useLayoutEffect(() => {
    if (historyBlocks.length > prevHistoryCountRef.current) {
      const snap = scrollSnapRef.current;
      if (snap) {
        const newHeight = document.documentElement.scrollHeight;
        const addedHeight = newHeight - snap.scrollHeight;
        if (addedHeight > 0) {
          const anchoredY = snap.scrollY + addedHeight;
          window.scrollTo({
            top: anchoredY,
            behavior: 'instant' as ScrollBehavior,
          });

          const revealOffset = Math.min(
            addedHeight,
            Math.max(260, Math.round(window.innerHeight * 0.56))
          );
          requestAnimationFrame(() => {
            window.scrollTo({
              top: Math.max(0, anchoredY - revealOffset),
              behavior: 'smooth',
            });
          });
        }
        scrollSnapRef.current = null;
      }
      cooldownUntilRef.current = Date.now() + 900;
    }
    prevHistoryCountRef.current = historyBlocks.length;
  }, [historyBlocks.length, scrollSnapRef]);

  useEffect(() => {
    if (historyBlocks.length === 0) {
      setShowJumpToUpcoming(false);
      return;
    }
    const checkAnchor = () => {
      const el = upcomingAnchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setShowJumpToUpcoming(rect.top > window.innerHeight * 0.82);
    };
    checkAnchor();
    window.addEventListener('scroll', checkAnchor, { passive: true });
    return () => window.removeEventListener('scroll', checkAnchor);
  }, [historyBlocks.length]);

  useEffect(() => {
    const isModalLocked = () => document.body.style.overflow === 'hidden';

    const onWheel = (e: WheelEvent) => {
      if (isModalLocked() || !hasMoreHistory || loadingHistory) return;
      if (Date.now() < cooldownUntilRef.current) return;

      if (window.scrollY <= 4 && e.deltaY < 0) {
        wheelAccumRef.current = Math.min(
          WHEEL_OVERSCROLL_THRESHOLD,
          wheelAccumRef.current + Math.abs(e.deltaY)
        );
        const ratio = Math.min(1, wheelAccumRef.current / WHEEL_OVERSCROLL_THRESHOLD);
        updatePull(ratio);

        if (wheelDecayTimerRef.current) {
          window.clearTimeout(wheelDecayTimerRef.current);
        }

        if (wheelAccumRef.current >= WHEEL_OVERSCROLL_THRESHOLD) {
          wheelAccumRef.current = 0;
          updatePull(0);
          cooldownUntilRef.current = Date.now() + 1000;
          void onLoadPreviousMatchday();
        } else {
          wheelDecayTimerRef.current = window.setTimeout(() => {
            wheelAccumRef.current = 0;
            updatePull(0);
          }, 260);
        }
      } else if (e.deltaY > 0 || window.scrollY > 10) {
        if (wheelAccumRef.current > 0) {
          wheelAccumRef.current = 0;
          updatePull(0);
        }
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isModalLocked() || !hasMoreHistory || loadingHistory) return;
      if (window.scrollY <= 4 && e.touches.length === 1) {
        touchStartYRef.current = e.touches[0].clientY;
      } else {
        touchStartYRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null || isModalLocked()) return;
      if (window.scrollY > 6) {
        touchStartYRef.current = null;
        if (pullRatioRef.current > 0) updatePull(0);
        return;
      }
      const dy = e.touches[0].clientY - touchStartYRef.current;
      if (dy > 8) {
        const ratio = Math.min(1, (dy - 8) / TOUCH_PULL_THRESHOLD);
        updatePull(ratio);
      } else if (pullRatioRef.current > 0) {
        updatePull(0);
      }
    };

    const onTouchEnd = () => {
      if (touchStartYRef.current === null) return;
      touchStartYRef.current = null;
      const reached = pullRatioRef.current >= 0.92;
      updatePull(0);
      if (
        reached &&
        hasMoreHistory &&
        !loadingHistory &&
        Date.now() >= cooldownUntilRef.current
      ) {
        cooldownUntilRef.current = Date.now() + 1000;
        void onLoadPreviousMatchday();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      if (wheelDecayTimerRef.current) {
        window.clearTimeout(wheelDecayTimerRef.current);
      }
    };
  }, [hasMoreHistory, loadingHistory, onLoadPreviousMatchday]);

  const formattedHistory = useMemo(() => {
    const isGameFav = (g: NormalizedGame) =>
      isFavoriteTeam(g.away.abbr) || isFavoriteTeam(g.home.abbr);

    return historyBlocks.map((blk) => {
      const meta = formatBeijingDateMeta(blk.date, todayBeijing);
      const source = onlyFavorites ? blk.games.filter(isGameFav) : blk.games;
      const items = [...source].sort((a, b) => {
        const aFav = isGameFav(a) ? 0 : 1;
        const bFav = isGameFav(b) ? 0 : 1;
        if (aFav !== bFav) return aFav - bFav;
        if (noSpoiler) {
          const scoreDiff = (b.excitement?.score ?? 0) - (a.excitement?.score ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
        }
        return a.startTimeIso.localeCompare(b.startTimeIso);
      });
      const thrillCount = items.filter(
        (g) => g.excitement && g.excitement.tier !== 'solid'
      ).length;
      return {
        date: blk.date,
        meta,
        items,
        thrillCount,
        rawCount: blk.games.length,
      };
    });
  }, [historyBlocks, todayBeijing, onlyFavorites, noSpoiler, isFavoriteTeam]);

  const hintMeta = formatBeijingDateMeta(nextHintDate, todayBeijing);
  const hintDateLabel =
    hintMeta.relative !== hintMeta.weekday
      ? `${hintMeta.relative} ${hintMeta.monthDay}`
      : hintMeta.monthDay;

  const hasUpcomingContent =
    liveList.length > 0 || upcomingDateGroups.length > 0;

  const scrollToUpcomingAnchor = () => {
    const el = upcomingAnchorRef.current;
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 118;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* 1. Top Pull-to-Load Indicator: hidden at rest when no history is expanded so live/upcoming stays front-and-center */}
      {hasMoreHistory &&
        (historyBlocks.length > 0 || pullRatio > 0.05 || loadingHistory) && (
          <div
            style={{
              paddingTop:
                pullRatio > 0 ? `${Math.round(pullRatio * 16)}px` : undefined,
            }}
            className="flex justify-center transition-[padding] duration-75"
          >
            <button
              type="button"
              disabled={loadingHistory}
              onClick={() => {
                cooldownUntilRef.current = Date.now() + 900;
                void onLoadPreviousMatchday();
              }}
              className={`group relative inline-flex max-w-full items-center gap-1.5 overflow-hidden rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition active:scale-95 sm:px-3.5 sm:py-1.5 ${
                pullRatio >= 0.85
                  ? 'border-amber-400/60 bg-amber-500/12 text-amber-700 dark:border-amber-400/45 dark:text-amber-300'
                  : 'border-dashed border-zinc-200/90 bg-zinc-100/60 text-zinc-500 hover:border-zinc-300 hover:bg-white hover:text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {pullRatio > 0.04 && !loadingHistory && (
                <span
                  style={{ width: `${Math.round(pullRatio * 100)}%` }}
                  className="pointer-events-none absolute inset-y-0 left-0 bg-amber-500/12 transition-[width] duration-75 dark:bg-amber-400/15"
                />
              )}

              {loadingHistory ? (
                <>
                  <Loader2 className="relative z-10 h-3.5 w-3.5 shrink-0 animate-spin text-zinc-500 dark:text-zinc-400" />
                  <span className="relative z-10 truncate">
                    正在加载 {hintDateLabel} 历史赛果...
                  </span>
                </>
              ) : (
                <>
                  <ChevronUp
                    style={{
                      transform:
                        pullRatio > 0.85 ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                    className="relative z-10 h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-200 group-hover:-translate-y-0.5 dark:text-zinc-500"
                  />
                  <span className="relative z-10 truncate">
                    {pullRatio >= 0.85
                      ? `松手展开 ${hintDateLabel} 历史比赛`
                      : `继续上滑或点击加载更早比赛日（${hintDateLabel}）`}
                  </span>
                </>
              )}
            </button>
          </div>
        )}

      {/* 2. Prepended Historical Matchdays (Chronological: Oldest -> Newest) */}
      {formattedHistory.map((grp) => (
        <section key={`hist-${grp.date}`} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5 px-0.5">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/14 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-400/16 dark:text-amber-300">
              <History className="h-3.5 w-3.5" />
              <span>{grp.meta.relative}</span>
            </span>
            <span className="text-sm font-extrabold text-zinc-900 tabular-nums dark:text-zinc-100">
              {grp.meta.monthDay}
            </span>
            <span className="text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
              已完赛 · {grp.items.length} 场可看回放
            </span>
            {grp.thrillCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/12 px-2.5 py-0.5 text-xs font-bold text-orange-600 tabular-nums dark:bg-orange-400/15 dark:text-amber-300">
                <Flame className="h-3 w-3" />
                <span>{grp.thrillCount} 场高能对决</span>
              </span>
            )}
            <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
          </div>

          {grp.items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-200/80 bg-white/40 py-8 text-center text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/30 dark:text-zinc-400">
              该日共 {grp.rawCount} 场完赛，暂无你关注的主队
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {grp.items.map((g) => (
                <GameCard
                  key={g.id}
                  game={g}
                  noSpoiler={noSpoiler}
                  onSelect={onSelectGame}
                  onOpenReplay={onOpenReplay}
                  isFavoriteTeam={isFavoriteTeam}
                  onToggleFavorite={onToggleFavorite}
                  onInspectPlayer={onInspectPlayer}
                  onInspectTeam={onInspectTeam}
                />
              ))}
            </div>
          )}
          {grp.items.length > 0 && !noSpoiler && (
            <NbaDailyPerformers
              games={grp.items}
              title={`${grp.meta.monthDay} 当日高光球星`}
              noSpoiler={noSpoiler}
              onInspectPlayer={onInspectPlayer}
              onSelectGame={onSelectGame}
            />
          )}
        </section>
      ))}

      {/* 3. Timeline Divider Between History & Upcoming ("NOW" Anchor) */}
      <div id="nba-upcoming-anchor" ref={upcomingAnchorRef} className="scroll-mt-28">
        {historyBlocks.length > 0 && (
          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-emerald-500/40 to-emerald-500/40" />
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/12 dark:text-emerald-300">
              <ArrowDown className="h-3.5 w-3.5" />
              <span>接下来要进行的比赛</span>
              <button
                type="button"
                onClick={onClearHistory}
                className="ml-1 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-zinc-600 transition hover:text-zinc-900 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:text-white"
              >
                收起历史 ({historyBlocks.length}天)
              </button>
            </div>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-emerald-500/40 to-emerald-500/40" />
          </div>
        )}
      </div>

      {/* 4. Live & Upcoming Stream */}
      {!hasUpcomingContent ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-200 bg-white/50 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
            {onlyFavorites && rawUpcomingTotal > 0
              ? '近期赛程中暂无你关注的 NBA 主队比赛'
              : '近期暂无待开赛的 NBA 赛程'}
          </p>
          {onlyFavorites && rawUpcomingTotal > 0 && (
            <button
              type="button"
              onClick={onDisableFavoritesFilter}
              className="mt-4 rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
            >
              查看全部近期比赛
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-7">
          {liveList.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 px-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                <span>正在直播 · 实时文字流与胜率追踪</span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {liveList.map((g) => (
                  <GameCard
                    key={g.id}
                    game={g}
                    noSpoiler={noSpoiler}
                    onSelect={onSelectGame}
                    onOpenReplay={(chosen) => onOpenReplay(chosen)}
                    isFavoriteTeam={isFavoriteTeam}
                    onToggleFavorite={onToggleFavorite}
                    onInspectPlayer={onInspectPlayer}
                    onInspectTeam={onInspectTeam}
                  />
                ))}
              </div>
              {!noSpoiler && (
                <NbaDailyPerformers
                  games={liveList}
                  title="实时在场高光球星"
                  noSpoiler={noSpoiler}
                  onInspectPlayer={onInspectPlayer}
                  onSelectGame={onSelectGame}
                />
              )}
            </section>
          )}

          {upcomingDateGroups.map((grp) => (
            <section key={grp.date} className="space-y-3">
              <div className="flex items-center gap-2.5 px-0.5">
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    grp.meta.isToday
                      ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                      : 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {grp.meta.relative}
                </span>
                <span className="text-sm font-extrabold text-zinc-900 tabular-nums dark:text-zinc-100">
                  {grp.meta.monthDay}
                </span>
                <span className="text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
                  {grp.meta.weekday} · {grp.items.length} 场
                </span>
                <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {grp.items.map((g) => (
                  <GameCard
                    key={g.id}
                    game={g}
                    onSelect={onSelectGame}
                    isFavoriteTeam={isFavoriteTeam}
                    onToggleFavorite={onToggleFavorite}
                    onInspectPlayer={onInspectPlayer}
                    onInspectTeam={onInspectTeam}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 5. Floating Quick-Return Pill When Viewing Deep History */}
      <AnimatePresence>
        {showJumpToUpcoming && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 460, damping: 30 }}
            onClick={scrollToUpcomingAnchor}
            className="fixed bottom-6 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-zinc-900 px-4.5 py-2.5 text-xs font-bold text-white shadow-lg ring-1 ring-white/15 transition hover:bg-zinc-800 active:scale-95 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <ArrowDown className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
            <span>回到即将进行</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Low-key Footer Entry at Bottom of Upcoming Stream */}
      {historyBlocks.length === 0 && hasMoreHistory && hasUpcomingContent && (
        <div className="flex flex-col items-center gap-1.5 pt-2 text-center">
          <button
            type="button"
            disabled={loadingHistory}
            onClick={async () => {
              cooldownUntilRef.current = Date.now() + 900;
              const ok = await onLoadPreviousMatchday();
              if (ok) {
                scrollSnapRef.current = null;
                requestAnimationFrame(() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                });
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-zinc-200/90 px-3.5 py-1.5 text-xs font-medium text-zinc-500 transition hover:border-zinc-300 hover:bg-white/80 hover:text-zinc-800 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-200"
          >
            <History className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span>
              查看最近完赛与实况回放（{hintDateLabel}
              {recentCompletedCount > 0 ? ` · ${recentCompletedCount}场` : ''}）
            </span>
          </button>
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400/90 dark:text-zinc-500">
            <ArrowUp className="h-3 w-3" />
            在页面顶部继续上滑也可展开历史比赛
          </span>
        </div>
      )}
    </div>
  );
}
