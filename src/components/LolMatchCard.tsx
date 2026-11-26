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
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="flex min-w-0 items-center gap-3">
        {/* Dark obsidian badge ensures white/gold Riot team PNGs always pop cleanly */}
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 p-1.5 ring-1 ring-black/10 dark:bg-zinc-800 dark:ring-white/10">
          {side.logo ? (
            <img
              src={side.logo}
              alt={side.code}
              loading="lazy"
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-[10px] font-bold text-zinc-300">{side.code}</span>
          )}
          {isLive && isScoringSide && (
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`text-[15px] font-bold tracking-tight ${
                dimmed
                  ? 'text-zinc-500 dark:text-zinc-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {side.code}
            </span>

            {/* BO3/BO5 Series Win Pips */}
            {winsNeeded > 1 && (
              <div className="flex items-center gap-1">
                {Array.from({ length: winsNeeded }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      i < side.gameWins
                        ? 'bg-amber-500 dark:bg-amber-400'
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
                className={`rounded-full p-0.5 transition active:scale-90 ${
                  isFavorite
                    ? 'text-amber-400'
                    : 'text-zinc-300 opacity-65 hover:text-amber-400 hover:opacity-100 dark:text-zinc-600 dark:hover:text-amber-400'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
              </button>
            )}
          </div>
          <div className="truncate text-[11px] text-zinc-400 dark:text-zinc-500">
            {side.name}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <RollingNumber
          value={matchHasScore(isLive, isCompleted) ? side.gameWins : null}
          className={`text-2xl font-bold tracking-tight ${
            dimmed
              ? 'text-zinc-400 dark:text-zinc-500'
              : 'text-zinc-950 dark:text-white'
          }`}
        />
        {isCompleted && (
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSeriesWinner ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-transparent'
            }`}
          />
        )}
      </div>
    </div>
  );
}

function matchHasScore(isLive: boolean, isCompleted: boolean) {
  return isLive || isCompleted;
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
      whileTap={{ scale: 0.985 }}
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
      className={`group relative cursor-pointer overflow-hidden rounded-2xl border bg-white p-4 transition-shadow select-none hover:shadow-md dark:bg-zinc-900/95 ${
        isLive
          ? 'border-emerald-500/35 shadow-sm shadow-emerald-500/5 dark:border-emerald-500/30'
          : hasFav
          ? 'border-amber-400/55 shadow-2xs dark:border-amber-500/35'
          : 'border-zinc-200/80 shadow-2xs dark:border-zinc-800/90'
      }`}
    >
      {/* Subtle Blue/Red Rift Wash */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-[0.045] dark:opacity-[0.09]"
        style={{
          background:
            'linear-gradient(90deg, #0ea5e9 0%, transparent 50%, #f43f5e 100%)',
        }}
      />

      {/* Top Meta Row */}
      <div className="relative mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isLive ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 tabular-nums dark:bg-emerald-400/15 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {match.statusText}
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-md bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-white dark:bg-zinc-800 dark:text-zinc-200">
              {match.leagueName}
            </span>
          )}

          <span className="truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {isLive ? `${match.leagueName} · ${match.blockName}` : match.blockName}
          </span>

          {match.isSimulated && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
              <Zap className="h-2.5 w-2.5" />
              演练
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
            BO{match.bestOf}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200" />
        </div>
      </div>

      {/* Series Score Rows */}
      <div className="relative divide-y divide-zinc-100 dark:divide-zinc-800/70">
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
        <div className="mt-3 space-y-2 rounded-xl bg-zinc-50/90 p-2.5 dark:bg-zinc-800/50">
          <div className="flex items-center justify-between text-[11px] tabular-nums">
            <span className="font-semibold text-sky-600 dark:text-sky-400">
              {rift.blueTeamCode} {formatGoldK(rift.blueGold)}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-zinc-700 dark:text-zinc-200">
              <Swords className="h-3 w-3 text-zinc-400" />
              <RollingNumber
                value={rift.blueKills}
                showDeltaBadge={false}
                className="text-xs font-bold"
              />
              <span className="text-zinc-400">:</span>
              <RollingNumber
                value={rift.redKills}
                showDeltaBadge={false}
                className="text-xs font-bold"
              />
            </span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              {formatGoldK(rift.redGold)} {rift.redTeamCode}
            </span>
          </div>

          {/* Gold Tug-of-War Bar */}
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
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

          <div className="flex items-center justify-between text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
            <span>
              推塔 {rift.blueTowers}:{rift.redTowers} · 小龙 {rift.blueDragons}:{rift.redDragons} · 大龙{' '}
              {rift.blueBarons}:{rift.redBarons}
            </span>
            <span className="font-semibold">
              {rift.goldDiff >= 0
                ? `${rift.blueTeamCode} +${formatGoldK(rift.goldDiff)}`
                : `${rift.redTeamCode} +${formatGoldK(Math.abs(rift.goldDiff))}`}
            </span>
          </div>
        </div>
      )}

      {/* Footer: Live Kill Ticker OR Matchday Info */}
      <div className="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
        {isLive && rift?.lastAction ? (
          <div className="h-5 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={rift.lastAction}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="flex items-center gap-1.5 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate">{rift.lastAction}</span>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
            <span>
              {match.beijingDate.slice(5).replace('-', '月')}日 {match.beijingTime} ·{' '}
              {match.statusText}
            </span>
            <span className="font-medium text-zinc-500 dark:text-zinc-400">
              分路对位 & 出装
            </span>
          </div>
        )}
      </div>
    </motion.article>
  );
}
