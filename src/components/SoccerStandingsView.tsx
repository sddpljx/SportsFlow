import { Fragment, useState } from 'react';
import { motion } from 'motion/react';
import { Award, ChevronRight, GitBranch, ListOrdered, Star } from 'lucide-react';
import type {
  SoccerLeaderRow,
  SoccerLeagueKey,
  SoccerPlayerSeed,
  SoccerStandingRow,
  SoccerStandingsResponse,
  SoccerTeamHubSeed,
  SoccerZoneType,
} from '../types/soccer';
import type { FavoriteTeam } from '../types/user';

interface SoccerStandingsViewProps {
  league: SoccerLeagueKey;
  onSelectLeague: (lg: SoccerLeagueKey) => void;
  data: SoccerStandingsResponse | null;
  loading: boolean;
  error: string | null;
  isFavoriteTeam?: (teamId: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
  onInspectPlayer?: (seed: SoccerPlayerSeed) => void;
}

const STANDINGS_LEAGUES: { id: SoccerLeagueKey; label: string; dot: string }[] = [
  { id: 'ucl', label: '欧冠', dot: '#3b82f6' },
  { id: 'epl', label: '英超', dot: '#7c3aed' },
  { id: 'laliga', label: '西甲', dot: '#ef4444' },
  { id: 'seriea', label: '意甲', dot: '#0284c7' },
  { id: 'bundesliga', label: '德甲', dot: '#dc2626' },
  { id: 'ligue1', label: '法甲', dot: '#2563eb' },
];

function zoneStyle(type: SoccerZoneType) {
  switch (type) {
    case 'ucl':
      return {
        dotCls: 'bg-emerald-500',
        textCls: 'text-emerald-700 dark:text-emerald-300',
        rowCls: 'bg-emerald-500/[0.04] dark:bg-emerald-400/[0.06]',
        rankCls: 'bg-emerald-500 text-white shadow-2xs',
      };
    case 'ucl_qual':
    case 'playoff_seeded':
      return {
        dotCls: 'bg-teal-500',
        textCls: 'text-teal-700 dark:text-teal-300',
        rowCls: 'bg-teal-500/[0.04] dark:bg-teal-400/[0.06]',
        rankCls: 'bg-teal-500/16 text-teal-700 dark:text-teal-300',
      };
    case 'uel':
    case 'playoff_unseeded':
      return {
        dotCls: 'bg-sky-500',
        textCls: 'text-sky-700 dark:text-sky-300',
        rowCls: 'bg-sky-500/[0.04] dark:bg-sky-400/[0.06]',
        rankCls: 'bg-sky-500/16 text-sky-700 dark:text-sky-300',
      };
    case 'uecl':
      return {
        dotCls: 'bg-indigo-500',
        textCls: 'text-indigo-700 dark:text-indigo-300',
        rowCls: 'bg-indigo-500/[0.04] dark:bg-indigo-400/[0.06]',
        rankCls: 'bg-indigo-500/16 text-indigo-700 dark:text-indigo-300',
      };
    case 'relegation_playoff':
      return {
        dotCls: 'bg-amber-500',
        textCls: 'text-amber-700 dark:text-amber-300',
        rowCls: 'bg-amber-500/[0.045] dark:bg-amber-400/[0.06]',
        rankCls: 'bg-amber-500/16 text-amber-700 dark:text-amber-300',
      };
    case 'relegation':
    case 'eliminated':
      return {
        dotCls: 'bg-rose-500',
        textCls: 'text-rose-600 dark:text-rose-300',
        rowCls: 'bg-rose-500/[0.04] dark:bg-rose-400/[0.06]',
        rankCls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
      };
    default:
      return {
        dotCls: 'bg-zinc-400',
        textCls: 'text-zinc-500 dark:text-zinc-400',
        rowCls: 'bg-zinc-100/60 dark:bg-zinc-800/45',
        rankCls: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400',
      };
  }
}

function StandingsTable({
  rows,
  leagueKey,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectTeam,
}: {
  rows: SoccerStandingRow[];
  leagueKey: SoccerLeagueKey;
  isFavoriteTeam?: (id: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
}) {
  const maxPts = Math.max(1, rows[0]?.points || 1);

  return (
    <div className="overflow-x-auto rounded-3xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full border-collapse text-[13px] sm:text-sm">
        <thead>
          <tr className="border-b border-zinc-200/80 bg-zinc-50/90 text-xs font-bold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <th className="sticky left-0 z-10 min-w-[162px] bg-zinc-50 px-3 py-2.5 text-left whitespace-nowrap sm:min-w-[224px] sm:px-4 sm:py-3 dark:bg-zinc-800/95">
              排名 / 俱乐部（点击看赛程阵容）
            </th>
            <th className="px-2.5 py-3 text-right whitespace-nowrap">赛</th>
            <th className="px-3 py-3 text-right whitespace-nowrap">胜 - 平 - 负</th>
            <th className="hidden px-3 py-3 text-right whitespace-nowrap sm:table-cell">
              进 / 失球
            </th>
            <th className="px-3 py-3 text-right whitespace-nowrap">净胜球</th>
            <th className="px-4 py-3 text-right whitespace-nowrap">积分</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const prevZone = idx > 0 ? rows[idx - 1].zone.labelCn : null;
            const showZoneBanner =
              row.zone.labelCn !== prevZone &&
              (idx === 0 || row.zone.type !== 'none' || rows[idx - 1]?.zone.type !== 'none');
            const st = zoneStyle(row.zone.type);
            const fav = Boolean(isFavoriteTeam?.(row.team.id));
            const ptsRatio = Math.min(100, Math.round((row.points / maxPts) * 100));

            return (
              <Fragment key={row.team.id}>
                {showZoneBanner && (
                  <tr
                    className={`border-b border-zinc-100 text-xs font-bold dark:border-zinc-800/80 ${st.rowCls}`}
                  >
                    <td colSpan={6} className={`px-4 py-2 ${st.textCls}`}>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${st.dotCls}`} />
                        <span>{row.zone.labelCn}</span>
                      </div>
                    </td>
                  </tr>
                )}

                <tr
                  onClick={() =>
                    onInspectTeam?.({
                      id: row.team.id,
                      nameCn: row.team.fullNameCn,
                      logo: row.team.logo,
                      color: row.team.color,
                      leagueKey,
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
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${st.rankCls}`}
                      >
                        {row.rank}
                      </span>
                      <div
                        style={{ backgroundColor: `${row.team.color}12` }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl p-1 dark:bg-zinc-800"
                      >
                        {row.team.logo && (
                          <img
                            src={row.team.logo}
                            alt={row.team.nameCn}
                            loading="lazy"
                            className="h-full w-full object-contain"
                          />
                        )}
                      </div>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-extrabold text-zinc-900 group-hover:underline dark:text-zinc-50">
                          {row.team.nameCn}
                        </span>
                        {onToggleFavorite && row.team.id && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite({
                                sport: 'soccer',
                                teamKey: row.team.id,
                                teamName: row.team.nameCn,
                                teamLogo: row.team.logo,
                              });
                            }}
                            aria-label={
                              fav ? `取消关注${row.team.nameCn}` : `关注${row.team.nameCn}`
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
                    </div>
                  </td>

                  <td className="px-2.5 py-3.5 text-right font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
                    {row.played}
                  </td>

                  <td className="px-3 py-3.5 text-right font-bold whitespace-nowrap text-zinc-800 tabular-nums dark:text-zinc-200">
                    {row.wins} - {row.draws} - {row.losses}
                  </td>

                  <td className="hidden px-3 py-3.5 text-right whitespace-nowrap tabular-nums sm:table-cell">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {row.goalsFor}
                    </span>
                    <span className="mx-1 text-zinc-300 dark:text-zinc-600">/</span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {row.goalsAgainst}
                    </span>
                  </td>

                  <td className="px-3 py-3.5 text-right tabular-nums">
                    <span
                      className={`inline-flex min-w-[42px] justify-center rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                        row.goalDiff > 0
                          ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300'
                          : row.goalDiff < 0
                          ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/16 dark:text-rose-300'
                          : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {row.goalDiffDisplay}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 text-right tabular-nums">
                    <div className="inline-flex flex-col items-end gap-1">
                      <span className="score-display text-base font-black leading-none text-zinc-950 dark:text-white">
                        {row.points}
                      </span>
                      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          style={{
                            width: `${ptsRatio}%`,
                            backgroundColor:
                              row.zone.type === 'ucl' ? '#10b981' : row.team.color,
                          }}
                          className="h-full rounded-full opacity-90"
                        />
                      </div>
                    </div>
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

function ScorersAssistsBoard({
  scorers,
  assists,
  seasonLabel,
  leagueKey,
  onInspectTeam,
  onInspectPlayer,
}: {
  scorers: SoccerLeaderRow[];
  assists: SoccerLeaderRow[];
  seasonLabel: string;
  leagueKey: SoccerLeagueKey;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
  onInspectPlayer?: (seed: SoccerPlayerSeed) => void;
}) {
  const [cat, setCat] = useState<'goals' | 'assists'>('goals');
  const list = cat === 'goals' ? scorers : assists;
  const maxVal = Math.max(1, list[0]?.value || 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-zinc-200/75 p-0.5 dark:bg-zinc-800/90">
          {[
            { id: 'goals' as const, label: '⚽ 射手榜 (进球)' },
            { id: 'assists' as const, label: '🎯 助攻榜 (助攻)' },
          ].map((item) => {
            const active = cat === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCat(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? 'bg-zinc-900 text-white shadow-2xs dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-semibold text-zinc-400 tabular-nums">
          {seasonLabel} · 点击球员查看多线档案 · 点击队名看俱乐部
        </span>
      </div>

      {list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-200 bg-white/60 py-14 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
          暂无当前赛季球员单项榜数据
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/75">
            {list.map((row) => {
              const barPct = Math.min(100, Math.round((row.value / maxVal) * 100));
              const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(row.playerId));
              return (
                <div
                  key={`${cat}-${row.playerId}`}
                  onClick={() => {
                    if (!canInspect) return;
                    onInspectPlayer?.({
                      id: row.playerId,
                      name: row.name,
                      nameCn: row.nameCn,
                      jersey: row.jersey,
                      teamId: row.teamId,
                      teamNameCn: row.teamNameCn,
                      teamLogo: row.teamLogo,
                      teamColor: row.teamColor,
                    });
                  }}
                  className={`group flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-zinc-50/90 sm:px-5 sm:py-3.5 dark:hover:bg-zinc-800/45 ${
                    canInspect ? 'cursor-pointer' : ''
                  }`}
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

                    <div
                      style={{ backgroundColor: `${row.teamColor}16` }}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-zinc-200/60 p-1.5 dark:border-zinc-700/60 dark:bg-zinc-800"
                    >
                      {row.teamLogo ? (
                        <img
                          src={row.teamLogo}
                          alt={row.teamNameCn}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-xs font-black">{row.jersey || '9'}</span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-zinc-900 group-hover:underline sm:text-[15px] dark:text-white">
                          {row.nameCn}
                        </span>
                        {row.jersey && (
                          <span className="text-xs font-semibold text-zinc-400 tabular-nums">
                            #{row.jersey}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (row.teamId) {
                              onInspectTeam?.({
                                id: row.teamId,
                                nameCn: row.teamNameCn,
                                logo: row.teamLogo,
                                color: row.teamColor,
                                leagueKey,
                              });
                            }
                          }}
                          className="font-semibold text-zinc-700 hover:underline dark:text-zinc-300"
                        >
                          {row.teamNameCn}
                        </button>
                        <span className="tabular-nums">出场 {row.appearances}</span>
                        {cat === 'goals' && row.assists > 0 && (
                          <span className="tabular-nums text-zinc-400">
                            · 助攻 {row.assists}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1 tabular-nums">
                    <div>
                      <span className="score-display text-lg font-black text-zinc-950 sm:text-xl dark:text-white">
                        {row.value}
                      </span>
                      <span className="ml-1 text-xs font-semibold text-zinc-400">
                        {cat === 'goals' ? '球' : '助'}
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
      )}
    </div>
  );
}

function QualificationProjectionView({
  rows,
  leagueKey,
  leagueNameCn,
  isFavoriteTeam,
  onInspectTeam,
}: {
  rows: SoccerStandingRow[];
  leagueKey: SoccerLeagueKey;
  leagueNameCn: string;
  isFavoriteTeam?: (id: string) => boolean;
  onInspectTeam?: (seed: SoccerTeamHubSeed) => void;
}) {
  const byRank = (r: number) => rows.find((x) => x.rank === r);

  const renderClubChip = (entry: SoccerStandingRow | undefined, badgeCls: string) => {
    if (!entry) return null;
    const fav = Boolean(isFavoriteTeam?.(entry.team.id));
    return (
      <button
        key={entry.team.id}
        type="button"
        onClick={() =>
          onInspectTeam?.({
            id: entry.team.id,
            nameCn: entry.team.fullNameCn,
            logo: entry.team.logo,
            color: entry.team.color,
            leagueKey,
          })
        }
        className={`group flex w-full items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-white px-3 py-2.5 text-left transition hover:border-zinc-300 hover:shadow-2xs dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 ${
          fav ? 'ring-1 ring-amber-400/50' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black tabular-nums ${badgeCls}`}
          >
            {entry.rank}
          </span>
          {entry.team.logo && (
            <img
              src={entry.team.logo}
              alt={entry.team.nameCn}
              className="h-5 w-5 shrink-0 object-contain"
            />
          )}
          <span className="truncate text-xs font-extrabold text-zinc-900 group-hover:underline sm:text-sm dark:text-white">
            {entry.team.nameCn}
          </span>
          {fav && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />}
        </div>
        <div className="flex shrink-0 items-center gap-1 text-xs font-black text-zinc-700 tabular-nums dark:text-zinc-200">
          <span>{entry.points}分</span>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-600" />
        </div>
      </button>
    );
  };

  if (leagueKey === 'ucl') {
    const playoffPods = [
      { title: '附加赛分区 A · 9/10名 vs 23/24名', seeds: [9, 10], unseeded: [23, 24] },
      { title: '附加赛分区 B · 11/12名 vs 21/22名', seeds: [11, 12], unseeded: [21, 22] },
      { title: '附加赛分区 C · 13/14名 vs 19/20名', seeds: [13, 14], unseeded: [19, 20] },
      { title: '附加赛分区 D · 15/16名 vs 17/18名', seeds: [15, 16], unseeded: [17, 18] },
    ];

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-zinc-200/80 bg-white/80 px-4 py-3 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
          按照欧足联 <strong className="text-zinc-800 dark:text-zinc-100">36 队瑞士轮新赛制</strong>{' '}
          实时推演：第 1–8 名直通 16 强淘汰赛；第 9–24 名按排名顺位两两分组进行两回合淘汰赛附加赛，争夺剩余 8 个 16 强席位。
        </div>

        {/* Direct R16 Seeds */}
        <div className="space-y-3 rounded-3xl border border-emerald-500/30 bg-emerald-500/[0.03] p-4 sm:p-5 dark:border-emerald-400/25 dark:bg-emerald-400/[0.04]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              直通 16 强种子席位 (TOP 1–8)
            </span>
            <span className="text-[11px] font-semibold text-zinc-400">免踢附加赛 · 次回合主场优势</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((r) =>
              renderClubChip(byRank(r), 'bg-emerald-500 text-white')
            )}
          </div>
        </div>

        {/* Swiss Knockout Playoff Pods */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {playoffPods.map((pod) => (
            <div
              key={pod.title}
              className="space-y-2.5 rounded-3xl border border-sky-500/25 bg-sky-500/[0.025] p-4 dark:border-sky-400/20 dark:bg-sky-400/[0.04]"
            >
              <div className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                {pod.title}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                    种子队（先客后主）
                  </div>
                  {pod.seeds.map((r) =>
                    renderClubChip(byRank(r), 'bg-teal-500/20 text-teal-700 dark:text-teal-300')
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                    非种子潜在对手
                  </div>
                  {pod.unseeded.map((r) =>
                    renderClubChip(byRank(r), 'bg-sky-500/20 text-sky-700 dark:text-sky-300')
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Domestic League European Spots & Relegation Map
  const uclClubs = rows.filter(
    (r) => r.zone.type === 'ucl' || r.zone.type === 'ucl_qual'
  );
  const euroClubs = rows.filter(
    (r) => r.zone.type === 'uel' || r.zone.type === 'uecl'
  );
  const relClubs = rows.filter(
    (r) => r.zone.type === 'relegation' || r.zone.type === 'relegation_playoff'
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-zinc-200/80 bg-white/80 px-4 py-3 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
        当前 <strong className="text-zinc-800 dark:text-zinc-100">{leagueNameCn}</strong>{' '}
        实时争冠欧战席位与保级生死线概览。
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-2.5 rounded-3xl border border-emerald-500/30 bg-emerald-500/[0.03] p-4 dark:border-emerald-400/25">
          <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
            争冠与欧冠席位区
          </div>
          <div className="space-y-2">
            {uclClubs.map((r) => renderClubChip(r, 'bg-emerald-500 text-white'))}
          </div>
        </div>

        <div className="space-y-2.5 rounded-3xl border border-sky-500/30 bg-sky-500/[0.03] p-4 dark:border-sky-400/25">
          <div className="text-sm font-extrabold text-sky-700 dark:text-sky-300">
            欧联杯 / 欧协联资格区
          </div>
          <div className="space-y-2">
            {euroClubs.map((r) =>
              renderClubChip(r, 'bg-sky-500/20 text-sky-700 dark:text-sky-300')
            )}
          </div>
        </div>

        <div className="space-y-2.5 rounded-3xl border border-rose-500/30 bg-rose-500/[0.03] p-4 dark:border-rose-400/25">
          <div className="text-sm font-extrabold text-rose-600 dark:text-rose-300">
            保级附加赛与降级危险区
          </div>
          <div className="space-y-2">
            {relClubs.map((r) =>
              renderClubChip(r, 'bg-rose-500/20 text-rose-600 dark:text-rose-300')
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SoccerStandingsView({
  league,
  onSelectLeague,
  data,
  loading,
  error,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectTeam,
  onInspectPlayer,
}: SoccerStandingsViewProps) {
  const [mode, setMode] = useState<'table' | 'leaders' | 'projection'>('table');

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      className="space-y-4"
    >
      {/* Top Controls: Competition Selector + Sub-Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
          {STANDINGS_LEAGUES.map((lg) => {
            const active = league === lg.id;
            return (
              <button
                key={lg.id}
                type="button"
                onClick={() => onSelectLeague(lg.id)}
                className={`relative flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[13px] ${
                  active
                    ? 'text-zinc-900 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="soccer-standings-lg-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                  />
                )}
                <span
                  style={{ backgroundColor: lg.dot }}
                  className="relative z-10 h-2 w-2 rounded-full"
                />
                <span className="relative z-10">{lg.label}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
          {[
            { id: 'table' as const, label: '积分榜', icon: ListOrdered },
            { id: 'leaders' as const, label: '射手/助攻榜', icon: Award },
            {
              id: 'projection' as const,
              label: league === 'ucl' ? '淘汰赛推演' : '欧战/保级图',
              icon: GitBranch,
            },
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
                    layoutId="soccer-standings-mode-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main View Body */}
      {loading && !data ? (
        <div className="space-y-2.5 py-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="h-13 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
            />
          ))}
        </div>
      ) : error && !data ? (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      ) : data ? (
        mode === 'table' ? (
          <StandingsTable
            rows={data.rows}
            leagueKey={league}
            isFavoriteTeam={isFavoriteTeam}
            onToggleFavorite={onToggleFavorite}
            onInspectTeam={onInspectTeam}
          />
        ) : mode === 'leaders' ? (
          <ScorersAssistsBoard
            scorers={data.scorers}
            assists={data.assists}
            seasonLabel={data.seasonLabel}
            leagueKey={league}
            onInspectTeam={onInspectTeam}
            onInspectPlayer={onInspectPlayer}
          />
        ) : (
          <QualificationProjectionView
            rows={data.rows}
            leagueKey={league}
            leagueNameCn={data.leagueNameCn}
            isFavoriteTeam={isFavoriteTeam}
            onInspectTeam={onInspectTeam}
          />
        )
      ) : null}
    </motion.div>
  );
}
