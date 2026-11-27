import { Fragment, useState } from 'react';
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

function Last10Visual({ raw }: { raw: string }) {
  if (!raw || !raw.includes('-')) {
    return <span className="text-[13px] text-zinc-500 tabular-nums">{raw || '—'}</span>;
  }
  const [wStr, lStr] = raw.split('-');
  const w = Number(wStr) || 0;
  const l = Number(lStr) || 0;
  const total = Math.max(1, w + l);
  const wPct = Math.round((w / total) * 100);

  return (
    <div className="inline-flex flex-col items-end gap-1 tabular-nums">
      <span className="text-[13px] font-bold leading-none text-zinc-800 dark:text-zinc-200">
        {raw}
      </span>
      <div className="flex h-1 w-11 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div style={{ width: `${wPct}%` }} className="h-full bg-emerald-500" />
        <div style={{ width: `${100 - wPct}%` }} className="h-full bg-rose-400/80" />
      </div>
    </div>
  );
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
    <div className="overflow-x-auto rounded-3xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full border-collapse text-[13px] sm:text-sm">
        <thead>
          <tr className="border-b border-zinc-200/80 bg-zinc-50/90 text-xs font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <th className="sticky left-0 z-10 min-w-[148px] bg-zinc-50 px-3 py-2.5 text-left whitespace-nowrap sm:min-w-[210px] sm:px-4 sm:py-3 dark:bg-zinc-800/95">
              排名 / 球队
            </th>
            <th className="px-3 py-3 text-right whitespace-nowrap">胜 - 负</th>
            <th className="px-3.5 py-3 text-right whitespace-nowrap">胜率</th>
            <th className="px-2.5 py-3 text-right whitespace-nowrap">胜差</th>
            <th className="hidden px-3 py-3 text-right whitespace-nowrap md:table-cell">
              场均得 / 失
            </th>
            <th className="hidden px-2.5 py-3 text-right whitespace-nowrap sm:table-cell">
              主场
            </th>
            <th className="hidden px-2.5 py-3 text-right whitespace-nowrap sm:table-cell">
              客场
            </th>
            <th className="px-3 py-3 text-right whitespace-nowrap">近10场</th>
            <th className="px-3 py-3 text-right whitespace-nowrap">净胜分</th>
            <th className="px-4 py-3 text-right whitespace-nowrap">近况</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((row) => {
            const fav = Boolean(isFavoriteTeam?.(row.team.abbr));
            const totalGames = Math.max(1, row.wins + row.losses);
            const winRatio = Math.round((row.wins / totalGames) * 100);

            const zoneHeader =
              row.seed === 1
                ? {
                    title: '季后赛直通区 · TOP 1–6',
                    dotCls: 'bg-emerald-500',
                    textCls: 'text-emerald-700 dark:text-emerald-300',
                    rowCls: 'bg-emerald-500/[0.04] dark:bg-emerald-400/[0.06]',
                  }
                : row.seed === 7
                ? {
                    title: '附加赛席位区 · PLAY-IN 7–10',
                    dotCls: 'bg-amber-500',
                    textCls: 'text-amber-700 dark:text-amber-300',
                    rowCls: 'bg-amber-500/[0.045] dark:bg-amber-400/[0.06]',
                  }
                : row.seed === 11
                ? {
                    title: '常规赛追赶区 · 11–15',
                    dotCls: 'bg-zinc-400',
                    textCls: 'text-zinc-500 dark:text-zinc-400',
                    rowCls: 'bg-zinc-100/60 dark:bg-zinc-800/45',
                  }
                : null;

            return (
              <Fragment key={row.team.id}>
                {zoneHeader && (
                  <tr
                    className={`border-b border-zinc-100 text-xs font-bold dark:border-zinc-800/80 ${zoneHeader.rowCls}`}
                  >
                    <td
                      colSpan={10}
                      className={`px-4 py-2 ${zoneHeader.textCls}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${zoneHeader.dotCls}`} />
                        <span>{zoneHeader.title}</span>
                      </div>
                    </td>
                  </tr>
                )}

                <tr
                  className={`group border-b border-zinc-100 transition-colors last:border-b-0 hover:bg-zinc-50/95 dark:border-zinc-800/70 dark:hover:bg-zinc-800/40 ${
                    fav ? 'bg-amber-50/50 dark:bg-amber-500/[0.06]' : ''
                  }`}
                >
                  <td
                    className={`sticky left-0 z-10 px-3 py-3 sm:px-4 sm:py-3.5 ${
                      fav
                        ? 'bg-amber-50/95 group-hover:bg-amber-50 dark:bg-zinc-900'
                        : 'bg-white group-hover:bg-zinc-50 dark:bg-zinc-900 dark:group-hover:bg-zinc-800/65'
                    }`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                          row.seed <= 3
                            ? 'bg-emerald-500 text-white shadow-2xs dark:bg-emerald-500/90'
                            : row.seed <= 6
                            ? 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300'
                            : row.seed <= 10
                            ? 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300'
                            : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {row.seed}
                      </span>
                      <div
                        style={{ backgroundColor: `${row.team.color}12` }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl p-1 dark:bg-zinc-800"
                      >
                        <img
                          src={row.team.logo}
                          alt={row.team.nameCn}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold whitespace-nowrap text-zinc-900 dark:text-zinc-50">
                            {row.team.nameCn}
                          </span>
                          <span className="hidden text-xs font-semibold text-zinc-400 lg:inline dark:text-zinc-500">
                            {row.team.abbr}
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
                              aria-label={
                                fav ? `取消关注${row.team.nameCn}` : `关注${row.team.nameCn}`
                              }
                              className={`rounded-full p-0.5 transition active:scale-90 ${
                                fav
                                  ? 'text-amber-400'
                                  : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600 dark:hover:text-amber-400'
                              }`}
                            >
                              <Star
                                className={`h-4 w-4 ${fav ? 'fill-amber-400' : ''}`}
                              />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* W-L */}
                  <td className="score-display px-3 py-3.5 text-right text-sm font-black whitespace-nowrap tabular-nums text-zinc-900 dark:text-zinc-100">
                    {row.wins} - {row.losses}
                  </td>

                  {/* Win% with Visual Bar */}
                  <td className="px-3.5 py-3.5 text-right tabular-nums">
                    <div className="inline-flex flex-col items-end gap-1">
                      <span className="text-[13px] font-extrabold leading-none text-zinc-800 dark:text-zinc-200">
                        {row.winPct}
                      </span>
                      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          style={{ width: `${winRatio}%` }}
                          className={`h-full rounded-full ${
                            row.seed <= 6
                              ? 'bg-emerald-500'
                              : row.seed <= 10
                              ? 'bg-amber-500'
                              : 'bg-zinc-400 dark:bg-zinc-500'
                          }`}
                        />
                      </div>
                    </div>
                  </td>

                  {/* GB */}
                  <td className="px-2.5 py-3.5 text-right text-[13px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                    {row.gamesBehind}
                  </td>

                  {/* PPG / OppPPG */}
                  <td className="hidden px-3 py-3.5 text-right whitespace-nowrap tabular-nums md:table-cell">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {row.ppg}
                    </span>
                    <span className="mx-1 text-zinc-300 dark:text-zinc-600">/</span>
                    <span className="text-zinc-500 dark:text-zinc-400">{row.oppPpg}</span>
                  </td>

                  {/* Home / Away */}
                  <td className="hidden px-2.5 py-3.5 text-right text-[13px] font-medium tabular-nums text-zinc-600 sm:table-cell dark:text-zinc-300">
                    {row.homeRecord}
                  </td>
                  <td className="hidden px-2.5 py-3.5 text-right text-[13px] font-medium tabular-nums text-zinc-600 sm:table-cell dark:text-zinc-300">
                    {row.awayRecord}
                  </td>

                  {/* Last 10 */}
                  <td className="px-3 py-3.5 text-right">
                    <Last10Visual raw={row.last10} />
                  </td>

                  {/* Diff Pill */}
                  <td className="px-3 py-3.5 text-right tabular-nums">
                    <span
                      className={`inline-flex min-w-[46px] justify-center rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                        row.diffNum > 0
                          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300'
                          : row.diffNum < 0
                          ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/16 dark:text-rose-300'
                          : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {row.diff}
                    </span>
                  </td>

                  {/* Streak */}
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        row.isWinStreak
                          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {row.streak}
                    </span>
                  </td>
                </tr>
              </Fragment>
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
      <div className="space-y-3 py-4">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="h-13 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      className="space-y-4"
    >
      {/* Top Controls: View Mode + Conference / Scope Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
            {[
              { id: 'table' as const, label: '积分榜单', shortLabel: '榜单', icon: ListOrdered },
              { id: 'quadrant' as const, label: '攻防象限图', shortLabel: '攻防象限', icon: Compass },
            ].map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`relative flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3.5 sm:text-[13px] ${
                    active
                      ? 'text-zinc-900 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="standings-mode-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                      className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span className="relative z-10 sm:hidden">{item.shortLabel}</span>
                  <span className="relative z-10 hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Sub Filter */}
          {mode === 'table' ? (
            <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
              {[
                { id: 'west' as const, label: '西部联盟', shortLabel: '西部' },
                { id: 'east' as const, label: '东部联盟', shortLabel: '东部' },
              ].map((item) => {
                const active = conf === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConf(item.id)}
                    className={`relative rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-4 sm:text-[13px] ${
                      active
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="standings-conf-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                      />
                    )}
                    <span className="relative z-10 sm:hidden">{item.shortLabel}</span>
                    <span className="relative z-10 hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
              {[
                { id: 'all' as const, label: '全联盟 30 队', shortLabel: '全联盟' },
                { id: 'west' as const, label: '仅看西部', shortLabel: '西部' },
                { id: 'east' as const, label: '仅看东部', shortLabel: '东部' },
              ].map((item) => {
                const active = quadScope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQuadScope(item.id)}
                    className={`relative rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[13px] ${
                      active
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="standings-quad-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                      />
                    )}
                    <span className="relative z-10 sm:hidden">{item.shortLabel}</span>
                    <span className="relative z-10 hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {mode === 'table' && (
          <div className="flex items-center gap-4 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
              1-6 直通季后赛
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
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
