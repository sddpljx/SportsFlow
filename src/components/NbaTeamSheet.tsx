import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  CalendarDays,
  Check,
  ChevronRight,
  EyeOff,
  Flame,
  HeartPulse,
  Share2,
  Star,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  InjurySeverity,
  NbaTeamHubSeed,
  NbaTeamScheduleItem,
  PlayerCardSeed,
} from '../types/nba';
import type { FavoriteTeam } from '../types/user';
import { useNbaTeamHub } from '../hooks/useNbaData';
import {
  JerseyBadge,
  NbaPositionBadge,
  PlayerHeadshot,
} from './PositionBadge';

interface NbaTeamSheetProps {
  seed: NbaTeamHubSeed | null;
  noSpoiler?: boolean;
  isFavoriteTeam?: (abbr: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onSelectGameId?: (gameId: string) => void;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
  onSwitchTeam?: (seed: NbaTeamHubSeed) => void;
  onShareLink?: () => void;
  copiedShare?: boolean;
  onClose: () => void;
}

function severityCls(severity?: InjurySeverity): string {
  switch (severity) {
    case 'out':
      return 'bg-rose-500/12 text-rose-600 ring-1 ring-rose-500/25 dark:bg-rose-500/18 dark:text-rose-300';
    case 'doubtful':
      return 'bg-orange-500/12 text-orange-600 ring-1 ring-orange-500/25 dark:bg-orange-500/18 dark:text-orange-300';
    case 'questionable':
      return 'bg-amber-500/14 text-amber-700 ring-1 ring-amber-500/25 dark:bg-amber-400/18 dark:text-amber-300';
    default:
      return 'bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-400/18 dark:text-emerald-300';
  }
}

function ScheduleRow({
  item,
  noSpoiler,
  onSelectGameId,
  onSwitchTeam,
}: {
  item: NbaTeamScheduleItem;
  noSpoiler?: boolean;
  onSelectGameId?: (id: string) => void;
  onSwitchTeam?: (seed: NbaTeamHubSeed) => void;
}) {
  const isPost = item.state === 'post';
  const isLive = item.state === 'in';
  const masked = Boolean(noSpoiler && (isPost || isLive));

  return (
    <div
      onClick={() => onSelectGameId?.(item.id)}
      role={onSelectGameId ? 'button' : undefined}
      tabIndex={onSelectGameId ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelectGameId && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelectGameId(item.id);
        }
      }}
      className={`group flex items-center justify-between gap-2.5 rounded-2xl border border-zinc-200/80 bg-white px-3.5 py-2.5 transition dark:border-zinc-800 dark:bg-zinc-900 ${
        onSelectGameId
          ? 'cursor-pointer hover:border-zinc-300 hover:bg-zinc-50/80 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60'
          : ''
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <div className="w-12 shrink-0 text-xs tabular-nums">
          <div className="font-extrabold text-zinc-800 dark:text-zinc-100">
            {item.dateShort}
          </div>
          <div className="text-[11px] font-medium text-zinc-400">
            {isLive ? '直播中' : isPost ? '终场' : item.beijingTime}
          </div>
        </div>

        <span
          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
            item.isHome
              ? 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300'
              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
          }`}
        >
          {item.isHome ? '主场' : '客战'}
        </span>

        <button
          type="button"
          onClick={(e) => {
            if (!onSwitchTeam) return;
            e.stopPropagation();
            onSwitchTeam({
              id: item.opponentId,
              abbr: item.opponentAbbr,
              nameCn: item.opponentNameCn,
              logo: item.opponentLogo,
            });
          }}
          title={`切换查看 ${item.opponentNameCn}`}
          className="flex min-w-0 items-center gap-2 rounded-xl px-1.5 py-0.5 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <img
            src={item.opponentLogo}
            alt={item.opponentNameCn}
            loading="lazy"
            className="h-6 w-6 shrink-0 object-contain"
          />
          <span className="truncate text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
            {item.opponentNameCn}
          </span>
          {item.opponentRecord && !masked && (
            <span className="hidden text-xs font-medium text-zinc-400 tabular-nums sm:inline">
              ({item.opponentRecord})
            </span>
          )}
        </button>

