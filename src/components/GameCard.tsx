import { useEffect, useMemo, useRef, useState } from 'react';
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
  NbaHighlightKind,
  NbaTeamHubSeed,
  NormalizedGame,
  PlayerCardSeed,
  TeamSide,
  TopPerformer,
} from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import { RollingNumber, type ScoreFlashVariant } from './RollingNumber';
import { PlayerHeadshot } from './PositionBadge';

interface GameCardProps {
  game: NormalizedGame;
  noSpoiler?: boolean;
  onSelect: (game: NormalizedGame) => void;
  onOpenReplay?: (game: NormalizedGame) => void;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
}

export function ExcitementBadge({
  excitement,
  showScore = false,
  compact = false,
}: {
  excitement?: GameExcitement;
  showScore?: boolean;
  compact?: boolean;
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
      className={`inline-flex shrink-0 items-center whitespace-nowrap font-bold tabular-nums ${
        compact
          ? 'h-6 gap-1 rounded-full px-2 text-xs'
          : 'gap-1 rounded-full px-2.5 py-0.5 text-xs'
      } ${cfg.cls}`}
    >
      <Icon className={`${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} shrink-0 ${cfg.iconCls}`} />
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

type LiveActionKind = 'ft' | 'two' | 'dunk' | 'three' | 'deep_three' | 'neutral';

interface LiveActionMeta {
  pts: 0 | 1 | 2 | 3;
  kind: LiveActionKind;
  badgeLabel?: string;
  cleanText: string;
}

function resolveLiveActionMeta(
  lastAction?: string,
  lastHighlight?: NbaHighlightKind
): LiveActionMeta {
  if (!lastAction) {
    return { pts: 0, kind: 'neutral', cleanText: '' };
  }
  const m = lastAction.match(/\s*\+([123])\s*$/);
  const pts = (m ? Number(m[1]) : 0) as 0 | 1 | 2 | 3;
  const cleanText = m ? lastAction.slice(0, m.index).trim() : lastAction;

  if (pts === 3 || lastHighlight === 'three' || lastHighlight === 'deep_three') {
    const isDeep = lastHighlight === 'deep_three' || /超远/.test(lastAction);
    const isClutch = lastHighlight === 'clutch';
    return {
      pts: 3,
      kind: isDeep ? 'deep_three' : 'three',
      badgeLabel: isDeep ? '超远三分 +3' : isClutch ? '关键三分 +3' : '三分 +3',
      cleanText,
    };
  }

  if (pts === 2) {
    const isDunk =
      lastHighlight === 'dunk' || /暴扣|扣篮|劈扣|空接/.test(lastAction);
    const isClutch = lastHighlight === 'clutch';
    return {
      pts: 2,
      kind: isDunk ? 'dunk' : 'two',
      badgeLabel: isDunk ? '暴扣 +2' : isClutch ? '关键 +2' : '两分 +2',
      cleanText,
    };
  }

  if (pts === 1) {
    return {
      pts: 1,
      kind: 'ft',
      badgeLabel: '罚球 +1',
      cleanText,
    };
  }

  return { pts: 0, kind: 'neutral', cleanText: lastAction };
}

function TeamRow({
  side,
  isLive,
  isPost,
  spoilerMasked,
  isScoringSide,
  scoringKind = 'two',
  scoreVariant = 'auto',
  isFavorite,
  onToggleFavorite,
  onInspectTeam,
}: {
  side: TeamSide;
  isLive: boolean;
  isPost: boolean;
  spoilerMasked: boolean;
  isScoringSide: boolean;
  scoringKind?: LiveActionKind;
  scoreVariant?: ScoreFlashVariant;
  isFavorite: boolean;
  onToggleFavorite?: () => void;
  onInspectTeam?: () => void;
}) {
  const dimmed = !spoilerMasked && isPost && !side.winner;

  const activeLiveScore = isLive && !spoilerMasked && isScoringSide;
  const isThreeSide =
    activeLiveScore && (scoringKind === 'three' || scoringKind === 'deep_three');
  const isDeepThreeSide = activeLiveScore && scoringKind === 'deep_three';
  const isDunkSide = activeLiveScore && scoringKind === 'dunk';
  const isFtSide = activeLiveScore && scoringKind === 'ft';

  const logoRingCls = isDeepThreeSide
    ? 'border-fuchsia-400/75 ring-2 ring-fuchsia-400/35 dark:border-fuchsia-400/70'
    : isThreeSide
    ? 'border-amber-400/80 ring-2 ring-amber-400/35 dark:border-amber-400/70'
    : isDunkSide
    ? 'border-orange-400/75 ring-2 ring-orange-400/30 dark:border-orange-400/65'
    : 'border-zinc-200/60 dark:border-zinc-700/60';

  const dotPingCls = isDeepThreeSide
    ? 'bg-fuchsia-400'
    : isThreeSide
    ? 'bg-amber-400'
    : isDunkSide
    ? 'bg-orange-400'
    : isFtSide
    ? 'bg-sky-400'
    : 'bg-emerald-400';

  const dotCoreCls = isDeepThreeSide
    ? 'bg-fuchsia-500'
    : isThreeSide
    ? 'bg-amber-500'
    : isDunkSide
    ? 'bg-orange-500'
    : isFtSide
    ? 'bg-sky-500'
    : 'bg-emerald-500';

  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3.5">
        <div
          onClick={(e) => {
            if (!onInspectTeam) return;
            e.stopPropagation();
            onInspectTeam();
          }}
          title={onInspectTeam ? `查看 ${side.fullNameCn} 球队主页与赛程` : undefined}
          style={{ backgroundColor: `${side.color}12` }}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border p-2 transition-all duration-300 dark:bg-zinc-800/85 ${logoRingCls} ${
            onInspectTeam ? 'hover:scale-105 hover:ring-2 hover:ring-zinc-300 dark:hover:ring-zinc-600' : ''
          }`}
        >
          <img
            src={side.logo}
            alt={side.nameCn}
            loading="lazy"
            className="h-full w-full object-contain"
          />
          {activeLiveScore && (
            <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-85 ${dotPingCls}`}
              />
              <span
                className={`relative inline-flex h-3 w-3 rounded-full ring-2 ring-white dark:ring-zinc-900 ${dotCoreCls}`}
              />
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
                className={`shrink-0 rounded-full p-1 transition active:scale-90 ${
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

      <div className="flex shrink-0 items-center gap-2.5">
        {spoilerMasked ? (
          <span className="rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-black tracking-widest text-zinc-400 select-none dark:bg-zinc-800/90 dark:text-zinc-500">
            •••
          </span>
        ) : (
          <>
            <RollingNumber
              value={side.score}
              variant={scoreVariant}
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
      title={clickable ? `查看 ${star.nameCn} 近10场状态走势` : star.nameCn}
      className={`inline-flex max-w-[calc(50%-3px)] min-w-0 items-center gap-1.5 rounded-full border border-zinc-200/75 bg-white/80 py-1 pr-2.5 pl-1 text-xs transition dark:border-zinc-700/80 dark:bg-zinc-800/80 ${
        clickable
          ? 'cursor-pointer hover:border-zinc-300 hover:bg-white dark:hover:border-zinc-600 dark:hover:bg-zinc-800'
          : ''
      }`}
    >
      <PlayerHeadshot
        src={star.headshot}
        nameCn={star.nameCn}
        teamColor={team.color}
        sizeClass="h-5 w-5"
      />
      <span className="max-w-[4.75rem] min-w-0 truncate font-semibold text-zinc-700 sm:max-w-[5.5rem] dark:text-zinc-200">
        {star.nameCn}
      </span>
      <span className="shrink-0 font-extrabold whitespace-nowrap text-zinc-950 tabular-nums dark:text-white">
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
  onInspectTeam,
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

  const rawActionMeta = useMemo(
    () => resolveLiveActionMeta(game.lastAction, game.lastHighlight),
    [game.lastAction, game.lastHighlight]
  );

  // Transient card-wide celebration burst + reliable scoring-side tracking driven by real score deltas
  const prevScoreSnapRef = useRef<{
    id: string;
    away: number | null;
    home: number | null;
    lastAction?: string;
  }>({
    id: game.id,
    away: game.away.score,
    home: game.home.score,
    lastAction: game.lastAction,
  });
  const [cardBurst, setCardBurst] = useState<{
    kind: Exclude<LiveActionKind, 'neutral'>;
    side: 'away' | 'home';
    nonce: number;
  } | null>(null);
  const [recentScorePulse, setRecentScorePulse] = useState<{
    id: string;
    side: 'away' | 'home';
    kind: Exclude<LiveActionKind, 'neutral'>;
    nonce: number;
  } | null>(null);
  const [stalePlayGuard, setStalePlayGuard] = useState<{
    id: string;
    staleAction: string;
    side: 'away' | 'home';
    pts: 1 | 2 | 3;
  } | null>(null);

  useEffect(() => {
    const prev = prevScoreSnapRef.current;
    if (prev.id !== game.id) {
      prevScoreSnapRef.current = {
        id: game.id,
        away: game.away.score,
        home: game.home.score,
        lastAction: game.lastAction,
      };
      setCardBurst(null);
      setRecentScorePulse(null);
      setStalePlayGuard(null);
      return;
    }

    const awayDiff =
      game.away.score !== null && prev.away !== null
        ? game.away.score - prev.away
        : 0;
    const homeDiff =
      game.home.score !== null && prev.home !== null
        ? game.home.score - prev.home
        : 0;
    const actionUnchanged = (game.lastAction ?? '') === (prev.lastAction ?? '');

    prevScoreSnapRef.current = {
      id: game.id,
      away: game.away.score,
      home: game.home.score,
      lastAction: game.lastAction,
    };

    if (!isLive || spoilerMasked || (awayDiff <= 0 && homeDiff <= 0)) {
      return;
    }

    const onlyAwayScored = awayDiff > 0 && homeDiff <= 0;
    const onlyHomeScored = homeDiff > 0 && awayDiff <= 0;
    const side: 'away' | 'home' = onlyAwayScored
      ? 'away'
      : onlyHomeScored
      ? 'home'
      : homeDiff >= awayDiff
      ? 'home'
      : 'away';
    const pts = side === 'away' ? awayDiff : homeDiff;

    const wrongTeamScoring =
      (onlyAwayScored && game.scoringSide === 'home') ||
      (onlyHomeScored && game.scoringSide === 'away');
    const isStalePlay =
      wrongTeamScoring || (actionUnchanged && game.scoringSide !== side);

    // Only borrow special shot flavor (dunk / deep_three) when situation.lastPlay belongs to this exact score
    const syncedPlayFlavor =
      !isStalePlay && !actionUnchanged && game.scoringSide === side;

    const kind: Exclude<LiveActionKind, 'neutral'> =
      pts >= 3
        ? syncedPlayFlavor && rawActionMeta.kind === 'deep_three'
          ? 'deep_three'
          : 'three'
        : pts === 2
        ? syncedPlayFlavor && rawActionMeta.kind === 'dunk'
          ? 'dunk'
          : 'two'
        : 'ft';

    if (isStalePlay) {
      setStalePlayGuard({
        id: game.id,
        staleAction: game.lastAction ?? '',
        side,
        pts: (pts >= 3 ? 3 : pts === 2 ? 2 : 1) as 1 | 2 | 3,
      });
    } else {
      setStalePlayGuard(null);
    }

    const nextNonce = Date.now() + Math.random();
    setCardBurst({ kind, side, nonce: nextNonce });
    setRecentScorePulse({ id: game.id, side, kind, nonce: nextNonce });

    const burstHoldMs =
      kind === 'three' || kind === 'deep_three' ? 1750 : kind === 'dunk' ? 1300 : 950;
    const pulseHoldMs = 4500;

    const burstTimer = window.setTimeout(() => {
      setCardBurst((cur) => (cur?.nonce === nextNonce ? null : cur));
    }, burstHoldMs);
    const pulseTimer = window.setTimeout(() => {
      setRecentScorePulse((cur) => (cur?.nonce === nextNonce ? null : cur));
    }, pulseHoldMs);

    return () => {
      window.clearTimeout(burstTimer);
      window.clearTimeout(pulseTimer);
    };
  }, [
    game.id,
    game.away.score,
    game.home.score,
    game.lastAction,
    game.scoringSide,
    isLive,
    spoilerMasked,
    rawActionMeta.kind,
  ]);

  const guardActive =
    isLive &&
    stalePlayGuard !== null &&
    stalePlayGuard.id === game.id &&
    (game.lastAction ?? '') === stalePlayGuard.staleAction;

  const activePulse =
    isLive && recentScorePulse !== null && recentScorePulse.id === game.id
      ? recentScorePulse
      : null;

  const effectiveLastAction = useMemo(() => {
    if (!guardActive || !stalePlayGuard) return game.lastAction;
    const team = stalePlayGuard.side === 'away' ? game.away : game.home;
    return stalePlayGuard.pts === 3
      ? `${team.nameCn} 外线三分命中 +3`
      : stalePlayGuard.pts === 2
      ? `${team.nameCn} 运动战得分 +2`
      : `${team.nameCn} 罚球得分 +1`;
  }, [guardActive, stalePlayGuard, game.lastAction, game.away, game.home]);

  const actionMeta = useMemo(
    () =>
      guardActive && stalePlayGuard
        ? resolveLiveActionMeta(
            effectiveLastAction,
            stalePlayGuard.pts === 3 ? 'three' : undefined
          )
        : rawActionMeta,
    [guardActive, stalePlayGuard, effectiveLastAction, rawActionMeta]
  );

  const effectiveScoringSide: 'away' | 'home' | undefined = guardActive
    ? stalePlayGuard?.side
    : activePulse?.side ?? game.scoringSide;

  const burstThree =
    cardBurst?.kind === 'three' || cardBurst?.kind === 'deep_three';
  const burstDeepThree = cardBurst?.kind === 'deep_three';
  const burstDunk = cardBurst?.kind === 'dunk';

  const liveBorderCls = !isLive
    ? hasFav
      ? 'border-amber-400/60 shadow-xs dark:border-amber-500/40'
      : 'border-zinc-200/85 shadow-2xs hover:border-zinc-300/90 dark:border-zinc-800/95 dark:hover:border-zinc-700/90'
    : burstDeepThree
    ? 'border-fuchsia-400/85 ring-2 ring-fuchsia-400/30 shadow-lg shadow-fuchsia-500/14 dark:border-fuchsia-400/75'
    : burstThree
    ? 'border-amber-400/90 ring-2 ring-amber-400/35 shadow-lg shadow-amber-500/16 dark:border-amber-400/75'
    : burstDunk
    ? 'border-orange-400/85 ring-1 ring-orange-400/30 shadow-md shadow-orange-500/12 dark:border-orange-400/70'
    : cardBurst?.kind === 'two'
    ? 'border-emerald-500/75 shadow-md shadow-emerald-500/12 dark:border-emerald-400/65'
    : cardBurst?.kind === 'ft'
    ? 'border-sky-400/70 shadow-sm shadow-sky-500/10 dark:border-sky-400/60'
    : 'border-emerald-500/40 shadow-sm shadow-emerald-500/8 dark:border-emerald-500/35';

  const scoringKindForSide = (sideKey: 'away' | 'home'): LiveActionKind => {
    if (guardActive && stalePlayGuard?.side === sideKey) {
      return actionMeta.kind;
    }
    if (activePulse?.side === sideKey && game.scoringSide !== sideKey) {
      return activePulse.kind;
    }
    return actionMeta.kind;
  };

  const scoreVariantForSide = (sideKey: 'away' | 'home'): ScoreFlashVariant => {
    if (guardActive) return 'auto';
    if (activePulse?.side === sideKey) return activePulse.kind;
    if (game.scoringSide !== sideKey) return 'auto';
    if (actionMeta.kind === 'neutral') return 'auto';
    return actionMeta.kind;
  };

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
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 transition-all duration-300 select-none hover:shadow-lg sm:rounded-3xl sm:p-5 dark:bg-zinc-900/95 ${liveBorderCls}`}
    >
      {/* Subtle full-card ambient team-color wash */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.055] dark:opacity-[0.11]"
        style={{
          background: `linear-gradient(90deg, ${game.away.color} 0%, transparent 50%, ${game.home.color} 100%)`,
        }}
      />

      {/* 3-Pointer & Dunk Card-Wide Broadcast Shimmer Sweep */}
      <AnimatePresence>
        {(burstThree || burstDunk) && cardBurst && (
          <motion.div
            key={`card-fx-${cardBurst.nonce}`}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            {burstThree && (
              <div
                className={`absolute inset-0 ${
                  burstDeepThree
                    ? 'bg-gradient-to-br from-violet-500/8 via-fuchsia-500/6 to-amber-500/10 dark:from-violet-400/14 dark:via-fuchsia-400/10 dark:to-amber-400/14'
                    : 'bg-gradient-to-br from-amber-500/10 via-orange-500/6 to-rose-500/10 dark:from-amber-400/14 dark:via-orange-400/10 dark:to-rose-400/12'
                }`}
              />
            )}
            <motion.div
              initial={{ x: '-130%', opacity: 0.9 }}
              animate={{ x: '230%', opacity: 0 }}
              transition={{ duration: burstThree ? 0.92 : 0.65, ease: 'easeInOut' }}
              className={`absolute inset-y-0 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent to-transparent ${
                burstDeepThree
                  ? 'via-fuchsia-300/35 dark:via-fuchsia-300/25'
                  : burstThree
                  ? 'via-amber-300/40 dark:via-amber-300/28'
                  : 'via-orange-300/30 dark:via-orange-300/22'
              }`}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        {/* Header row: Status badge + Excitement badge + Replay CTA (always single-line) */}
        <div className="relative mb-2.5 flex items-center justify-between gap-1.5 sm:mb-3">
          <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
            {isLive ? (
              <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 text-xs font-bold whitespace-nowrap text-emerald-700 tabular-nums dark:bg-emerald-400/16 dark:text-emerald-300">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {spoilerMasked ? '直播中' : game.statusText}
              </span>
            ) : (
              <span
                className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap tabular-nums ${
                  isPost
                    ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                    : 'bg-blue-500/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300'
                }`}
              >
                {spoilerMasked ? '已完赛' : game.statusText}
              </span>
            )}

            {game.excitement && <ExcitementBadge excitement={game.excitement} compact />}

            {game.tournamentNote && (
              <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-amber-500/14 px-2 text-xs font-bold whitespace-nowrap text-amber-700 ring-1 ring-amber-500/25 dark:bg-amber-400/16 dark:text-amber-300">
                {game.tournamentNote.replace(/\s*·.*$/, '')}
              </span>
            )}

            {countdownLabel && (
              <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-zinc-100 px-2.5 text-xs font-semibold whitespace-nowrap text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
                {countdownLabel}
              </span>
            )}

            {game.isSimulated && (
              <span
                title="演练流"
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-amber-500/12 px-2 text-xs font-semibold whitespace-nowrap text-amber-700 dark:text-amber-300"
              >
                <Zap className="h-3 w-3 shrink-0" />
                <span className={game.excitement ? 'hidden sm:inline' : ''}>演练</span>
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {(isPost || isLive) && onOpenReplay && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenReplay(game);
                }}
                className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                  isLive
                    ? 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300'
                    : 'bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 dark:bg-amber-400/15 dark:text-amber-300'
                }`}
              >
                {isLive ? (
                  <>
                    <Radio className="h-3 w-3 shrink-0" />
                    <span>{spoilerMasked ? '沉浸直播' : '文字直播'}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 shrink-0 fill-current" />
                    <span>{spoilerMasked ? '0:0 回放' : '实况回放'}</span>
                  </>
                )}
              </button>
            )}

            <div
              title={isPre ? '查看赛前前瞻' : '查看技术统计'}
              className="flex items-center gap-0.5 text-xs font-semibold whitespace-nowrap text-zinc-400 transition-colors group-hover:text-zinc-800 dark:text-zinc-500 dark:group-hover:text-zinc-200"
            >
              {!(isPost || isLive) || !onOpenReplay ? (
                <span>{isPre ? '前瞻' : spoilerMasked ? '沉浸' : '统计'}</span>
              ) : null}
              <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </div>
        </div>

        {/* Away & Home Score Rows */}
        <div className="relative divide-y divide-zinc-200/55 dark:divide-zinc-800/75">
          <TeamRow
            side={game.away}
            isLive={isLive}
            isPost={isPost}
            spoilerMasked={spoilerMasked}
            isScoringSide={effectiveScoringSide === 'away'}
            scoringKind={scoringKindForSide('away')}
            scoreVariant={scoreVariantForSide('away')}
            isFavorite={awayFav}
            onInspectTeam={
              onInspectTeam
                ? () =>
                    onInspectTeam({
                      id: game.away.id,
                      abbr: game.away.abbr,
                      nameCn: game.away.fullNameCn,
                      logo: game.away.logo,
                      color: game.away.color,
                    })
                : undefined
            }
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
            isScoringSide={effectiveScoringSide === 'home'}
            scoringKind={scoringKindForSide('home')}
            scoreVariant={scoreVariantForSide('home')}
            isFavorite={homeFav}
            onInspectTeam={
              onInspectTeam
                ? () =>
                    onInspectTeam({
                      id: game.home.id,
                      abbr: game.home.abbr,
                      nameCn: game.home.fullNameCn,
                      logo: game.home.logo,
                      color: game.home.color,
                    })
                : undefined
            }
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
            <div className="flex justify-between gap-2 text-xs font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
              <span className="truncate">
                {game.away.nameCn} 胜率 {100 - game.winProbHome}%
              </span>
              <span className="truncate">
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
      <div className="relative mt-3.5 border-t border-zinc-200/60 pt-3 dark:border-zinc-800/80">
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
        ) : isLive && effectiveLastAction ? (
          <div className="h-7 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={effectiveLastAction}
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                className={`flex h-7 items-center gap-1.5 rounded-xl px-2 text-xs transition-colors ${
                  actionMeta.kind === 'deep_three'
                    ? 'bg-gradient-to-r from-violet-500/15 via-fuchsia-500/11 to-amber-500/14 font-bold text-fuchsia-950 ring-1 ring-inset ring-fuchsia-400/40 dark:from-violet-400/20 dark:via-fuchsia-400/15 dark:to-amber-400/15 dark:text-fuchsia-100'
                    : actionMeta.kind === 'three'
                    ? 'bg-gradient-to-r from-amber-500/16 via-orange-500/12 to-rose-500/12 font-bold text-amber-950 ring-1 ring-inset ring-amber-400/45 dark:from-amber-400/20 dark:via-orange-400/15 dark:to-rose-400/15 dark:text-amber-100'
                    : actionMeta.kind === 'dunk'
                    ? 'bg-orange-500/12 font-bold text-orange-950 ring-1 ring-inset ring-orange-400/35 dark:bg-orange-400/16 dark:text-orange-100'
                    : actionMeta.kind === 'two'
                    ? 'bg-emerald-500/10 font-semibold text-zinc-800 ring-1 ring-inset ring-emerald-500/25 dark:bg-emerald-400/12 dark:text-zinc-100'
                    : actionMeta.kind === 'ft'
                    ? 'bg-sky-500/10 font-medium text-zinc-700 ring-1 ring-inset ring-sky-500/22 dark:bg-sky-400/12 dark:text-zinc-200'
                    : 'bg-zinc-100/75 font-medium text-zinc-600 dark:bg-zinc-800/65 dark:text-zinc-300'
                }`}
              >
                {actionMeta.badgeLabel ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap tabular-nums ${
                      actionMeta.kind === 'deep_three'
                        ? '-skew-x-6 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-500 text-white shadow-2xs'
                        : actionMeta.kind === 'three'
                        ? '-skew-x-6 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-2xs'
                        : actionMeta.kind === 'dunk'
                        ? '-skew-x-6 bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-2xs'
                        : actionMeta.kind === 'two'
                        ? 'bg-emerald-500/18 text-emerald-700 dark:bg-emerald-400/22 dark:text-emerald-300'
                        : 'bg-sky-500/18 text-sky-700 dark:bg-sky-400/22 dark:text-sky-300'
                    }`}
                  >
                    {actionMeta.kind === 'deep_three' ? (
                      <Sparkles className="h-2.5 w-2.5 shrink-0" />
                    ) : actionMeta.kind === 'three' ? (
                      <Flame className="h-2.5 w-2.5 shrink-0 fill-current" />
                    ) : actionMeta.kind === 'dunk' ? (
                      <Zap className="h-2.5 w-2.5 shrink-0 fill-current" />
                    ) : null}
                    <span>{actionMeta.badgeLabel}</span>
                  </span>
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                )}
                <span className="min-w-0 truncate">{actionMeta.cleanText}</span>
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
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-white/80 px-1.5 py-0.5 text-[11px] whitespace-nowrap tabular-nums ring-1 ring-inset ring-zinc-200/70 sm:px-2 sm:py-1 sm:text-xs dark:bg-zinc-800/70 dark:ring-zinc-700/60"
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
              <div className="flex min-w-0 items-center gap-1.5">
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
        ) : awayStar || homeStar ? (
          <div className="flex min-w-0 items-center gap-1.5">
            {awayStar && (
              <StarPerformerPill
                star={awayStar}
                team={game.away}
                suffix=""
                onInspectPlayer={onInspectPlayer}
              />
            )}
            {homeStar && (
              <StarPerformerPill
                star={homeStar}
                team={game.home}
                suffix=""
                onInspectPlayer={onInspectPlayer}
              />
            )}
          </div>
        ) : (
          <div className="flex items-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span className="truncate">{game.venue || '常规赛对决'}</span>
          </div>
        )}
      </div>
    </motion.article>
  );
}
