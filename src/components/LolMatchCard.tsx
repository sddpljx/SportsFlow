import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Star, Swords, Zap } from 'lucide-react';
import type { LolMatchCardData, LolTeamSide } from '../types/lol';
import type { FavoriteTeam } from '../types/user';
import { RollingNumber } from './RollingNumber';

interface LolMatchCardProps {
  match: LolMatchCardData;
  onSelect: (match: LolMatchCardData) => void;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
}

function formatGoldK(gold: number): string {
  return `${(gold / 1000).toFixed(1)}k`;
}

function matchHasScore(isLive: boolean, isCompleted: boolean) {
  return isLive || isCompleted;
}

function LolTeamRow({
  side,
  winsNeeded,
  isLive,
  isCompleted,
  isSeriesWinner,
  isScoringSide,
  isFavorite,
  onToggleFavorite,
}: {
  side: LolTeamSide;
  winsNeeded: number;
  isLive: boolean;
  isCompleted: boolean;
  isSeriesWinner: boolean;
  isScoringSide: boolean;
  isFavorite: boolean;
  onToggleFavorite?: () => void;
}) {
  const dimmed = isCompleted && !isSeriesWinner;

  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3.5">
        {/* Dark obsidian badge ensures white/gold Riot team PNGs always pop cleanly */}
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 p-2 ring-1 ring-black/10 dark:bg-zinc-800 dark:ring-white/10">
          {side.logo ? (
            <img
              src={side.logo}
              alt={side.code}
              loading="lazy"
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs font-extrabold text-zinc-300">{side.code}</span>
          )}
          {isLive && isScoringSide && (
            <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`text-base font-extrabold tracking-tight sm:text-[17px] ${
                dimmed
                  ? 'text-zinc-500 dark:text-zinc-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {side.code}
            </span>

            {/* BO3/BO5 Series Win Bars */}
            {winsNeeded > 1 && (
              <div className="flex items-center gap-1">
                {Array.from({ length: winsNeeded }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-3.5 rounded-full transition-colors ${
                      i < side.gameWins
                        ? 'bg-amber-500 shadow-2xs dark:bg-amber-400'
                        : 'bg-zinc-200 dark:bg-zinc-700'
                    }`}
                  />
                ))}
              </div>
            )}

            {onToggleFavorite && side.code !== 'TBD' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                }}
                aria-label={isFavorite ? `取消关注 ${side.code}` : `关注 ${side.code}`}
                title={isFavorite ? `已关注 ${side.code}（点击取消）` : `关注 ${side.code}`}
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
          <div className="mt-0.5 truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {side.name}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <RollingNumber
          value={matchHasScore(isLive, isCompleted) ? side.gameWins : null}
          className={`text-[28px] font-black leading-none sm:text-[32px] ${
            dimmed
              ? 'text-zinc-400 dark:text-zinc-500'
              : 'text-zinc-950 dark:text-white'
          }`}
        />
        {isCompleted && (
          <span
            className={`h-5 w-1 rounded-full ${
              isSeriesWinner
                ? 'bg-emerald-500 dark:bg-emerald-400'
                : 'bg-transparent'
            }`}
          />
        )}
      </div>
    </div>
  );
}

