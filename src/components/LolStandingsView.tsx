import { useState } from 'react';
import { motion } from 'motion/react';
import { Star } from 'lucide-react';
import type { LolStandingGroup, LolStandingsResponse } from '../types/lol';
import type { FavoriteTeam } from '../types/user';

interface LolStandingsViewProps {
  data: LolStandingsResponse | null;
  loading: boolean;
  error: string | null;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
}

function GroupCard({
  group,
  isFavoriteTeam,
  onToggleFavorite,
}: {
  group: LolStandingGroup;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/90 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-800/55">
        <span className="text-sm font-extrabold text-zinc-900 dark:text-white">
          {group.groupName}
        </span>
        <span className="rounded-lg bg-zinc-200/70 px-2.5 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {group.stageName}
        </span>
      </div>

      <table className="w-full border-collapse text-[13px] sm:text-sm">
        <thead>
          <tr className="border-b border-zinc-100 text-xs font-bold text-zinc-400 dark:border-zinc-800/70">
            <th className="px-3 py-2.5 text-left whitespace-nowrap sm:px-4">排名 / 战队</th>
            <th className="px-2.5 py-2.5 text-right whitespace-nowrap sm:px-3.5">大场胜 - 负</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap sm:px-4">胜率</th>
          </tr>
        </thead>
        <tbody>
          {group.rows.map((row, idx) => {
            const fav =
              row.team.code !== 'TBD' && Boolean(isFavoriteTeam?.(row.team.code));
            const total = Math.max(1, row.wins + row.losses);
            const winRatio = Math.round((row.wins / total) * 100);

            return (
              <tr
                key={`${row.team.id}-${idx}`}
                className={`border-b border-zinc-100 transition-colors last:border-b-0 hover:bg-zinc-50/90 dark:border-zinc-800/60 dark:hover:bg-zinc-800/40 ${
                  fav ? 'bg-amber-50/50 dark:bg-amber-500/[0.06]' : ''
                }`}
              >
                <td className="w-full max-w-0 px-3 py-3 sm:w-auto sm:max-w-none sm:px-4 sm:py-3.5">
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                        row.ordinal === 1
                          ? 'bg-emerald-500 text-white shadow-2xs dark:bg-emerald-500/90'
                          : row.ordinal <= 2
                          ? 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300'
                          : row.ordinal <= 4
                          ? 'bg-sky-500/14 text-sky-700 dark:bg-sky-400/18 dark:text-sky-300'
                          : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {row.ordinal}
                    </span>

                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 p-1.5 ring-1 ring-black/10 sm:h-9 sm:w-9 dark:bg-zinc-800 dark:ring-white/10">
                      {row.team.logo && (
                        <img
                          src={row.team.logo}
                          alt={row.team.code}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold whitespace-nowrap text-zinc-900 sm:text-[15px] dark:text-zinc-50">
                          {row.team.code}
                        </span>
                        {onToggleFavorite && row.team.code && row.team.code !== 'TBD' && (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleFavorite({
                                sport: 'lol',
                                teamKey: row.team.code,
                                teamName: row.team.name,
                                teamLogo: row.team.logo,
                              })
                            }
                            aria-label={
                              fav ? `取消关注 ${row.team.code}` : `关注 ${row.team.code}`
                            }
                            className={`shrink-0 rounded-full p-0.5 transition active:scale-90 ${
                              fav
                                ? 'text-amber-400'
                                : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600 dark:hover:text-amber-400'
                            }`}
                          >
                            <Star className={`h-4 w-4 ${fav ? 'fill-amber-400' : ''}`} />
                          </button>
                        )}
                      </div>
                      <div className="truncate text-xs font-medium text-zinc-400 dark:text-zinc-500">
                        {row.team.name}
                      </div>
                    </div>
                  </div>
                </td>

                <td className="score-display px-2.5 py-3 text-right text-sm font-black whitespace-nowrap text-zinc-900 tabular-nums sm:px-3.5 sm:py-3.5 dark:text-zinc-100">
                  {row.wins} - {row.losses}
                </td>

                <td className="px-3 py-3 text-right tabular-nums sm:px-4 sm:py-3.5">
                  <div className="inline-flex flex-col items-end gap-1">
                    <span className="text-[13px] font-extrabold leading-none text-zinc-800 dark:text-zinc-200">
                      {row.winPct}
                    </span>
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        style={{ width: `${winRatio}%` }}
                        className={`h-full rounded-full ${
                          row.ordinal <= 2
                            ? 'bg-emerald-500'
                            : row.ordinal <= 4
                            ? 'bg-sky-500'
                            : 'bg-zinc-400 dark:bg-zinc-500'
                        }`}
                      />
                    </div>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function LolStandingsView({
  data,
  loading,
  error,
  isFavoriteTeam,
  onToggleFavorite,
}: LolStandingsViewProps) {
  const [league, setLeague] = useState<'lpl' | 'lck'>('lpl');

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="h-76 animate-pulse rounded-3xl bg-zinc-200/60 dark:bg-zinc-800/60"
          />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const activeBlock = league === 'lpl' ? data.lpl : data.lck;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
          {[
            { id: 'lpl' as const, label: 'LPL 中国赛区' },
            { id: 'lck' as const, label: 'LCK 韩国赛区' },
          ].map((item) => {
            const active = league === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLeague(item.id)}
                className={`relative rounded-xl px-4 py-1.5 text-[13px] font-bold transition-colors ${
                  active
                    ? 'text-zinc-900 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="lol-standings-league-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
          最新赛段 · {activeBlock.splitTitle}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {activeBlock.groups.map((grp, i) => (
          <GroupCard
            key={`${grp.groupName}-${i}`}
            group={grp}
            isFavoriteTeam={isFavoriteTeam}
            onToggleFavorite={onToggleFavorite}
          />
        ))}
      </div>
    </motion.div>
  );
}
