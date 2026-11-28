import { Fragment, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  ChevronRight,
  Compass,
  GitBranch,
  ListOrdered,
  Star,
} from 'lucide-react';
import type {
  NbaLeaderCategoryKey,
  NbaLeadersResponse,
  NbaTeamHubSeed,
  PlayerCardSeed,
  StandingEntry,
  StandingsResponse,
} from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import { NbaQuadrantChart } from './NbaQuadrantChart';
import { NbaPositionBadge, PlayerHeadshot } from './PositionBadge';

interface StandingsViewProps {
  data: StandingsResponse | null;
  loading: boolean;
  error: string | null;
  leadersData?: NbaLeadersResponse | null;
  leadersLoading?: boolean;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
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
  onInspectTeam,
}: {
  entries: StandingEntry[];
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full border-collapse text-[13px] sm:text-sm">
        <thead>
          <tr className="border-b border-zinc-200/80 bg-zinc-50/90 text-xs font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <th className="sticky left-0 z-10 min-w-[154px] bg-zinc-50 px-3 py-2.5 text-left whitespace-nowrap sm:min-w-[220px] sm:px-4 sm:py-3 dark:bg-zinc-800/95">
              排名 / 球队（点击看赛程）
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
                    <td colSpan={10} className={`px-4 py-2 ${zoneHeader.textCls}`}>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${zoneHeader.dotCls}`} />
                        <span>{zoneHeader.title}</span>
                      </div>
                    </td>
                  </tr>
                )}

                <tr
                  onClick={() =>
                    onInspectTeam?.({
                      id: row.team.id,
                      abbr: row.team.abbr,
                      nameCn: row.team.fullNameCn,
                      logo: row.team.logo,
                      color: row.team.color,
                    })
                  }
                  className={`group border-b border-zinc-100 transition-colors last:border-b-0 hover:bg-zinc-50/95 dark:border-zinc-800/70 dark:hover:bg-zinc-800/40 ${
                    onInspectTeam ? 'cursor-pointer' : ''
                  } ${fav ? 'bg-amber-50/50 dark:bg-amber-500/[0.06]' : ''}`}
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
                          <span className="font-extrabold whitespace-nowrap text-zinc-900 group-hover:underline dark:text-zinc-50">
                            {row.team.nameCn}
                          </span>
                          <span className="hidden text-xs font-semibold text-zinc-400 lg:inline dark:text-zinc-500">
                            {row.team.abbr}
                          </span>
                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite({
                                  sport: 'nba',
                                  teamKey: row.team.abbr,
                                  teamName: row.team.nameCn,
                                  teamLogo: row.team.logo,
                                });
                              }}
                              aria-label={
                                fav ? `取消关注${row.team.nameCn}` : `关注${row.team.nameCn}`
                              }
                              className={`rounded-full p-0.5 transition active:scale-90 ${
                                fav
                                  ? 'text-amber-400'
                                  : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600 dark:hover:text-amber-400'
                              }`}
                            >
                              <Star className={`h-4 w-4 ${fav ? 'fill-amber-400' : ''}`} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="score-display px-3 py-3.5 text-right text-sm font-black whitespace-nowrap tabular-nums text-zinc-900 dark:text-zinc-100">
                    {row.wins} - {row.losses}
                  </td>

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

                  <td className="px-2.5 py-3.5 text-right text-[13px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                    {row.gamesBehind}
                  </td>

                  <td className="hidden px-3 py-3.5 text-right whitespace-nowrap tabular-nums md:table-cell">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {row.ppg}
                    </span>
                    <span className="mx-1 text-zinc-300 dark:text-zinc-600">/</span>
                    <span className="text-zinc-500 dark:text-zinc-400">{row.oppPpg}</span>
                  </td>

                  <td className="hidden px-2.5 py-3.5 text-right text-[13px] font-medium tabular-nums text-zinc-600 sm:table-cell dark:text-zinc-300">
                    {row.homeRecord}
                  </td>
                  <td className="hidden px-2.5 py-3.5 text-right text-[13px] font-medium tabular-nums text-zinc-600 sm:table-cell dark:text-zinc-300">
                    {row.awayRecord}
                  </td>

                  <td className="px-3 py-3.5 text-right">
                    <Last10Visual raw={row.last10} />
                  </td>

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

function PlayoffBracketSimulation({
  entries,
  confTitle,
  isFavoriteTeam,
  onInspectTeam,
}: {
  entries: StandingEntry[];
  confTitle: string;
  isFavoriteTeam?: (abbr: string) => boolean;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
}) {
  const bySeed = (s: number) => entries.find((e) => e.seed === s);

  const renderSlot = (entry: StandingEntry | undefined, placeholder: string, badgeCls: string) => {
    if (!entry) {
      return (
        <div className="flex items-center justify-between px-3 py-2.5 text-xs font-semibold text-zinc-400">
          <span>{placeholder}</span>
        </div>
      );
    }
    const fav = Boolean(isFavoriteTeam?.(entry.team.abbr));
    return (
      <button
        type="button"
        onClick={() =>
          onInspectTeam?.({
            id: entry.team.id,
            abbr: entry.team.abbr,
            nameCn: entry.team.fullNameCn,
            logo: entry.team.logo,
            color: entry.team.color,
          })
        }
        className={`group flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60 ${
          fav ? 'bg-amber-50/50 dark:bg-amber-500/[0.06]' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black tabular-nums ${badgeCls}`}
          >
            {entry.seed}
          </span>
          <img
            src={entry.team.logo}
            alt={entry.team.nameCn}
            className="h-6 w-6 shrink-0 object-contain"
          />
          <span className="truncate text-sm font-extrabold text-zinc-900 group-hover:underline dark:text-white">
            {entry.team.nameCn}
          </span>
          {fav && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs font-bold tabular-nums text-zinc-500 dark:text-zinc-400">
          <span>
            {entry.wins}-{entry.losses}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-600 dark:text-zinc-600" />
        </div>
      </button>
    );
  };

  const firstRoundPairs: {
    topSeed: number;
    botSeed: number;
    botPlaceholder: string;
    note: string;
  }[] = [
    { topSeed: 1, botSeed: 8, botPlaceholder: '附加赛第8号种子', note: '1号种子 vs 附加赛第8' },
    { topSeed: 4, botSeed: 5, botPlaceholder: '#5', note: '首轮焦点强强对话' },
    { topSeed: 3, botSeed: 6, botPlaceholder: '#6', note: '直通区卡位对决' },
    { topSeed: 2, botSeed: 7, botPlaceholder: '附加赛第7号种子', note: '2号种子 vs 附加赛第7' },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-zinc-200/80 bg-white/80 px-4 py-3 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
        基于当前 <strong className="text-zinc-800 dark:text-zinc-100">{confTitle}</strong>{' '}
        实时排名推演的附加赛（Play-In 7–10）与季后赛首轮对阵落位。点击任意球队可打开主页查看赛程难度与伤病。
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Play-In Tournament */}
        <div className="space-y-3 rounded-3xl border border-amber-400/35 bg-amber-500/[0.03] p-4 sm:p-5 dark:border-amber-400/25 dark:bg-amber-400/[0.04]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold text-amber-700 dark:text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span>附加赛突围区 · Play-In (7–10)</span>
            </div>
            <span className="text-[11px] font-semibold text-zinc-400">单场定胜负争夺 7/8 号种子</span>
          </div>

          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-100 bg-amber-500/[0.06] px-3 py-1.5 text-[11px] font-bold text-amber-700 dark:border-zinc-800 dark:text-amber-300">
                7/8 名排位战 · 胜者直接锁定第 7 号种子
              </div>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {renderSlot(bySeed(7), '#7', 'bg-amber-500 text-white')}
                {renderSlot(bySeed(8), '#8', 'bg-amber-500/20 text-amber-700 dark:text-amber-300')}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-100 bg-zinc-50 px-3 py-1.5 text-[11px] font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
                9/10 名生死战 · 胜者挑战 7/8 负者争夺第 8 号种子
              </div>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {renderSlot(bySeed(9), '#9', 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}
                {renderSlot(bySeed(10), '#10', 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}
              </div>
            </div>
          </div>
        </div>

        {/* First Round Playoff Bracket */}
        <div className="space-y-3 rounded-3xl border border-emerald-500/30 bg-emerald-500/[0.025] p-4 sm:p-5 dark:border-emerald-400/25 dark:bg-emerald-400/[0.04]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span>季后赛首轮对阵图 · BO7</span>
            </div>
            <span className="text-[11px] font-semibold text-zinc-400">上下半区晋级路径</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {firstRoundPairs.map((pair) => (
              <div
                key={pair.topSeed}
                className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="border-b border-zinc-100 bg-zinc-50/80 px-3 py-1 text-[10.5px] font-bold text-zinc-400 dark:border-zinc-800 dark:bg-zinc-800/50">
                  {pair.note}
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {renderSlot(bySeed(pair.topSeed), `#${pair.topSeed}`, 'bg-emerald-500 text-white')}
                  {renderSlot(
                    bySeed(pair.botSeed),
                    pair.botPlaceholder,
                    pair.botSeed >= 7
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function LeagueLeadersBoard({
  data,
  loading,
  onInspectPlayer,
  onInspectTeam,
}: {
  data?: NbaLeadersResponse | null;
  loading?: boolean;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
  onInspectTeam?: (seed: NbaTeamHubSeed) => void;
}) {
  const [catKey, setCatKey] = useState<NbaLeaderCategoryKey>('pts');

  if (loading && !data) {
    return (
      <div className="space-y-2.5 py-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-14 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
          />
        ))}
      </div>
    );
  }

  const activeCat =
    data?.categories.find((c) => c.key === catKey) || data?.categories[0];
  if (!activeCat) {
    return (
      <div className="py-12 text-center text-sm text-zinc-400">
        暂无本赛季个人单项数据榜
      </div>
    );
  }

  const topVal = Math.max(1, activeCat.rows[0]?.value || 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
          {(data?.categories ?? []).map((cat) => {
            const active = cat.key === activeCat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCatKey(cat.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition ${
                  active
                    ? 'bg-zinc-900 text-white shadow-2xs dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-white text-zinc-600 ring-1 ring-zinc-200/80 hover:text-zinc-900 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-800 dark:hover:text-white'
                }`}
              >
                {cat.shortLabelCn}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-semibold text-zinc-400 tabular-nums">
          {data?.seasonLabel} · 点击球员查看近10场趋势
        </span>
      </div>

      <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/75">
          {activeCat.rows.map((row) => {
            const barPct = Math.min(100, Math.round((row.value / topVal) * 100));
            return (
              <div
                key={`${activeCat.key}-${row.playerId}`}
                onClick={() =>
                  onInspectPlayer?.({
                    id: row.playerId,
                    name: row.name,
                    nameCn: row.nameCn,
                    headshot: row.headshot,
                    jersey: row.jersey,
                    position: row.position,
                    teamAbbr: row.teamAbbr,
                    teamNameCn: row.teamNameCn,
                    teamColor: row.teamColor,
                  })
                }
                className="group flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition hover:bg-zinc-50/95 sm:px-5 sm:py-3.5 dark:hover:bg-zinc-800/45"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-black tabular-nums ${
                      row.rank === 1
                        ? 'bg-amber-500 text-white shadow-2xs'
                        : row.rank <= 3
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {row.rank}
                  </span>

                  <PlayerHeadshot
                    src={row.headshot}
                    nameCn={row.nameCn}
                    teamColor={row.teamColor}
                    sizeClass="h-10 w-10 sm:h-11 sm:w-11"
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-zinc-900 group-hover:underline sm:text-[15px] dark:text-white">
                        {row.nameCn}
                      </span>
                      {row.position && (
                        <NbaPositionBadge position={row.position} size="xs" showCode={false} />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                      <button
                        type="button"
                        onClick={(e) => {
                          if (!onInspectTeam) return;
                          e.stopPropagation();
                          onInspectTeam({
                            abbr: row.teamAbbr,
                            nameCn: row.teamNameCn,
                            logo: row.teamLogo,
                            color: row.teamColor,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-semibold hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <img
                          src={row.teamLogo}
                          alt={row.teamNameCn}
                          className="h-4 w-4 object-contain"
                        />
                        <span>{row.teamNameCn}</span>
                      </button>
                      {row.jersey && <span className="tabular-nums">#{row.jersey}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1 tabular-nums">
                  <div>
                    <span className="score-display text-lg font-black text-zinc-950 sm:text-xl dark:text-white">
                      {row.displayValue}
                    </span>
                    <span className="ml-0.5 text-xs font-semibold text-zinc-400">
                      {activeCat.unitCn}
                    </span>
                  </div>
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100 sm:w-24 dark:bg-zinc-800">
                    <div
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: row.rank === 1 ? '#f59e0b' : row.teamColor,
                      }}
                      className="h-full rounded-full opacity-90"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function StandingsView({
  data,
  loading,
  error,
  leadersData,
  leadersLoading,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectTeam,
  onInspectPlayer,
}: StandingsViewProps) {
  const [mode, setMode] = useState<'table' | 'quadrant' | 'bracket' | 'leaders'>('table');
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
        <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-2.5">
          {/* View Mode Switcher */}
          <div className="no-scrollbar flex max-w-full overflow-x-auto rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
            {[
              {
                id: 'table' as const,
                label: '积分榜单',
                shortLabel: '榜单',
                icon: ListOrdered,
              },
              {
                id: 'bracket' as const,
                label: '季后赛对阵',
                shortLabel: '对阵图',
                icon: GitBranch,
              },
              {
                id: 'leaders' as const,
                label: '球员数据王',
                shortLabel: '数据王',
                icon: Award,
              },
              {
                id: 'quadrant' as const,
                label: '攻防象限图',
                shortLabel: '象限',
                icon: Compass,
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`relative flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3.5 sm:text-[13px] ${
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
          {(mode === 'table' || mode === 'bracket') && (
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
          )}

          {mode === 'quadrant' && (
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
          onInspectTeam={onInspectTeam}
        />
      ) : mode === 'bracket' ? (
        <PlayoffBracketSimulation
          entries={conf === 'west' ? data.west : data.east}
          confTitle={conf === 'west' ? '西部联盟' : '东部联盟'}
          isFavoriteTeam={isFavoriteTeam}
          onInspectTeam={onInspectTeam}
        />
      ) : mode === 'leaders' ? (
        <LeagueLeadersBoard
          data={leadersData}
          loading={leadersLoading}
          onInspectPlayer={onInspectPlayer}
          onInspectTeam={onInspectTeam}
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
