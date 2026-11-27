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
  TopPerformer,
} from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import { RollingNumber } from './RollingNumber';
import { PlayerHeadshot } from './PositionBadge';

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
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${cfg.cls}`}
    >
      <Icon className={`h-3.5 w-3.5 ${cfg.iconCls}`} />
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
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3.5">
        <div
          style={{ backgroundColor: `${side.color}12` }}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-zinc-200/60 p-2 dark:border-zinc-700/60 dark:bg-zinc-800/85"
        >
          <img
            src={side.logo}
            alt={side.nameCn}
            loading="lazy"
            className="h-full w-full object-contain"
          />
          {isLive && !spoilerMasked && isScoringSide && (
            <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`truncate text-base font-extrabold tracking-tight transition-colors sm:text-[17px] ${
                dimmed
                  ? 'text-zinc-500 dark:text-zinc-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {side.nameCn}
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
                className={`rounded-full p-1 transition active:scale-90 ${
                  isFavorite
                    ? 'text-amber-400'
                    : 'text-zinc-300 opacity-75 hover:text-amber-400 hover:opacity-100 dark:text-zinc-600 dark:hover:text-amber-400'
                }`}
              >
                <Star
                  className={`h-4 w-4 ${isFavorite ? 'fill-amber-400' : ''}`}
                />
              </button>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            <span className="font-semibold text-zinc-400 dark:text-zinc-500">
              {side.abbr}
            </span>
            {side.record && !spoilerMasked && (
              <>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span>{side.record}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {spoilerMasked ? (
          <span className="rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-black tracking-widest text-zinc-400 select-none dark:bg-zinc-800/90 dark:text-zinc-500">
            •••
          </span>
        ) : (
          <>
            <RollingNumber
              value={side.score}
              className={`text-[28px] font-black leading-none sm:text-[32px] ${
                dimmed
                  ? 'text-zinc-400 dark:text-zinc-500'
                  : 'text-zinc-950 dark:text-white'
              }`}
            />
            {isPost && (
              <span
                className={`h-5 w-1 rounded-full transition-colors ${
                  side.winner
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-transparent'
                }`}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StarPerformerPill({
  star,
  team,
  suffix = '分',
  onInspectPlayer,
}: {
  star: TopPerformer;
  team: TeamSide;
  suffix?: string;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}) {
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
          teamAbbr: team.abbr,
          teamNameCn: team.nameCn,
          teamColor: team.color,
        });
      }}
      title={clickable ? `查看 ${star.nameCn} 近10场状态走势` : undefined}
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border border-zinc-200/70 bg-zinc-50/90 py-1 pr-2.5 pl-1 text-xs transition dark:border-zinc-800 dark:bg-zinc-800/75 ${
        clickable
          ? 'cursor-pointer hover:border-zinc-300 hover:bg-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800'
          : ''
      }`}
    >
      <PlayerHeadshot
        src={star.headshot}
        nameCn={star.nameCn}
        teamColor={team.color}
        sizeClass="h-5 w-5"
      />
      <span className="truncate font-semibold text-zinc-700 dark:text-zinc-200">
        {star.nameCn}
      </span>
      <span className="font-extrabold text-zinc-950 tabular-nums dark:text-white">
        {star.value}
        {suffix}
      </span>
    </button>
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

  const awayStar = game.away.topPerformers.find((p) => p.category === 'points');
  const homeStar = game.home.topPerformers.find((p) => p.category === 'points');

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.988 }}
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
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 transition-all select-none hover:shadow-lg sm:rounded-3xl sm:p-5 dark:bg-zinc-900/95 ${
        isLive
          ? 'border-emerald-500/40 shadow-sm shadow-emerald-500/8 dark:border-emerald-500/35'
          : hasFav
          ? 'border-amber-400/60 shadow-xs dark:border-amber-500/40'
          : 'border-zinc-200/85 shadow-2xs hover:border-zinc-300/90 dark:border-zinc-800/95 dark:hover:border-zinc-700/90'
      }`}
    >
      {/* Subtle ambient team-color wash at top */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-[0.06] dark:opacity-[0.11]"
        style={{
          background: `linear-gradient(90deg, ${game.away.color} 0%, transparent 50%, ${game.home.color} 100%)`,
        }}
      />

      <div>
        {/* Header row: Status badge + Excitement badge + Replay CTA */}
        <div className="relative mb-2.5 flex items-center justify-between gap-2 sm:mb-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-emerald-700 tabular-nums sm:px-3 sm:py-1 dark:bg-emerald-400/16 dark:text-emerald-300">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {spoilerMasked ? '直播进行中' : game.statusText}
              </span>
            ) : (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums sm:py-1 ${
                  isPost
                    ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                    : 'bg-blue-500/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300'
                }`}
              >
                {spoilerMasked ? '已完赛' : game.statusText}
              </span>
            )}

            {game.excitement && <ExcitementBadge excitement={game.excitement} />}

            {countdownLabel && (
              <span className="inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
                {countdownLabel}
              </span>
            )}

            {game.isSimulated && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-amber-700 dark:text-amber-300">
                <Zap className="h-3 w-3 shrink-0" />
                演练流
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {(isPost || isLive) && onOpenReplay && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenReplay(game);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap transition active:scale-95 sm:py-1 ${
                  isLive
                    ? 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300'
                    : 'bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 dark:bg-amber-400/15 dark:text-amber-300'
                }`}
              >
                {isLive ? (
                  <>
                    <Radio className="h-3 w-3 shrink-0" />
                    <span>{spoilerMasked ? '无剧透直播' : '文字直播'}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 shrink-0 fill-current" />
                    <span>{spoilerMasked ? '0:0 回放' : '实况回放'}</span>
                  </>
                )}
              </button>
            )}

            <div className="flex items-center gap-0.5 text-xs font-semibold whitespace-nowrap text-zinc-400 transition-colors group-hover:text-zinc-800 dark:text-zinc-500 dark:group-hover:text-zinc-200">
              <span className={(isPost || isLive) && onOpenReplay ? 'hidden sm:inline' : ''}>
                {isPre ? '前瞻' : spoilerMasked ? '沉浸' : '统计'}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </div>
        </div>

        {/* Away & Home Score Rows */}
        <div className="relative divide-y divide-zinc-100/90 dark:divide-zinc-800/75">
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

        {/* Live Win Probability Bar */}
        {isLive && !spoilerMasked && typeof game.winProbHome === 'number' && (
          <div className="mt-3.5 space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
              <span>
                {game.away.nameCn} 胜率 {100 - game.winProbHome}%
              </span>
              <span>
                {game.home.nameCn} 胜率 {game.winProbHome}%
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <motion.div
                animate={{ width: `${100 - game.winProbHome}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                style={{ backgroundColor: game.away.color }}
                className="h-full opacity-90"
              />
              <motion.div
                animate={{ width: `${game.winProbHome}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                style={{ backgroundColor: game.home.color }}
                className="h-full opacity-90"
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer: Spoiler Shield OR Live Play Ticker OR Quarter Splits + Star Performers */}
      <div className="mt-3.5 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
        {spoilerMasked ? (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium text-zinc-500 dark:text-zinc-400">
              <EyeOff className="h-3.5 w-3.5 shrink-0 text-violet-500 dark:text-violet-400" />
              <span className="truncate">
                {game.excitement
                  ? game.excitement.reasonNoSpoiler
                  : '已隐藏比分与胜负结果'}
              </span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPeekRevealed(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-white"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>偷看比分</span>
            </button>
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
                className={`flex items-center gap-1.5 truncate text-[13px] ${
                  game.lastHighlight
                    ? 'font-bold text-amber-600 dark:text-amber-300'
                    : 'font-medium text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {game.lastHighlight ? (
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                )}
                <span className="truncate">{game.lastAction}</span>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : hasLinescores ? (
          <div className="space-y-2.5">
            {/* Quarter Splits Pill Grid */}
            <div className="flex items-center justify-between gap-2">
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:gap-1.5">
                {game.away.linescores.map((qAway, i) => {
                  const qHome = game.home.linescores[i] ?? 0;
                  return (
                    <div
                      key={i}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-zinc-50 px-1.5 py-0.5 text-[11px] whitespace-nowrap tabular-nums ring-1 ring-inset ring-zinc-200/65 sm:px-2 sm:py-1 sm:text-xs dark:bg-zinc-800/65 dark:ring-zinc-700/60"
                    >
                      <span className="text-[10.5px] font-bold text-zinc-400 sm:text-[11px] dark:text-zinc-500">
                        {i < 4 ? `Q${i + 1}` : `OT${i > 4 ? i - 3 : ''}`}
                      </span>
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        {qAway}-{qHome}
                      </span>
                    </div>
                  );
                })}
              </div>

              {noSpoiler && peekRevealed && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPeekRevealed(false);
                  }}
                  title="重新隐藏本场比分"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-violet-500/12 px-2 py-1 text-xs font-semibold text-violet-700 transition hover:bg-violet-500/20 dark:text-violet-300"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Standout Game Star Performers with Avatars */}
            {(awayStar || homeStar) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {awayStar && (
                  <StarPerformerPill
                    star={awayStar}
                    team={game.away}
                    onInspectPlayer={onInspectPlayer}
                  />
                )}
                {homeStar && (
                  <StarPerformerPill
                    star={homeStar}
                    team={game.home}
                    onInspectPlayer={onInspectPlayer}
                  />
                )}
              </div>
            )}
          </div>
        ) : awayStar && homeStar ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <StarPerformerPill
                star={awayStar}
                team={game.away}
                suffix=""
                onInspectPlayer={onInspectPlayer}
              />
              <StarPerformerPill
                star={homeStar}
                team={game.home}
                suffix=""
                onInspectPlayer={onInspectPlayer}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold text-zinc-400 transition group-hover:text-zinc-700 dark:group-hover:text-zinc-200">
              伤病 & 前瞻
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span className="truncate">{game.venue || '常规赛对决'}</span>
            <span className="font-semibold text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200">
              伤病 & 前瞻 →
            </span>
          </div>
        )}
      </div>
    </motion.article>
  );
}
