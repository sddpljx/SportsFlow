import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Play,
  Radio,
  Sparkles,
  Star,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import type {
  GameExcitement,
  NormalizedGame,
  PlayerCardSeed,
  TeamSide,
} from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import { RollingNumber } from './RollingNumber';

interface GameCardProps {
  game: NormalizedGame;
  noSpoiler?: boolean;
  onSelect: (game: NormalizedGame) => void;
  onOpenReplay?: (game: NormalizedGame) => void;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}

export function ExcitementBadge({
  excitement,
  showScore = false,
}: {
  excitement?: GameExcitement;
  showScore?: boolean;
}) {
  if (!excitement) return null;

  const cfg =
    excitement.tier === 'classic'
      ? {
          icon: Flame,
          cls: 'bg-gradient-to-r from-amber-500/18 via-orange-500/16 to-rose-500/18 text-rose-600 ring-1 ring-amber-500/35 dark:from-amber-400/20 dark:via-orange-400/18 dark:to-rose-400/20 dark:text-amber-200 dark:ring-amber-400/35',
          iconCls: 'text-orange-500 dark:text-amber-300',
        }
      : excitement.tier === 'clutch'
      ? {
          icon: Zap,
          cls: 'bg-violet-500/12 text-violet-700 ring-1 ring-violet-500/25 dark:bg-violet-400/18 dark:text-violet-300 dark:ring-violet-400/30',
          iconCls: 'text-violet-500 dark:text-violet-300',
        }
      : excitement.tier === 'shootout'
      ? {
          icon: Target,
          cls: 'bg-sky-500/12 text-sky-700 ring-1 ring-sky-500/25 dark:bg-sky-400/18 dark:text-sky-300 dark:ring-sky-400/30',
          iconCls: 'text-sky-500 dark:text-sky-300',
        }
      : {
          icon: Swords,
          cls: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-400/14 dark:text-emerald-300 dark:ring-emerald-400/25',
          iconCls: 'text-emerald-500 dark:text-emerald-300',
        };

  const Icon = cfg.icon;

  return (
    <span
      title={excitement.reasonNoSpoiler}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${cfg.cls}`}
    >
      <Icon className={`h-2.5 w-2.5 ${cfg.iconCls}`} />
      <span>{excitement.labelCn}</span>
      {showScore && <span className="opacity-80">{excitement.score}</span>}
    </span>
  );
}

function getTipoffCountdownLabel(startTimeIso: string): string | null {
  const target = Date.parse(startTimeIso);
  if (!Number.isFinite(target)) return null;
  const diffMin = Math.round((target - Date.now()) / 60_000);
  if (diffMin <= 0) return '即将开球';
  if (diffMin < 60) return `${diffMin}分钟后`;
  if (diffMin <= 18 * 60) {
    const hrs = Math.floor(diffMin / 60);
    const mins = diffMin % 60;
    return mins >= 15 ? `${hrs}小时${mins}分后` : `约${hrs}小时后`;
  }
  return null;
}

function TeamRow({
  side,
  isLive,
  isPost,
  spoilerMasked,
  isScoringSide,
  isFavorite,
  onToggleFavorite,
}: {
  side: TeamSide;
  isLive: boolean;
  isPost: boolean;
  spoilerMasked: boolean;
  isScoringSide: boolean;
  isFavorite: boolean;
  onToggleFavorite?: () => void;
}) {
  const dimmed = !spoilerMasked && isPost && !side.winner;

  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100/80 p-1.5 dark:bg-zinc-800/80">
          <img
            src={side.logo}
            alt={side.nameCn}
            loading="lazy"
            className="h-full w-full object-contain"
          />
          {isLive && !spoilerMasked && isScoringSide && (
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`truncate text-[15px] font-semibold tracking-tight transition-colors ${
                dimmed
                  ? 'text-zinc-500 dark:text-zinc-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {side.nameCn}
            </span>
            <span className="text-[11px] font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
              {side.abbr}
            </span>
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                }}
                aria-label={isFavorite ? `取消关注${side.nameCn}` : `关注${side.nameCn}`}
                title={isFavorite ? `已关注 ${side.nameCn}（点击取消）` : `关注 ${side.nameCn}`}
                className={`rounded-full p-0.5 transition active:scale-90 ${
                  isFavorite
                    ? 'text-amber-400'
                    : 'text-zinc-300 opacity-65 hover:text-amber-400 hover:opacity-100 dark:text-zinc-600 dark:hover:text-amber-400'
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`}
                />
              </button>
            )}
          </div>
          {side.record && !spoilerMasked && (
            <div className="text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
              {side.record}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {spoilerMasked ? (
          <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-bold tracking-widest text-zinc-400 select-none dark:bg-zinc-800/90 dark:text-zinc-500">
            •••
          </span>
        ) : (
          <>
            <RollingNumber
              value={side.score}
              className={`text-2xl font-bold tracking-tight ${
                dimmed
                  ? 'text-zinc-400 dark:text-zinc-500'
                  : 'text-zinc-950 dark:text-white'
              }`}
            />
            {isPost && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  side.winner ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-transparent'
                }`}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function GameCard({
  game,
  noSpoiler = false,
  onSelect,
  onOpenReplay,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectPlayer,
}: GameCardProps) {
  const isLive = game.state === 'in';
  const isPost = game.state === 'post';
  const isPre = game.state === 'pre';
  const [peekRevealed, setPeekRevealed] = useState(false);

  useEffect(() => {
    setPeekRevealed(false);
  }, [noSpoiler, game.id]);

  const spoilerMasked = Boolean(noSpoiler && !peekRevealed && (isPost || isLive));
  const awayFav = Boolean(isFavoriteTeam?.(game.away.abbr));
  const homeFav = Boolean(isFavoriteTeam?.(game.home.abbr));
  const hasFav = awayFav || homeFav;
  const hasLinescores =
    game.away.linescores.length > 0 && game.home.linescores.length > 0;
  const countdownLabel = isPre ? getTipoffCountdownLabel(game.startTimeIso) : null;

  // Pick standout player summary when finished
  const awayStar = game.away.topPerformers.find((p) => p.category === 'points');
  const homeStar = game.home.topPerformers.find((p) => p.category === 'points');

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      onClick={() => onSelect(game)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(game);
        }
      }}
      className={`group relative cursor-pointer overflow-hidden rounded-2xl border bg-white p-4 transition-shadow select-none hover:shadow-md dark:bg-zinc-900/95 ${
        isLive
          ? 'border-emerald-500/35 shadow-sm shadow-emerald-500/5 dark:border-emerald-500/30'
          : hasFav
          ? 'border-amber-400/55 shadow-2xs dark:border-amber-500/35'
          : 'border-zinc-200/80 shadow-2xs dark:border-zinc-800/90'
      }`}
    >
      {/* Subtle ambient team-color wash at top */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-[0.045] dark:opacity-[0.09]"
        style={{
          background: `linear-gradient(90deg, ${game.away.color} 0%, transparent 50%, ${game.home.color} 100%)`,
        }}
      />

      {/* Header row: Status badge + Excitement badge + Replay CTA */}
      <div className="relative mb-2.5 flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 tabular-nums dark:bg-emerald-400/15 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {spoilerMasked ? '直播进行中' : game.statusText}
            </span>
          ) : (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
                isPost
                  ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                  : 'bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-300'
              }`}
            >
              {spoilerMasked ? '已完赛' : game.statusText}
            </span>
          )}

          {game.excitement && <ExcitementBadge excitement={game.excitement} />}

          {countdownLabel && (
            <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
              {countdownLabel}
            </span>
          )}

          {game.isSimulated && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
              <Zap className="h-2.5 w-2.5" />
              演练流
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {(isPost || isLive) && onOpenReplay && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenReplay(game);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition active:scale-95 ${
                isLive
                  ? 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300'
                  : 'bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 dark:bg-amber-400/15 dark:text-amber-300'
              }`}
            >
              {isLive ? (
                <>
                  <Radio className="h-2.5 w-2.5" />
                  <span>{spoilerMasked ? '无剧透直播' : '文字直播'}</span>
                </>
              ) : (
                <>
                  <Play className="h-2.5 w-2.5 fill-current" />
                  <span>{spoilerMasked ? '0:0 回放' : '实况回放'}</span>
                </>
              )}
            </button>
          )}

          <div className="flex items-center gap-0.5 text-[11px] font-medium text-zinc-400 transition-colors group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-300">
            <span>{isPre ? '前瞻' : spoilerMasked ? '沉浸' : '统计'}</span>
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>
      </div>

      {/* Away & Home Score Rows */}
      <div className="relative divide-y divide-zinc-100 dark:divide-zinc-800/70">
        <TeamRow
          side={game.away}
          isLive={isLive}
          isPost={isPost}
          spoilerMasked={spoilerMasked}
          isScoringSide={game.scoringSide === 'away'}
          isFavorite={awayFav}
          onToggleFavorite={
            onToggleFavorite
              ? () =>
                  onToggleFavorite({
                    sport: 'nba',
                    teamKey: game.away.abbr,
                    teamName: game.away.nameCn,
                    teamLogo: game.away.logo,
                  })
              : undefined
          }
        />
        <TeamRow
          side={game.home}
          isLive={isLive}
          isPost={isPost}
          spoilerMasked={spoilerMasked}
          isScoringSide={game.scoringSide === 'home'}
          isFavorite={homeFav}
          onToggleFavorite={
            onToggleFavorite
              ? () =>
                  onToggleFavorite({
                    sport: 'nba',
                    teamKey: game.home.abbr,
                    teamName: game.home.nameCn,
                    teamLogo: game.home.logo,
                  })
              : undefined
          }
        />
      </div>

      {/* Live Win Probability Micro-Bar */}
      {isLive && !spoilerMasked && typeof game.winProbHome === 'number' && (
        <div className="mt-3 space-y-1">
          <div className="flex justify-between text-[10px] font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
            <span>
              {game.away.nameCn} 胜率 {100 - game.winProbHome}%
            </span>
            <span>
              {game.home.nameCn} 胜率 {game.winProbHome}%
            </span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <motion.div
              animate={{ width: `${100 - game.winProbHome}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 30 }}
              style={{ backgroundColor: game.away.color }}
              className="h-full opacity-85"
            />
            <motion.div
              animate={{ width: `${game.winProbHome}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 30 }}
              style={{ backgroundColor: game.home.color }}
              className="h-full opacity-85"
            />
          </div>
        </div>
      )}

      {/* Footer: Spoiler Shield OR Live Play Ticker OR Quarter Scores / Top Scorers */}
      <div className="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
        {spoilerMasked ? (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-zinc-500 dark:text-zinc-400">
              <EyeOff className="h-3 w-3 shrink-0 text-violet-500 dark:text-violet-400" />
              <span className="truncate">
                {game.excitement
                  ? game.excitement.reasonNoSpoiler
                  : '已隐藏比分与胜负结果'}
              </span>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPeekRevealed(true);
                }}
                className="inline-flex items-center gap-0.5 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
              >
                <Eye className="h-2.5 w-2.5" />
                <span>偷看比分</span>
              </button>
            </div>
          </div>
        ) : isLive && game.lastAction ? (
          <div className="h-5 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={game.lastAction}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`flex items-center gap-1.5 truncate text-xs font-medium ${
                  game.lastHighlight
                    ? 'font-semibold text-amber-600 dark:text-amber-300'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {game.lastHighlight ? (
                  <Sparkles className="h-3 w-3 shrink-0 text-amber-500" />
                ) : (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                )}
                <span className="truncate">{game.lastAction}</span>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : hasLinescores ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
            <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
              {game.away.linescores.map((qScore, i) => (
                <span key={i} className="whitespace-nowrap">
                  <span className="mr-0.5 text-[10px] text-zinc-300 dark:text-zinc-600">
                    {i < 4 ? `Q${i + 1}` : `OT`}
                  </span>
                  {qScore}-{game.home.linescores[i] ?? 0}
                </span>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {noSpoiler && peekRevealed && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPeekRevealed(false);
                  }}
                  title="重新隐藏本场比分"
                  className="inline-flex items-center rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 transition hover:bg-violet-500/20 dark:text-violet-300"
                >
                  <EyeOff className="h-2.5 w-2.5" />
                </button>
              )}
              {(awayStar || homeStar) &&
                (() => {
                  const pickAway =
                    Number(awayStar?.value || 0) >= Number(homeStar?.value || 0);
                  const star = pickAway ? awayStar : homeStar;
                  const starTeam = pickAway ? game.away : game.home;
                  if (!star) return null;
                  const clickable = Boolean(onInspectPlayer && star.id);
                  return (
                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={(e) => {
                        if (!clickable || !star.id) return;
                        e.stopPropagation();
                        onInspectPlayer?.({
                          id: star.id,
                          name: star.name,
                          nameCn: star.nameCn,
                          headshot: star.headshot,
                          teamAbbr: starTeam.abbr,
                          teamNameCn: starTeam.nameCn,
                          teamColor: starTeam.color,
                        });
                      }}
                      title={clickable ? `查看 ${star.nameCn} 近10场状态走势` : undefined}
                      className={`shrink-0 rounded-md bg-zinc-100/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 ${
                        clickable
                          ? 'cursor-pointer transition hover:bg-zinc-200/80 hover:text-zinc-900 dark:hover:bg-zinc-700 dark:hover:text-white'
                          : ''
                      }`}
                    >
                      {star.nameCn} {star.value}分
                    </button>
                  );
                })()}
            </div>
          </div>
        ) : awayStar && homeStar ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
            <span className="truncate">
              <span className="font-medium text-zinc-600 dark:text-zinc-300">
                {awayStar.nameCn}
              </span>{' '}
              {awayStar.value} vs{' '}
              <span className="font-medium text-zinc-600 dark:text-zinc-300">
                {homeStar.nameCn}
              </span>{' '}
              {homeStar.value}
            </span>
            <span className="shrink-0 text-[10px] font-medium text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300">
              伤病 & 前瞻
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
            <span className="truncate">{game.venue || '常规赛'}</span>
            <span>伤病 & 前瞻</span>
          </div>
        )}
      </div>
    </motion.article>
  );
}
