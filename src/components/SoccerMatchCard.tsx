import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Eye, EyeOff, Star, Zap } from 'lucide-react';
import type {
  NormalizedSoccerMatch,
  SoccerLeagueKey,
  SoccerTeamHubSeed,
  SoccerTeamSide,
} from '../types/soccer';
import type { FavoriteTeam } from '../types/user';
import { ExcitementBadge } from './GameCard';
import { RollingNumber } from './RollingNumber';
import { SOCCER_COMPETITION_PILL_CLS } from './SoccerLeagueStrip';

interface SoccerMatchCardProps {
  match: NormalizedSoccerMatch;
  noSpoiler?: boolean;
  onSelect: (match: NormalizedSoccerMatch) => void;
  isFavoriteTeam?: (teamId: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
}

function getKickoffCountdown(startTimeIso: string): string | null {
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

function FormDots({ form }: { form?: string }) {
  if (!form) return null;
  const chars = form
    .slice(-5)
    .split('')
    .filter((c) => c === 'W' || c === 'D' || c === 'L');
  if (chars.length === 0) return null;

  return (
    <div className="inline-flex items-center gap-0.5" title={`近期战绩: ${form}`}>
      {chars.map((c, idx) => (
        <span
          key={idx}
          className={`inline-flex h-4 w-4 items-center justify-center rounded-sm text-[10px] font-extrabold leading-none ${
            c === 'W'
              ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
              : c === 'L'
              ? 'bg-rose-500/14 text-rose-600 dark:bg-rose-400/18 dark:text-rose-300'
              : 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
          }`}
        >
          {c === 'W' ? '胜' : c === 'L' ? '负' : '平'}
        </span>
      ))}
    </div>
  );
}

function ClubRow({
  side,
  roleLabel,
  isLive,
  isPost,
  isDraw,
  spoilerMasked,
  isGoalPulse,
  isFavorite,
  onToggleFavorite,
  onInspectTeam,
}: {
  side: SoccerTeamSide;
  roleLabel: '主' | '客';
  isLive: boolean;
  isPost: boolean;
  isDraw: boolean;
  spoilerMasked: boolean;
  isGoalPulse: boolean;
  isFavorite: boolean;
  onToggleFavorite?: () => void;
  onInspectTeam?: () => void;
}) {
  const dimmed = !spoilerMasked && isPost && !isDraw && !side.winner;

  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <div
          onClick={(e) => {
            if (!onInspectTeam) return;
            e.stopPropagation();
            onInspectTeam();
          }}
          title={onInspectTeam ? `查看 ${side.fullNameCn} 俱乐部赛程与阵容` : undefined}
          style={{ backgroundColor: `${side.color}12` }}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border p-2 transition-all duration-300 dark:bg-zinc-800/85 ${
            isGoalPulse && !spoilerMasked
              ? 'border-amber-400/80 ring-2 ring-amber-400/35'
              : 'border-zinc-200/60 dark:border-zinc-700/60'
          } ${
            onInspectTeam
              ? 'hover:scale-105 hover:ring-2 hover:ring-zinc-300 dark:hover:ring-zinc-600'
              : ''
          }`}
        >
          {side.logo ? (
            <img
              src={side.logo}
              alt={side.nameCn}
              loading="lazy"
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs font-extrabold text-zinc-500">{side.abbr}</span>
          )}
          {isGoalPulse && !spoilerMasked && (
            <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-85" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500 ring-2 ring-white dark:ring-zinc-900" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`truncate text-base font-extrabold tracking-tight sm:text-[17px] ${
                dimmed
                  ? 'text-zinc-500 dark:text-zinc-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {side.nameCn}
            </span>

            {/* Red Cards Indicator */}
            {!spoilerMasked && side.redCards > 0 && (
              <span
                title={`${side.redCards} 张红牌`}
                className="inline-flex h-4 min-w-3 items-center justify-center rounded-[3px] bg-rose-600 px-1 text-[10px] font-black text-white shadow-2xs"
              >
                {side.redCards > 1 ? side.redCards : ''}
              </span>
            )}

            {onToggleFavorite && side.id && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                }}
                aria-label={isFavorite ? `取消关注${side.nameCn}` : `关注${side.nameCn}`}
                title={isFavorite ? `已关注 ${side.nameCn}（点击取消）` : `关注 ${side.nameCn}`}
                className={`shrink-0 rounded-full p-1 transition active:scale-90 ${
                  isFavorite
                    ? 'text-amber-400'
                    : 'text-zinc-300 opacity-75 hover:text-amber-400 hover:opacity-100 dark:text-zinc-600 dark:hover:text-amber-400'
                }`}
              >
                <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-400' : ''}`} />
              </button>
            )}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            <span className="rounded-sm bg-zinc-100 px-1 py-0.2 text-[10px] font-bold text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
              {roleLabel}
            </span>
            {!spoilerMasked && side.record ? (
              <span>{side.record}</span>
            ) : (
              <span className="truncate text-zinc-400 dark:text-zinc-500">
                {side.nameEn}
              </span>
            )}
            {!isLive && !isPost && side.form && <FormDots form={side.form} />}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {spoilerMasked ? (
          <span className="rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-black tracking-widest text-zinc-400 select-none dark:bg-zinc-800/90 dark:text-zinc-500">
            •••
          </span>
        ) : (
          <>
            {side.shootoutScore !== null && side.shootoutScore !== undefined && (
              <span className="rounded-md bg-amber-500/14 px-1.5 py-0.5 text-xs font-bold text-amber-700 tabular-nums dark:bg-amber-400/18 dark:text-amber-300">
                ({side.shootoutScore})
              </span>
            )}
            <RollingNumber
              value={side.score}
              variant={isGoalPulse ? 'three' : 'auto'}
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
                    : isDraw
                    ? 'bg-zinc-300 dark:bg-zinc-700'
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

export function SoccerMatchCard({
  match,
  noSpoiler = false,
  onSelect,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectTeam,
}: SoccerMatchCardProps) {
  const isLive = match.state === 'in';
  const isPost = match.state === 'post';
  const isPre = match.state === 'pre';
  const [peekRevealed, setPeekRevealed] = useState(false);

  useEffect(() => {
    setPeekRevealed(false);
  }, [noSpoiler, match.id]);

  const spoilerMasked = Boolean(noSpoiler && !peekRevealed && (isLive || isPost));
  const homeFav = Boolean(match.home.id && isFavoriteTeam?.(match.home.id));
  const awayFav = Boolean(match.away.id && isFavoriteTeam?.(match.away.id));
  const hasFav = homeFav || awayFav;
  const isDraw =
    isPost &&
    match.home.score !== null &&
    match.away.score !== null &&
    match.home.score === match.away.score &&
    !match.home.winner &&
    !match.away.winner;

  const countdown = isPre ? getKickoffCountdown(match.startTimeIso) : null;

  // Goal celebration burst when live score increments
  const prevScoreRef = useRef<{ id: string; h: number | null; a: number | null }>({
    id: match.id,
    h: match.home.score,
    a: match.away.score,
  });
  const [goalBurst, setGoalBurst] = useState<{
    side: 'home' | 'away';
    nonce: number;
  } | null>(null);

  useEffect(() => {
    const prev = prevScoreRef.current;
    if (prev.id !== match.id) {
      prevScoreRef.current = {
        id: match.id,
        h: match.home.score,
        a: match.away.score,
      };
      setGoalBurst(null);
      return;
    }

    const hDiff =
      match.home.score !== null && prev.h !== null ? match.home.score - prev.h : 0;
    const aDiff =
      match.away.score !== null && prev.a !== null ? match.away.score - prev.a : 0;

    prevScoreRef.current = {
      id: match.id,
      h: match.home.score,
      a: match.away.score,
    };

    if (!isLive || spoilerMasked || (hDiff <= 0 && aDiff <= 0)) return;
    const side: 'home' | 'away' = hDiff >= aDiff ? 'home' : 'away';
    const nonce = Date.now() + Math.random();
    setGoalBurst({ side, nonce });
    const timer = window.setTimeout(() => {
      setGoalBurst((cur) => (cur?.nonce === nonce ? null : cur));
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [match.id, match.home.score, match.away.score, isLive, spoilerMasked]);

  const borderCls = !isLive
    ? hasFav
      ? 'border-amber-400/60 shadow-xs dark:border-amber-500/40'
      : 'border-zinc-200/85 shadow-2xs hover:border-zinc-300/90 dark:border-zinc-800/95 dark:hover:border-zinc-700/90'
    : goalBurst
    ? 'border-amber-400/90 ring-2 ring-amber-400/35 shadow-lg shadow-amber-500/16 dark:border-amber-400/75'
    : 'border-emerald-500/40 shadow-sm shadow-emerald-500/8 dark:border-emerald-500/35';

  const pillCls =
    SOCCER_COMPETITION_PILL_CLS[match.leagueKey] || SOCCER_COMPETITION_PILL_CLS.other;

  const inspectSeed = (side: SoccerTeamSide): SoccerTeamHubSeed => ({
    id: side.id,
    nameCn: side.fullNameCn,
    logo: side.logo,
    color: side.color,
    leagueKey: match.leagueKey !== 'other' ? (match.leagueKey as SoccerLeagueKey) : undefined,
  });

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.988 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      onClick={() => onSelect(match)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(match);
        }
      }}
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 transition-all duration-300 select-none hover:shadow-lg sm:rounded-3xl sm:p-5 dark:bg-zinc-900/95 ${borderCls}`}
    >
      {/* Subtle full-card club color wash */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.055] dark:opacity-[0.11]"
        style={{
          background: `linear-gradient(90deg, ${match.home.color} 0%, transparent 50%, ${match.away.color} 100%)`,
        }}
      />

      {/* GOAL! Shimmer Sweep FX */}
      <AnimatePresence>
        {goalBurst && (
          <motion.div
            key={`goal-fx-${goalBurst.nonce}`}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/12 via-emerald-500/8 to-amber-500/10 dark:from-amber-400/16 dark:via-emerald-400/12 dark:to-amber-400/14" />
            <motion.div
              initial={{ x: '-130%', opacity: 0.95 }}
              animate={{ x: '230%', opacity: 0 }}
              transition={{ duration: 0.95, ease: 'easeInOut' }}
              className="absolute inset-y-0 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-amber-300/45 to-transparent dark:via-amber-300/30"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        {/* Header Meta Row */}
        <div className="relative mb-2.5 flex items-center justify-between gap-1.5 sm:mb-3">
          <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
            <span
              className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-extrabold whitespace-nowrap ${pillCls}`}
            >
              {match.leagueShortCn}
            </span>

            {isLive ? (
              <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 text-xs font-bold whitespace-nowrap text-emerald-700 tabular-nums dark:bg-emerald-400/16 dark:text-emerald-300">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {spoilerMasked ? '直播中' : match.statusText}
              </span>
            ) : (
              <span
                className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap tabular-nums ${
                  isPost
                    ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                    : 'bg-blue-500/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300'
                }`}
              >
                {spoilerMasked ? '已完赛' : match.statusText}
              </span>
            )}

            {match.excitement && (
              <ExcitementBadge excitement={match.excitement} compact />
            )}

            {match.stageNoteCn && !match.excitement && (
              <span className="truncate text-xs font-semibold text-zinc-400 dark:text-zinc-500">
                {match.stageNoteCn}
              </span>
            )}

            {countdown && (
              <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-zinc-100 px-2 text-xs font-semibold whitespace-nowrap text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
                {countdown}
              </span>
            )}

            {match.isSimulated && (
              <span className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-full bg-amber-500/12 px-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Zap className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">演练</span>
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1 text-xs font-semibold whitespace-nowrap text-zinc-400 transition-colors group-hover:text-zinc-800 dark:text-zinc-500 dark:group-hover:text-zinc-200">
            <span>{isPre ? '前瞻' : spoilerMasked ? '详情' : '战报'}</span>
            <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>

        {/* Home & Away Club Rows (Football standard: Home top, Away bottom) */}
        <div className="relative divide-y divide-zinc-200/55 dark:divide-zinc-800/75">
          <ClubRow
            side={match.home}
            roleLabel="主"
            isLive={isLive}
            isPost={isPost}
            isDraw={isDraw}
            spoilerMasked={spoilerMasked}
            isGoalPulse={
              goalBurst?.side === 'home' || (isLive && match.scoringSide === 'home')
            }
            isFavorite={homeFav}
            onInspectTeam={
              onInspectTeam && match.home.id
                ? () => onInspectTeam(inspectSeed(match.home))
                : undefined
            }
            onToggleFavorite={
              onToggleFavorite && match.home.id
                ? () =>
                    onToggleFavorite({
                      sport: 'soccer',
                      teamKey: match.home.id,
                      teamName: match.home.nameCn,
                      teamLogo: match.home.logo,
                    })
                : undefined
            }
          />
          <ClubRow
            side={match.away}
            roleLabel="客"
            isLive={isLive}
            isPost={isPost}
            isDraw={isDraw}
            spoilerMasked={spoilerMasked}
            isGoalPulse={
              goalBurst?.side === 'away' || (isLive && match.scoringSide === 'away')
            }
            isFavorite={awayFav}
            onInspectTeam={
              onInspectTeam && match.away.id
                ? () => onInspectTeam(inspectSeed(match.away))
                : undefined
            }
            onToggleFavorite={
              onToggleFavorite && match.away.id
                ? () =>
                    onToggleFavorite({
                      sport: 'soccer',
                      teamKey: match.away.id,
                      teamName: match.away.nameCn,
                      teamLogo: match.away.logo,
                    })
                : undefined
            }
          />
        </div>
      </div>

      {/* Footer Strip: Anti-Spoiler Shield / Live Action & Possession / Goal Scorers / Venue */}
      <div className="relative mt-3 border-t border-zinc-100 pt-2.5 text-xs dark:border-zinc-800/80">
        {noSpoiler && (isLive || isPost) ? (
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium text-zinc-500 dark:text-zinc-400">
              {match.excitement?.reasonNoSpoiler || '比分与进球事件已隐藏保护'}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPeekRevealed((v) => !v);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              {peekRevealed ? (
                <>
                  <EyeOff className="h-3 w-3" />
                  <span>重新隐藏</span>
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" />
                  <span>偷看比分</span>
                </>
              )}
            </button>
          </div>
        ) : isLive && match.liveStats ? (
          <div className="space-y-1.5">
            {match.lastAction && (
              <div className="truncate font-bold text-emerald-700 dark:text-emerald-300">
                {match.lastAction}
              </div>
            )}
            <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
              <span>控球 {match.liveStats.homePossession}%</span>
              <span>
                射门 {match.liveStats.homeShots}({match.liveStats.homeShotsOnTarget}) :{' '}
                {match.liveStats.awayShots}({match.liveStats.awayShotsOnTarget})
              </span>
              <span>{match.liveStats.awayPossession}% 控球</span>
            </div>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                style={{
                  width: `${match.liveStats.homePossession}%`,
                  backgroundColor: match.home.color,
                }}
                className="h-full transition-all duration-500"
              />
              <div
                style={{
                  width: `${match.liveStats.awayPossession}%`,
                  backgroundColor: match.away.color,
                }}
                className="h-full opacity-80 transition-all duration-500"
              />
            </div>
          </div>
        ) : (isPost || isLive) && match.goals.length > 0 ? (
          <div className="flex items-center justify-between gap-2 text-zinc-500 dark:text-zinc-400">
            <div className="min-w-0 truncate">
              <span className="mr-1">⚽</span>
              {match.goals.slice(0, 4).map((g, i) => (
                <span key={`${g.minute}-${i}`} className="font-medium">
                  {i > 0 ? ' · ' : ''}
                  <span className="text-zinc-700 dark:text-zinc-200">
                    {g.playerNameCn}
                  </span>{' '}
                  <span className="tabular-nums text-zinc-400">
                    {g.minute}
                    {g.isPenalty ? '(点)' : g.isOwnGoal ? '(乌)' : ''}
                  </span>
                </span>
              ))}
              {match.goals.length > 4 && (
                <span className="ml-1 text-zinc-400">等{match.goals.length}球</span>
              )}
            </div>
            {match.halftimeScore && (
              <span className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                半场 {match.halftimeScore}
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-zinc-400 dark:text-zinc-500">
            <span className="truncate">
              {match.venue || `${match.leagueNameCn}焦点对决`}
            </span>
            {match.halftimeScore && (
              <span className="shrink-0 tabular-nums">半场 {match.halftimeScore}</span>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}