export function LolMatchCard({
  match,
  onSelect,
  isFavoriteTeam,
  onToggleFavorite,
}: LolMatchCardProps) {
  const isLive = match.state === 'inProgress';
  const isCompleted = match.state === 'completed';
  const winsNeeded = Math.ceil(match.bestOf / 2);
  const aWon = isCompleted && match.teamA.gameWins > match.teamB.gameWins;
  const bWon = isCompleted && match.teamB.gameWins > match.teamA.gameWins;
  const aFav = match.teamA.code !== 'TBD' && Boolean(isFavoriteTeam?.(match.teamA.code));
  const bFav = match.teamB.code !== 'TBD' && Boolean(isFavoriteTeam?.(match.teamB.code));
  const hasFav = aFav || bFav;
  const rift = match.liveRift;

  const totalGold = rift ? rift.blueGold + rift.redGold || 1 : 1;
  const blueGoldPct = rift ? Math.round((rift.blueGold / totalGold) * 100) : 50;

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
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 transition-all select-none hover:shadow-lg sm:rounded-3xl sm:p-5 dark:bg-zinc-900/95 ${
        isLive
          ? 'border-emerald-500/40 shadow-sm shadow-emerald-500/8 dark:border-emerald-500/35'
          : hasFav
          ? 'border-amber-400/60 shadow-xs dark:border-amber-500/40'
          : 'border-zinc-200/85 shadow-2xs hover:border-zinc-300/90 dark:border-zinc-800/95 dark:hover:border-zinc-700/90'
      }`}
    >
      {/* Subtle full-card Blue/Red Rift Wash */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.055] dark:opacity-[0.1]"
        style={{
          background:
            'linear-gradient(90deg, #0ea5e9 0%, transparent 50%, #f43f5e 100%)',
        }}
      />

      <div className="relative">
        {/* Top Meta Row */}
        <div className="relative mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {isLive ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-bold text-emerald-700 tabular-nums dark:bg-emerald-400/16 dark:text-emerald-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {match.statusText}
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-extrabold text-white dark:bg-zinc-800 dark:text-zinc-100">
                {match.leagueName}
              </span>
            )}

            <span className="truncate text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {isLive ? `${match.leagueName} · ${match.blockName}` : match.blockName}
            </span>

            {match.isSimulated && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/12 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Zap className="h-3 w-3" />
                演练
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
              BO{match.bestOf}
            </span>
            <ChevronRight className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-800 dark:group-hover:text-zinc-200" />
          </div>
        </div>

        {/* Series Score Rows */}
        <div className="relative divide-y divide-zinc-200/55 dark:divide-zinc-800/75">
          <LolTeamRow
            side={match.teamA}
            winsNeeded={winsNeeded}
            isLive={isLive}
            isCompleted={isCompleted}
            isSeriesWinner={aWon}
            isScoringSide={rift?.scoringSide === 'teamA'}
            isFavorite={aFav}
            onToggleFavorite={
              onToggleFavorite
                ? () =>
                    onToggleFavorite({
                      sport: 'lol',
                      teamKey: match.teamA.code,
                      teamName: match.teamA.name,
                      teamLogo: match.teamA.logo,
                    })
                : undefined
            }
          />
          <LolTeamRow
            side={match.teamB}
            winsNeeded={winsNeeded}
            isLive={isLive}
            isCompleted={isCompleted}
            isSeriesWinner={bWon}
            isScoringSide={rift?.scoringSide === 'teamB'}
            isFavorite={bFav}
            onToggleFavorite={
              onToggleFavorite
                ? () =>
                    onToggleFavorite({
                      sport: 'lol',
                      teamKey: match.teamB.code,
                      teamName: match.teamB.name,
                      teamLogo: match.teamB.logo,
                    })
                : undefined
            }
          />
        </div>

        {/* Live Rift HUD (Kills + Gold Tug-of-War + Objectives) */}
        {isLive && rift && (
          <div className="mt-3.5 space-y-2 rounded-2xl bg-zinc-50/90 p-3 ring-1 ring-inset ring-zinc-200/60 dark:bg-zinc-800/55 dark:ring-zinc-700/60">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-bold text-sky-600 dark:text-sky-400">
                {rift.blueTeamCode} {formatGoldK(rift.blueGold)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 font-extrabold text-zinc-800 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100">
                <Swords className="h-3.5 w-3.5 text-zinc-400" />
                <RollingNumber
                  value={rift.blueKills}
                  showDeltaBadge={false}
                  className="text-sm font-black"
                />
                <span className="text-zinc-400">:</span>
                <RollingNumber
                  value={rift.redKills}
                  showDeltaBadge={false}
                  className="text-sm font-black"
                />
              </span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                {formatGoldK(rift.redGold)} {rift.redTeamCode}
              </span>
            </div>

            {/* Gold Tug-of-War Bar */}
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
              <motion.div
                animate={{ width: `${blueGoldPct}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                className="h-full bg-sky-500"
              />
              <motion.div
                animate={{ width: `${100 - blueGoldPct}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                className="h-full bg-rose-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              <span>
                推塔 {rift.blueTowers}:{rift.redTowers} · 小龙 {rift.blueDragons}:{rift.redDragons} · 大龙{' '}
                {rift.blueBarons}:{rift.redBarons}
              </span>
              <span className="font-bold text-zinc-700 dark:text-zinc-200">
                {rift.goldDiff >= 0
                  ? `${rift.blueTeamCode} +${formatGoldK(rift.goldDiff)}`
                  : `${rift.redTeamCode} +${formatGoldK(Math.abs(rift.goldDiff))}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Footer: Live Kill Ticker OR Matchday Info */}
      <div className="relative mt-3.5 border-t border-zinc-200/60 pt-3 dark:border-zinc-800/80">
        {isLive && rift?.lastAction ? (
          <div className="h-5 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={rift.lastAction}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="flex items-center gap-1.5 truncate text-[13px] font-medium text-zinc-600 dark:text-zinc-300"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate">{rift.lastAction}</span>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            <span className="truncate">
              {match.beijingDate.slice(5).replace('-', '月')}日 {match.beijingTime} ·{' '}
              {match.statusText}
            </span>
            <span className="shrink-0 font-semibold whitespace-nowrap text-zinc-500 group-hover:text-zinc-800 dark:text-zinc-400 dark:group-hover:text-zinc-200">
              分路对位 & 出装 →
            </span>
          </div>
        )}
      </div>
    </motion.article>
  );
}