        {item.isBackToBack && (
          <span
            title="连续两天作战（背靠背第2场）"
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-700 dark:bg-amber-400/18 dark:text-amber-300"
          >
            <Flame className="h-3 w-3" />
            <span>B2B</span>
          </span>
        )}

        {item.tournamentNote && (
          <span className="hidden shrink-0 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-bold text-amber-700 sm:inline-flex dark:text-amber-300">
            {item.tournamentNote}
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 tabular-nums">
        {masked ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-violet-500/10 px-2 py-0.5 text-xs font-bold text-violet-600 dark:text-violet-300">
            <EyeOff className="h-3 w-3" />
            <span>•••</span>
          </span>
        ) : isPost || isLive ? (
          <>
            {item.result && (
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-xs font-black ${
                  item.result === 'W'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300'
                }`}
              >
                {item.result === 'W' ? '胜' : '负'}
              </span>
            )}
            <span className="score-display text-sm font-black text-zinc-900 dark:text-white">
              {item.teamScore ?? 0} - {item.opponentScore ?? 0}
            </span>
          </>
        ) : (
          <span className="text-xs font-semibold text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200">
            前瞻
          </span>
        )}
        {onSelectGameId && (
          <ChevronRight className="h-4 w-4 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-600 dark:text-zinc-600 dark:group-hover:text-zinc-300" />
        )}
      </div>
    </div>
  );
}

export function NbaTeamSheet({
  seed,
  noSpoiler = false,
  isFavoriteTeam,
  onToggleFavorite,
  onSelectGameId,
  onInspectPlayer,
  onSwitchTeam,
  onShareLink,
  copiedShare = false,
  onClose,
}: NbaTeamSheetProps) {
  const dragControls = useDragControls();
  const [tab, setTab] = useState<'schedule' | 'roster'>('schedule');
  const targetKey = seed?.abbr || seed?.id || null;
  const { data, loading, error } = useNbaTeamHub(targetKey);

  useEffect(() => {
    if (targetKey) {
      setTab('schedule');
    }
  }, [targetKey]);

  // Capture Escape so underlying GameDetailSheet stays open if stacked
  useEffect(() => {
    if (!seed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [seed, onClose]);

  const team = data?.team;
  const abbr = team?.abbr || seed?.abbr || '';
  const nameCn = team?.fullNameCn || seed?.nameCn || abbr;
  const shortNameCn = team?.nameCn || seed?.nameCn || abbr;
  const logo =
    team?.logo ||
    seed?.logo ||
    (abbr
      ? `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${abbr.toLowerCase()}.png`
      : '');
  const accentColor = team?.color || seed?.color || '#10b981';
  const isFav = Boolean(abbr && isFavoriteTeam?.(abbr));
  const b2bCount = (data?.upcomingGames ?? []).filter((g) => g.isBackToBack).length;

  return (
    <AnimatePresence>
      {seed && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center md:items-center md:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 550) {
                onClose();
              }
            }}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-h-[88vh] md:max-w-3xl md:rounded-3xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Mobile Drag Handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-0.5 md:hidden active:cursor-grabbing"
            >
              <div className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            {/* Header */}
            <div className="relative shrink-0 border-b border-zinc-100 px-4 pt-3 pb-4 sm:px-6 md:pt-5 dark:border-zinc-800">
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.09] dark:opacity-[0.16]"
                style={{
                  background: `radial-gradient(circle at 12% 15%, ${accentColor}, transparent 65%)`,
                }}
              />

              <div className="relative flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    style={{ backgroundColor: `${accentColor}15` }}
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-zinc-200/70 p-2 sm:h-16 sm:w-16 dark:border-zinc-700/70 dark:bg-zinc-800"
                  >
                    {logo && (
                      <img src={logo} alt={nameCn} className="h-full w-full object-contain" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-black tracking-tight text-zinc-950 sm:text-xl dark:text-white">
                        {nameCn}
                      </h2>
                      <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {abbr}
                      </span>
                      {onToggleFavorite && abbr && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleFavorite({
                              sport: 'nba',
                              teamKey: abbr,
                              teamName: shortNameCn,
                              teamLogo: logo,
                            })
                          }
                          className={`rounded-full p-1 transition active:scale-90 ${
                            isFav
                              ? 'text-amber-400'
                              : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>

                    {team && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                        {team.conferenceCn && team.seed && (
                          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-extrabold text-white dark:bg-zinc-100 dark:text-zinc-950">
                            {team.conferenceCn.slice(0, 2)} #{team.seed}
                          </span>
                        )}
                        {!noSpoiler && (
                          <>
                            <span className="font-extrabold text-zinc-800 dark:text-zinc-100">
                              {team.record} 胜负
                            </span>
                            {team.streak && team.streak !== '-' && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                  team.isWinStreak
                                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
                                }`}
                              >
                                {team.streak}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {onShareLink && (
                    <button
                      type="button"
                      onClick={onShareLink}
                      title="复制球队主页链接"
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-zinc-100 px-2.5 text-xs font-bold text-zinc-600 transition hover:bg-zinc-200 hover:text-zinc-900 sm:h-9 sm:px-3 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                    >
                      {copiedShare ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          <span className="hidden sm:inline">已复制</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">分享</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="关闭球队主页"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 sm:h-9 sm:w-9 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Season Snapshot Metrics + NBA Cup Card */}
              {team && !noSpoiler && (
                <div className="relative mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-2xl border border-zinc-200/75 bg-white/85 px-3 py-2 tabular-nums dark:border-zinc-800 dark:bg-zinc-800/55">
                    <div className="text-[11px] font-semibold text-zinc-400">主 / 客场战绩</div>
                    <div className="mt-0.5 text-sm font-extrabold text-zinc-900 dark:text-white">
                      {team.homeRecord} · {team.awayRecord}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200/75 bg-white/85 px-3 py-2 tabular-nums dark:border-zinc-800 dark:bg-zinc-800/55">
                    <div className="text-[11px] font-semibold text-zinc-400">场均得 / 失分</div>
                    <div className="mt-0.5 text-sm font-extrabold text-zinc-900 dark:text-white">
                      {team.ppg} / {team.oppPpg}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200/75 bg-white/85 px-3 py-2 tabular-nums dark:border-zinc-800 dark:bg-zinc-800/55">
                    <div className="text-[11px] font-semibold text-zinc-400">净胜分 / 近10场</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm font-extrabold">
                      <span
                        className={
                          team.diffNum > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : team.diffNum < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-zinc-700 dark:text-zinc-200'
                        }
                      >
                        {team.diff}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-600">·</span>
                      <span className="text-zinc-800 dark:text-zinc-100">{team.last10}</span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-amber-400/35 bg-amber-500/[0.06] px-3 py-2 tabular-nums dark:border-amber-400/25 dark:bg-amber-400/[0.08]">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      <Trophy className="h-3 w-3" />
                      <span>NBA杯 季中赛</span>
                    </div>
                    {data?.nbaCupSummary ? (
                      <div className="mt-0.5 text-sm font-extrabold text-zinc-900 dark:text-white">
                        {data.nbaCupSummary.wins}-{data.nbaCupSummary.losses}{' '}
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                          (净胜 {data.nbaCupSummary.pointDiff >= 0 ? `+${data.nbaCupSummary.pointDiff}` : data.nbaCupSummary.pointDiff})
                        </span>
                      </div>
                    ) : (
                      <div className="mt-0.5 text-xs font-semibold text-zinc-500">
                        共 4 场小组赛
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sub-Navigation */}
              <div className="relative mt-3.5 flex items-center justify-between gap-2">
                <div className="inline-flex rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800">
                  {[
                    {
                      id: 'schedule' as const,
                      label: '未来赛程 & 近期战绩',
                      icon: CalendarDays,
                    },
                    {
                      id: 'roster' as const,
                      label: `阵容名单 & 伤病${
                        (data?.injuries.length ?? 0) > 0 ? ` (${data?.injuries.length})` : ''
                      }`,
                      icon: Users,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`relative flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[13px] ${
                          active
                            ? 'text-zinc-900 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {active && (
                          <motion.div
                            layoutId="nba-team-hub-tab"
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

                {tab === 'schedule' && b2bCount > 0 && (
                  <span className="hidden items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-bold text-amber-700 sm:inline-flex dark:text-amber-300">
                    <Flame className="h-3.5 w-3.5" />
                    <span>未来8场含 {b2bCount} 次背靠背</span>
                  </span>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
              {loading && !data ? (
                <div className="space-y-3 py-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-13 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70"
                    />
                  ))}
                </div>
              ) : error && !data ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : data ? (
                tab === 'schedule' ? (
                  <div className="space-y-5">
                    {data.upcomingGames.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between px-0.5 text-xs font-extrabold text-zinc-700 dark:text-zinc-200">
                          <span>接下来 {data.upcomingGames.length} 场赛程（含背靠背提示）</span>
                          <span className="font-medium text-zinc-400">点击对手可切换球队</span>
                        </div>
                        <div className="space-y-2">
                          {data.upcomingGames.map((g) => (
                            <ScheduleRow
                              key={g.id}
                              item={g}
                              noSpoiler={noSpoiler}
                              onSelectGameId={onSelectGameId}
                              onSwitchTeam={onSwitchTeam}
                            />
                          ))}
                        </div>
                      </section>
                    )}

                    {data.recentGames.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between px-0.5 text-xs font-extrabold text-zinc-700 dark:text-zinc-200">
                          <span>最近 {data.recentGames.length} 场战绩回溯</span>
                          <span className="font-medium text-zinc-400">点击查看全场统计与回放</span>
                        </div>
                        <div className="space-y-2">
                          {data.recentGames.map((g) => (
                            <ScheduleRow
                              key={g.id}
                              item={g}
                              noSpoiler={noSpoiler}
                              onSelectGameId={onSelectGameId}
                              onSwitchTeam={onSwitchTeam}
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                ) : (
                  <div className="space-y-5">
                    {data.injuries.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-600 dark:text-rose-400">
                          <HeartPulse className="h-4 w-4" />
                          <span>当前伤停名单（{data.injuries.length}人）</span>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {data.injuries.map((inj) => (
                            <div
                              key={inj.id}
                              onClick={() => {
                                if (!onInspectPlayer || !/^\d+$/.test(inj.id)) return;
                                onInspectPlayer({
                                  id: inj.id,
                                  name: inj.name,
                                  nameCn: inj.nameCn,
                                  headshot: inj.headshot,
                                  jersey: inj.jersey,
                                  position: inj.position,
                                  teamAbbr: abbr,
                                  teamNameCn: shortNameCn,
                                  teamColor: accentColor,
                                });
                              }}
                              className="flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border border-rose-200/60 bg-rose-50/40 p-2.5 transition hover:bg-rose-50/80 dark:border-rose-900/40 dark:bg-rose-950/20 dark:hover:bg-rose-950/35"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <PlayerHeadshot
                                  src={inj.headshot}
                                  nameCn={inj.nameCn}
                                  teamColor={accentColor}
                                  sizeClass="h-9 w-9"
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                                    {inj.nameCn}
                                  </div>
                                  <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                    {inj.reasonCn}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${severityCls(
                                  inj.severity
                                )}`}
                              >
                                {inj.statusCn}
                              </span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between px-0.5 text-xs font-extrabold text-zinc-700 dark:text-zinc-200">
                        <span>球队大名单（{data.roster.length}人）</span>
                        <span className="font-medium text-zinc-400">点击球员查看近10场状态走势</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {data.roster.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              onInspectPlayer?.({
                                id: p.id,
                                name: p.name,
                                nameCn: p.nameCn,
                                headshot: p.headshot,
                                jersey: p.jersey,
                                position: p.position,
                                teamAbbr: abbr,
                                teamNameCn: shortNameCn,
                                teamColor: accentColor,
                              })
                            }
                            className="group flex items-center justify-between gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3 text-left transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <PlayerHeadshot
                                src={p.headshot}
                                nameCn={p.nameCn}
                                teamColor={accentColor}
                                sizeClass="h-10 w-10"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-extrabold text-zinc-900 group-hover:underline dark:text-white">
                                    {p.nameCn}
                                  </span>
                                  {p.injuryStatusCn && (
                                    <span
                                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${severityCls(
                                        p.injurySeverity
                                      )}`}
                                    >
                                      {p.injuryStatusCn}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                  <JerseyBadge jersey={p.jersey} />
                                  <NbaPositionBadge position={p.position} size="xs" />
                                  {p.heightDisplay && <span>{p.heightDisplay}</span>}
                                  {p.age && <span>{p.age}岁</span>}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-600 dark:text-zinc-600 dark:group-hover:text-zinc-300" />
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>
                )
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
