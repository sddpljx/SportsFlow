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
    <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/50">
        <span className="text-xs font-bold text-zinc-900 dark:text-white">
          {group.groupName}
        </span>
        <span className="text-[11px] text-zinc-400">{group.stageName}</span>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-zinc-100 text-[11px] font-semibold text-zinc-400 dark:border-zinc-800/70">
            <th className="px-3.5 py-2 text-left">排名 / 战队</th>
            <th className="px-3 py-2 text-right">大场胜-负</th>
            <th className="px-3.5 py-2 text-right">胜率</th>
          </tr>
        </thead>
        <tbody>
          {group.rows.map((row, idx) => {
            const fav =
              row.team.code !== 'TBD' && Boolean(isFavoriteTeam?.(row.team.code));
            return (
              <tr
                key={`${row.team.id}-${idx}`}
                className={`border-b border-zinc-100 last:border-b-0 hover:bg-zinc-50/80 dark:border-zinc-800/60 dark:hover:bg-zinc-800/35 ${
                  fav ? 'bg-amber-50/45 dark:bg-amber-500/[0.06]' : ''
                }`}
              >
                <td className="px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums ${
                        row.ordinal <= 2
                          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                          : row.ordinal <= 4
                          ? 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {row.ordinal}
                    </span>
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900 p-1 ring-1 ring-black/10 dark:bg-zinc-800 dark:ring-white/10">
                      {row.team.logo && (
                        <img
                          src={row.team.logo}
                          alt={row.team.code}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="font-bold text-zinc-900 dark:text-zinc-100">
                        {row.team.code}
                      </span>
                      <span className="hidden truncate text-[11px] text-zinc-400 sm:inline">
                        {row.team.name}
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
                          aria-label={fav ? `取消关注 ${row.team.code}` : `关注 ${row.team.code}`}
                          className={`rounded-full p-0.5 transition active:scale-90 ${
                            fav
                              ? 'text-amber-400'
                              : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600 dark:hover:text-amber-400'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${fav ? 'fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                  {row.wins}-{row.losses}
                </td>
                <td className="px-3.5 py-2.5 text-right text-zinc-500 tabular-nums dark:text-zinc-400">
                  {row.winPct}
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
            className="h-72 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
          />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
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
        <div className="inline-flex rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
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
                className={`relative rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'text-zinc-900 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="lol-standings-league-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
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
