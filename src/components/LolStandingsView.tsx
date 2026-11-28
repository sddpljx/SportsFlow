import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, GitBranch, ListOrdered, Star } from 'lucide-react';
import type {
  LolBracketMatch,
  LolBracketStage,
  LolMatchCardData,
  LolStandingGroup,
  LolStandingsResponse,
  LolTeamHubSeed,
} from '../types/lol';
import type { FavoriteTeam } from '../types/user';

interface LolStandingsViewProps {
  data: LolStandingsResponse | null;
  loading: boolean;
  error: string | null;
  noSpoiler?: boolean;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onSelectMatch?: (match: LolMatchCardData) => void;
  onInspectTeam?: (seed: LolTeamHubSeed) => void;
}

function GroupCard({
  group,
  isFavoriteTeam,
  onToggleFavorite,
  onInspectTeam,
}: {
  group: LolStandingGroup;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onInspectTeam?: (seed: LolTeamHubSeed) => void;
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

                    <button
                      type="button"
                      disabled={!onInspectTeam || row.team.code === 'TBD'}
                      onClick={() =>
                        onInspectTeam?.({
                          code: row.team.code,
                          id: row.team.id,
                          name: row.team.name,
                          logo: row.team.logo,
                        })
                      }
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 p-1.5 ring-1 ring-black/10 transition hover:scale-105 disabled:cursor-default sm:h-9 sm:w-9 dark:bg-zinc-800 dark:ring-white/10"
                    >
                      {row.team.logo && (
                        <img
                          src={row.team.logo}
                          alt={row.team.code}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!onInspectTeam || row.team.code === 'TBD'}
                          onClick={() =>
                            onInspectTeam?.({
                              code: row.team.code,
                              id: row.team.id,
                              name: row.team.name,
                              logo: row.team.logo,
                            })
                          }
                          className="text-sm font-extrabold whitespace-nowrap text-zinc-900 hover:underline disabled:cursor-default disabled:no-underline sm:text-[15px] dark:text-zinc-50"
                        >
                          {row.team.code}
                        </button>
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

function BracketMatchNode({
  match,
  leagueName,
  stageName,
  noSpoiler,
  isFavoriteTeam,
  onSelectMatch,
}: {
  match: LolBracketMatch;
  leagueName: string;
  stageName: string;
  noSpoiler?: boolean;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onSelectMatch?: (card: LolMatchCardData) => void;
}) {
  const isCompleted = match.state === 'completed';
  const isLive = match.state === 'inProgress';
  const masked = Boolean(noSpoiler && (isCompleted || isLive));
  const aFav = match.teamA.code !== 'TBD' && Boolean(isFavoriteTeam?.(match.teamA.code));
  const bFav = match.teamB.code !== 'TBD' && Boolean(isFavoriteTeam?.(match.teamB.code));
  const canOpen =
    Boolean(onSelectMatch) &&
    match.teamA.code !== 'TBD' &&
    match.teamB.code !== 'TBD' &&
    (isCompleted || isLive);

  const openDetail = () => {
    if (!canOpen || !onSelectMatch) return;
    onSelectMatch({
      id: match.id,
      startTimeIso: '',
      beijingDate: '',
      beijingTime: '',
      state: match.state,
      statusText: isLive ? '进行中' : isCompleted ? '已结束' : '待定',
      leagueSlug: leagueName.toLowerCase(),
      leagueName,
      leagueLogo: '',
      blockName: stageName,
      bestOf: match.bestOf,
      teamA: {
        id: match.teamA.id,
        code: match.teamA.code,
        name: match.teamA.name,
        logo: match.teamA.logo,
        gameWins: match.teamA.gameWins,
      },
      teamB: {
        id: match.teamB.id,
        code: match.teamB.code,
        name: match.teamB.name,
        logo: match.teamB.logo,
        gameWins: match.teamB.gameWins,
      },
    });
  };

  const renderTeamLine = (t: LolBracketMatch['teamA'], fav: boolean) => {
    const won = !masked && t.outcome === 'win';
    const lost = !masked && t.outcome === 'loss';
    return (
      <div
        className={`flex items-center justify-between gap-2.5 px-3 py-2 ${
          won ? 'bg-emerald-500/[0.05] dark:bg-emerald-400/[0.07]' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900 p-1 ring-1 ring-black/10 dark:bg-zinc-800 dark:ring-white/10">
            {t.logo ? (
              <img src={t.logo} alt={t.code} className="h-full w-full object-contain" />
            ) : (
              <span className="text-[10px] font-bold text-zinc-400">{t.code}</span>
            )}
          </div>
          <span
            className={`truncate text-sm font-extrabold ${
              lost
                ? 'text-zinc-400 dark:text-zinc-500'
                : 'text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {t.code}
          </span>
          {fav && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />}
        </div>

        {masked ? (
          <span className="text-xs font-black tracking-widest text-zinc-400 select-none">
            •
          </span>
        ) : isCompleted || isLive ? (
          <span
            className={`score-display text-base font-black tabular-nums ${
              won
                ? 'text-emerald-600 dark:text-emerald-400'
                : lost
                ? 'text-zinc-400 dark:text-zinc-500'
                : 'text-zinc-800 dark:text-zinc-200'
            }`}
          >
            {t.gameWins}
          </span>
        ) : (
          <span className="text-xs text-zinc-300 dark:text-zinc-600">—</span>
        )}
      </div>
    );
  };

  return (
    <div
      onClick={openDetail}
      role={canOpen ? 'button' : undefined}
      tabIndex={canOpen ? 0 : undefined}
      onKeyDown={(e) => {
        if (canOpen && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          openDetail();
        }
      }}
      className={`group overflow-hidden rounded-2xl border bg-white transition-all dark:bg-zinc-900 ${
        aFav || bFav
          ? 'border-amber-400/60 shadow-xs dark:border-amber-500/40'
          : 'border-zinc-200/85 shadow-2xs dark:border-zinc-800'
      } ${
        canOpen
          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md dark:hover:border-zinc-700'
          : ''
      }`}
    >
      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
        {renderTeamLine(match.teamA, aFav)}
        {renderTeamLine(match.teamB, bFav)}
      </div>
      {canOpen && (
        <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/80 px-3 py-1 text-[11px] font-semibold text-zinc-400 group-hover:text-zinc-700 dark:border-zinc-800/80 dark:bg-zinc-800/45 dark:group-hover:text-zinc-200">
          <span>BO{match.bestOf} 系列赛</span>
          <span className="inline-flex items-center gap-0.5">
            <span>对局复盘</span>
            <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      )}
    </div>
  );
}

function BracketStageView({
  stages,
  leagueLabel,
  noSpoiler,
  isFavoriteTeam,
  onSelectMatch,
}: {
  stages: LolBracketStage[];
  leagueLabel: string;
  noSpoiler?: boolean;
  isFavoriteTeam?: (teamKey: string) => boolean;
  onSelectMatch?: (card: LolMatchCardData) => void;
}) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    setStageIdx(0);
  }, [stages]);

  const activeStage = stages[stageIdx] ?? stages[0];
  if (!activeStage) return null;

  return (
    <div className="space-y-4">
      {stages.length > 1 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {stages.map((st, idx) => {
            const active = idx === stageIdx;
            return (
              <button
                key={`${st.stageSlug}-${idx}`}
                type="button"
                onClick={() => setStageIdx(idx)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                  active
                    ? 'bg-zinc-900 text-white shadow-2xs dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-white text-zinc-600 ring-1 ring-zinc-200/80 hover:text-zinc-900 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-800 dark:hover:text-white'
                }`}
              >
                {st.stageName}
              </button>
            );
          })}
        </div>
      )}

      <div className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
        {activeStage.rounds.map((round) => (
          <div
            key={round.roundIndex}
            className="flex w-[248px] shrink-0 flex-col gap-3 sm:w-[272px]"
          >
            <div className="flex items-center justify-between rounded-xl bg-zinc-100/90 px-3.5 py-2 text-xs font-extrabold text-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200">
              <span>{round.title}</span>
              <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
                {round.matches.length} 场
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-around gap-3">
              {round.matches.map((m) => (
                <BracketMatchNode
                  key={m.id}
                  match={m}
                  leagueName={leagueLabel}
                  stageName={activeStage.stageName}
                  noSpoiler={noSpoiler}
                  isFavoriteTeam={isFavoriteTeam}
                  onSelectMatch={onSelectMatch}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LolStandingsView({
  data,
  loading,
  error,
  noSpoiler = false,
  isFavoriteTeam,
  onToggleFavorite,
  onSelectMatch,
  onInspectTeam,
}: LolStandingsViewProps) {
  const [league, setLeague] = useState<'lpl' | 'lck' | 'worlds'>('lpl');
  const [subMode, setSubMode] = useState<'groups' | 'bracket'>('groups');

  const activeBlock =
    league === 'lpl' ? data?.lpl : league === 'lck' ? data?.lck : data?.worlds;

  const hasGroups = (activeBlock?.groups?.length ?? 0) > 0;
  const hasBrackets = (activeBlock?.bracketStages?.length ?? 0) > 0;

  useEffect(() => {
    if (!hasGroups && hasBrackets) {
      setSubMode('bracket');
    } else if (hasGroups && !hasBrackets) {
      setSubMode('groups');
    }
  }, [league, hasGroups, hasBrackets]);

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

  if (!data || !activeBlock) return null;

  const leagueLabel =
    league === 'lpl' ? 'LPL' : league === 'lck' ? 'LCK' : '全球总决赛';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* League Switcher */}
          <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
            {[
              { id: 'lpl' as const, label: 'LPL 中国', full: 'LPL 中国赛区' },
              { id: 'lck' as const, label: 'LCK 韩国', full: 'LCK 韩国赛区' },
              { id: 'worlds' as const, label: '全球总决赛', full: '全球总决赛' },
            ].map((item) => {
              const active = league === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLeague(item.id)}
                  className={`relative rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-4 sm:text-[13px] ${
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
                  <span className="relative z-10 sm:hidden">{item.label}</span>
                  <span className="relative z-10 hidden sm:inline">{item.full}</span>
                </button>
              );
            })}
          </div>

          {/* Groups vs Knockout Bracket Switcher */}
          {hasGroups && hasBrackets && (
            <div className="inline-flex rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800/90">
              {[
                { id: 'groups' as const, label: '积分榜', icon: ListOrdered },
                { id: 'bracket' as const, label: '淘汰赛对阵图', icon: GitBranch },
              ].map((m) => {
                const Icon = m.icon;
                const active = subMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSubMode(m.id)}
                    className={`relative flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-[13px] ${
                      active
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="lol-standings-submode-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="text-xs font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
          最新赛段 · {activeBlock.splitTitle}
        </span>
      </div>

      {subMode === 'bracket' && hasBrackets ? (
        <BracketStageView
          stages={activeBlock.bracketStages}
          leagueLabel={leagueLabel}
          noSpoiler={noSpoiler}
          isFavoriteTeam={isFavoriteTeam}
          onSelectMatch={onSelectMatch}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activeBlock.groups.map((grp, i) => (
            <GroupCard
              key={`${grp.groupName}-${i}`}
              group={grp}
              isFavoriteTeam={isFavoriteTeam}
              onToggleFavorite={onToggleFavorite}
              onInspectTeam={onInspectTeam}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
}
