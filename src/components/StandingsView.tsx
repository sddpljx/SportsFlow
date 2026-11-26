import { useState } from 'react';
import { motion } from 'motion/react';
import { Compass, ListOrdered, Star } from 'lucide-react';
import type { StandingEntry, StandingsResponse } from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import { NbaQuadrantChart } from './NbaQuadrantChart';

interface StandingsViewProps {
  data: StandingsResponse | null;
  loading: boolean;
  error: string | null;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
}

function ConferenceTable({
  entries,
  isFavoriteTeam,
  onToggleFavorite,
}: {
  entries: StandingEntry[];
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-zinc-100 bg-zinc-50/80 text-[11px] font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-400">
            <th className="sticky left-0 z-10 bg-zinc-50 px-3 py-2.5 text-left dark:bg-zinc-800/95">
              球队
            </th>
            <th className="px-2.5 py-2.5 text-right">胜-负</th>
            <th className="px-2.5 py-2.5 text-right">胜率</th>
            <th className="px-2.5 py-2.5 text-right">胜差</th>
            <th className="hidden px-2.5 py-2.5 text-right md:table-cell">得/失分</th>
            <th className="hidden px-2.5 py-2.5 text-right sm:table-cell">主场</th>
            <th className="hidden px-2.5 py-2.5 text-right sm:table-cell">客场</th>
            <th className="px-2.5 py-2.5 text-right">近10场</th>
            <th className="px-2.5 py-2.5 text-right">净胜分</th>
            <th className="px-3 py-2.5 text-right">近况</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((row) => {
            const isPlayoffCutoff = row.seed === 6;
            const isPlayInCutoff = row.seed === 10;
            const fav = Boolean(isFavoriteTeam?.(row.team.abbr));

            return (
              <tr
                key={row.team.id}
                className={`transition-colors hover:bg-zinc-50/90 dark:hover:bg-zinc-800/40 ${
                  fav ? 'bg-amber-50/45 dark:bg-amber-500/[0.06]' : ''
                } ${
                  isPlayoffCutoff || isPlayInCutoff
                    ? 'border-b-2 border-dashed border-zinc-300 dark:border-zinc-700'
                    : 'border-b border-zinc-100 dark:border-zinc-800/70'
                }`}
              >
                <td
                  className={`sticky left-0 z-10 px-3 py-2.5 ${
                    fav
                      ? 'bg-amber-50/95 dark:bg-zinc-900'
                      : 'bg-white dark:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums ${
                        row.seed <= 6
                          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                          : row.seed <= 10
                          ? 'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {row.seed}
                    </span>
                    <img
                      src={row.team.logo}
                      alt={row.team.nameCn}
                      loading="lazy"
                      className="h-6 w-6 shrink-0 object-contain"
                    />
                    <span className="font-semibold whitespace-nowrap text-zinc-900 dark:text-zinc-100">
                      {row.team.nameCn}
                    </span>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavorite({
                            sport: 'nba',
                            teamKey: row.team.abbr,
                            teamName: row.team.nameCn,
                            teamLogo: row.team.logo,
                          })
                        }
                        aria-label={fav ? `取消关注${row.team.nameCn}` : `关注${row.team.nameCn}`}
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
                </td>
                <td className="px-2.5 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums text-zinc-900 dark:text-zinc-100">
                  {row.wins}-{row.losses}
                </td>
                <td className="px-2.5 py-2.5 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                  {row.winPct}
                </td>
                <td className="px-2.5 py-2.5 text-right tabular-nums text-zinc-500 dark:text-zinc-400">
                  {row.gamesBehind}
                </td>
                <td className="hidden px-2.5 py-2.5 text-right whitespace-nowrap tabular-nums text-zinc-500 md:table-cell dark:text-zinc-400">
                  {row.ppg}/{row.oppPpg}
                </td>
                <td className="hidden px-2.5 py-2.5 text-right tabular-nums text-zinc-500 sm:table-cell dark:text-zinc-400">
                  {row.homeRecord}
                </td>
                <td className="hidden px-2.5 py-2.5 text-right tabular-nums text-zinc-500 sm:table-cell dark:text-zinc-400">
                  {row.awayRecord}
                </td>
                <td className="px-2.5 py-2.5 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                  {row.last10}
                </td>
                <td
                  className={`px-2.5 py-2.5 text-right font-semibold tabular-nums ${
                    row.diffNum > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : row.diffNum < 0
                      ? 'text-rose-500 dark:text-rose-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {row.diff}
                </td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                      row.isWinStreak
                        ? 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300'
                        : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {row.streak}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function StandingsView({
  data,
  loading,
  error,
  isFavoriteTeam,
  onToggleFavorite,
}: StandingsViewProps) {
  const [mode, setMode] = useState<'table' | 'quadrant'>('table');
  const [conf, setConf] = useState<'west' | 'east'>('west');
  const [quadScope, setQuadScope] = useState<'all' | 'west' | 'east'>('all');

  if (loading && !data) {
    return (
      <div className="space-y-2.5 py-4">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="h-11 animate-pulse rounded-xl bg-zinc-200/60 dark:bg-zinc-800/60"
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      className="space-y-4"
    >
      {/* Top Controls: View Mode + Conference / Scope Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
            {[
              { id: 'table' as const, label: '积分榜单', icon: ListOrdered },
              { id: 'quadrant' as const, label: '攻防象限图', icon: Compass },
            ].map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-zinc-900 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="standings-mode-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Sub Filter */}
          {mode === 'table' ? (
            <div className="inline-flex rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
              {[
                { id: 'west' as const, label: '西部联盟' },
                { id: 'east' as const, label: '东部联盟' },
              ].map((item) => {
                const active = conf === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConf(item.id)}
                    className={`relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="standings-conf-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="inline-flex rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
              {[
                { id: 'all' as const, label: '全联盟 30 队' },
                { id: 'west' as const, label: '仅看西部' },
                { id: 'east' as const, label: '仅看东部' },
              ].map((item) => {
                const active = quadScope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQuadScope(item.id)}
                    className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="standings-quad-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {mode === 'table' && (
          <div className="flex items-center gap-4 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-emerald-500" />
              1-6 直通季后赛
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-amber-500" />
              7-10 附加赛区
            </span>
          </div>
        )}
      </div>

      {mode === 'table' ? (
        <ConferenceTable
          entries={conf === 'west' ? data.west : data.east}
          isFavoriteTeam={isFavoriteTeam}
          onToggleFavorite={onToggleFavorite}
        />
      ) : (
        <NbaQuadrantChart
          east={data.east}
          west={data.west}
          scope={quadScope}
          isFavoriteTeam={isFavoriteTeam}
          onToggleFavorite={onToggleFavorite}
        />
      )}
    </motion.div>
  );
}
