import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Share2,
  Star,
  Users,
  X,
} from 'lucide-react';
import type {
  LolPlayerSeed,
  LolTeamHubSeed,
  LolTeamRosterMember,
  LolTeamScheduleItem,
} from '../types/lol';
import type { FavoriteTeam } from '../types/user';
import { useLolTeamHub } from '../hooks/useLolData';
import { LolRoleBadge, PlayerHeadshot } from './PositionBadge';

interface LolTeamSheetProps {
  seed: LolTeamHubSeed | null;
  noSpoiler?: boolean;
  isFavoriteTeam?: (teamCode: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onSelectMatchId?: (matchId: string) => void;
  onInspectPlayer?: (seed: LolPlayerSeed) => void;
  onSwitchTeam?: (seed: LolTeamHubSeed) => void;
  onShareLink?: () => void;
  copiedShare?: boolean;
  onClose: () => void;
}

export function LolTeamSheet({
  seed,
  noSpoiler = false,
  isFavoriteTeam,
  onToggleFavorite,
  onSelectMatchId,
  onInspectPlayer,
  onSwitchTeam,
  onShareLink,
  copiedShare = false,
  onClose,
}: LolTeamSheetProps) {
  const { data, loading, error } = useLolTeamHub(seed?.code ?? null);
  const [tab, setTab] = useState<'roster' | 'schedule'>('roster');

  useEffect(() => {
    if (!seed) return;
    setTab('roster');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [seed?.code, onClose]);

  const teamCode = data?.team.code || seed?.code || '';
  const teamName = data?.team.name || seed?.name || teamCode;
  const teamLogo = data?.team.logo || seed?.logo || '';
  const isFav = Boolean(teamCode && isFavoriteTeam?.(teamCode));

  const renderRosterCard = (m: LolTeamRosterMember) => (
    <div
      key={m.id}
      onClick={() =>
        onInspectPlayer?.({
          playerId: m.id.includes('-') ? undefined : m.id,
          displayName: m.summonerName,
          teamCode,
          teamName,
          teamLogo,
          role: m.role,
          roleCn: m.roleCn,
          headshot: m.headshot,
        })
      }
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInspectPlayer?.({
            playerId: m.id.includes('-') ? undefined : m.id,
            displayName: m.summonerName,
            teamCode,
            teamName,
            teamLogo,
            role: m.role,
            roleCn: m.roleCn,
            headshot: m.headshot,
          });
        }
      }}
      className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white px-3.5 py-3 transition hover:border-zinc-300 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
    >
      <div className="flex min-w-0 items-center gap-3">
        <PlayerHeadshot
          src={m.headshot}
          nameCn={m.summonerName}
          teamColor="#0ea5e9"
          sizeClass="h-11 w-11"
          roundedClass="rounded-2xl"
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-extrabold text-zinc-900 group-hover:text-sky-600 sm:text-[15px] dark:text-white dark:group-hover:text-sky-400">
              {m.summonerName}
            </span>
            <LolRoleBadge role={m.role} roleCn={m.roleCn} compact />
            {m.recentAvgRating && (
              <span className="rounded-md bg-sky-500/12 px-1.5 py-0.5 text-[11px] font-extrabold text-sky-700 tabular-nums dark:text-sky-300">
                {m.recentAvgRating.toFixed(1)}分
              </span>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            {m.fullName && <span className="truncate">{m.fullName}</span>}
            {m.recentKda && (
              <>
                {m.fullName && <span>·</span>}
                <span className="font-semibold text-zinc-600 tabular-nums dark:text-zinc-300">
                  近期 {m.recentKda}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {m.signatureChampions && m.signatureChampions.length > 0 && (
          <div className="flex items-center -space-x-1.5">
            {m.signatureChampions.map((ch) => (
              <img
                key={ch.championId}
                src={ch.championAvatar}
                alt={ch.championNameCn}
                title={`招牌英雄：${ch.championNameCn} (${ch.games}场 ${ch.wins}胜)`}
                className="h-7 w-7 rounded-full border-2 border-white bg-zinc-900 object-cover dark:border-zinc-900"
              />
            ))}
          </div>
        )}
        <ArrowUpRight className="h-4 w-4 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700 dark:text-zinc-600 dark:group-hover:text-zinc-200" />
      </div>
    </div>
  );

  const renderMatchRow = (item: LolTeamScheduleItem) => {
    const masked = Boolean(
      noSpoiler && (item.state === 'completed' || item.state === 'inProgress')
    );

    return (
      <div
        key={item.id}
        onClick={() => onSelectMatchId?.(item.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectMatchId?.(item.id);
          }
        }}
        className="group flex cursor-pointer items-center justify-between gap-2.5 px-4 py-3 text-xs transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center rounded-md bg-zinc-900 px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-zinc-800 dark:text-zinc-200">
            {item.leagueName}
          </span>
          <span className="w-11 shrink-0 font-semibold text-zinc-400 tabular-nums">
            {item.beijingDate ? item.beijingDate.slice(5) : '待定'}
          </span>

          <button
            type="button"
            onClick={(e) => {
              if (!onSwitchTeam || !item.opponentCode || item.opponentCode === 'TBD') return;
              e.stopPropagation();
              onSwitchTeam({
                code: item.opponentCode,
                name: item.opponentName,
                logo: item.opponentLogo,
              });
            }}
            className="inline-flex min-w-0 items-center gap-1.5 font-extrabold text-zinc-900 hover:underline dark:text-white"
          >
            {item.opponentLogo && (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-900 p-0.5">
                <img
                  src={item.opponentLogo}
                  alt={item.opponentCode}
                  className="h-full w-full object-contain"
                />
              </span>
            )}
            <span className="truncate">vs {item.opponentCode}</span>
          </button>

          <span className="hidden truncate text-[11px] text-zinc-400 sm:inline">
            BO{item.bestOf}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 tabular-nums">
          {masked ? (
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-black text-zinc-400 dark:bg-zinc-800">
              •••
            </span>
          ) : item.state === 'unstarted' ? (
            <span className="font-semibold text-zinc-500 dark:text-zinc-400">
              {item.beijingTime}
            </span>
          ) : (
            <>
              {item.result && (
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-black ${
                    item.result === 'W'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300'
                  }`}
                >
                  {item.result === 'W' ? '胜' : '负'}
                </span>
              )}
              <span className="score-display text-sm font-black text-zinc-900 dark:text-white">
                {item.teamWins} : {item.oppWins}
              </span>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-600" />
        </div>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {seed && (
        <div className="fixed inset-0 z-[55] flex items-end justify-end md:items-stretch">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-zinc-200/80 bg-zinc-50 shadow-2xl md:h-full md:max-h-none md:max-w-xl md:rounded-none md:rounded-l-3xl md:border-t-0 md:border-l dark:border-zinc-800 dark:bg-zinc-950"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-200/75 px-4 py-3.5 sm:px-6 dark:border-zinc-800/80">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 p-2 ring-1 ring-black/10 dark:bg-zinc-800 dark:ring-white/10">
                  {teamLogo ? (
                    <img
                      src={teamLogo}
                      alt={teamCode}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs font-black text-white">{teamCode}</span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-extrabold text-zinc-900 dark:text-white">
                      {teamCode} · {teamName}
                    </h2>
                    {onToggleFavorite && teamCode && teamCode !== 'TBD' && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavorite({
                            sport: 'lol',
                            teamKey: teamCode,
                            teamName,
                            teamLogo,
                          })
                        }
                        className={`rounded-full p-1 transition ${
                          isFav
                            ? 'text-amber-400'
                            : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400' : ''}`} />
                      </button>
                    )}
                  </div>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {[
                      data?.team.regionCn || data?.team.leagueName,
                      !noSpoiler ? data?.team.standingSummary : null,
                      !noSpoiler ? data?.team.recordSummary : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || '职业战队大名单与系列赛档案'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {onShareLink && (
                  <button
                    type="button"
                    onClick={onShareLink}
                    className="flex h-8 items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 text-xs font-bold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    {copiedShare ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭战队抽屉"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600 transition hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Sub-Tabs */}
            <div className="px-4 pt-3 sm:px-6">
              <div className="grid grid-cols-2 rounded-2xl bg-zinc-200/75 p-1 dark:bg-zinc-800/90">
                {[
                  {
                    id: 'roster' as const,
                    label: `主力阵容 (${
                      (data?.starters.length ?? 0) + (data?.subs.length ?? 0)
                    })`,
                    icon: Users,
                  },
                  {
                    id: 'schedule' as const,
                    label: '近期战绩与赛程',
                    icon: CalendarDays,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-colors sm:text-[13px] ${
                        active
                          ? 'text-zinc-900 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="lol-team-hub-tab"
                          transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                          className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Content */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
              {loading && !data ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70"
                    />
                  ))}
                </div>
              ) : error && !data ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : !data ? null : tab === 'roster' ? (
                <div className="space-y-4">
                  {data.starters.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between px-1 text-xs font-extrabold text-zinc-500 dark:text-zinc-400">
                        <span>主力首发五虎（点击查看选手六边形与近期状态）</span>
                        <span>招牌英雄</span>
                      </div>
                      <div className="space-y-2">
                        {data.starters.map(renderRosterCard)}
                      </div>
                    </section>
                  )}

                  {data.subs.length > 0 && (
                    <section className="space-y-2">
                      <div className="px-1 text-xs font-extrabold text-zinc-500 dark:text-zinc-400">
                        轮换 / 二队注册名单
                      </div>
                      <div className="space-y-2">{data.subs.map(renderRosterCard)}</div>
                    </section>
                  )}

                  {data.starters.length === 0 && data.subs.length === 0 && (
                    <div className="py-12 text-center text-sm text-zinc-400">
                      暂无该战队注册选手名单
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {data.upcomingMatches.length > 0 && (
                    <section className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-2.5 text-xs font-extrabold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300">
                        即将进行 / 直播中 ({data.upcomingMatches.length})
                      </div>
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/75">
                        {data.upcomingMatches.map(renderMatchRow)}
                      </div>
                    </section>
                  )}

                  {data.recentMatches.length > 0 && (
                    <section className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-2.5 text-xs font-extrabold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300">
                        近期已完赛系列赛（点击复盘分路与六边形数据）
                      </div>
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/75">
                        {data.recentMatches.map(renderMatchRow)}
                      </div>
                    </section>
                  )}

                  {data.upcomingMatches.length === 0 && data.recentMatches.length === 0 && (
                    <div className="py-12 text-center text-sm text-zinc-400">
                      近期暂无该战队公开赛程记录
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
