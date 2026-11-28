import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, Check, ChevronRight, Share2, Star, Users, X } from 'lucide-react';
import type {
  SoccerPlayerSeed,
  SoccerTeamHubSeed,
  SoccerTeamScheduleItem,
  SoccerTeamSquadMember,
} from '../types/soccer';
import type { FavoriteTeam } from '../types/user';
import { useSoccerTeamHub } from '../hooks/useSoccerData';
import { SOCCER_COMPETITION_PILL_CLS } from './SoccerLeagueStrip';

interface SoccerTeamSheetProps {
  seed: SoccerTeamHubSeed | null;
  noSpoiler?: boolean;
  isFavoriteTeam?: (teamId: string) => boolean;
  onToggleFavorite?: (team: FavoriteTeam) => void;
  onSelectMatchId?: (matchId: string) => void;
  onSwitchTeam?: (seed: SoccerTeamHubSeed) => void;
  onInspectPlayer?: (seed: SoccerPlayerSeed) => void;
  onShareLink?: () => void;
  copiedShare?: boolean;
  onClose: () => void;
}

const POSITION_GROUPS: {
  key: 'GK' | 'DEF' | 'MID' | 'FWD';
  title: string;
}[] = [
  { key: 'GK', title: '门将 (Goalkeepers)' },
  { key: 'DEF', title: '后卫 (Defenders)' },
  { key: 'MID', title: '中场 (Midfielders)' },
  { key: 'FWD', title: '前锋 (Forwards)' },
];

export function SoccerTeamSheet({
  seed,
  noSpoiler = false,
  isFavoriteTeam,
  onToggleFavorite,
  onSelectMatchId,
  onSwitchTeam,
  onInspectPlayer,
  onShareLink,
  copiedShare = false,
  onClose,
}: SoccerTeamSheetProps) {
  const { data, loading, error } = useSoccerTeamHub(seed?.id ?? null);
  const [tab, setTab] = useState<'schedule' | 'squad'>('schedule');

  useEffect(() => {
    if (!seed) return;
    setTab('schedule');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seed?.id, onClose]);

  const teamId = data?.team.id || seed?.id || '';
  const teamNameCn = data?.team.fullNameCn || seed?.nameCn || '俱乐部主页';
  const shortNameCn = data?.team.nameCn || seed?.nameCn || teamNameCn;
  const teamLogo = data?.team.logo || seed?.logo || '';
  const teamColor = data?.team.color || seed?.color || '#3b82f6';
  const isFav = Boolean(teamId && isFavoriteTeam?.(teamId));

  const renderScheduleRow = (item: SoccerTeamScheduleItem) => {
    const masked = Boolean(
      noSpoiler && (item.state === 'post' || item.state === 'in')
    );
    const pillCls =
      SOCCER_COMPETITION_PILL_CLS[item.leagueKey] || SOCCER_COMPETITION_PILL_CLS.other;

    return (
      <div
        key={item.id}
        onClick={() => onSelectMatchId?.(item.id)}
        className="group flex cursor-pointer items-center justify-between gap-2.5 px-4 py-3 text-xs transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold ${pillCls}`}
          >
            {item.competitionCn}
          </span>
          <span className="w-11 shrink-0 font-semibold text-zinc-400 tabular-nums">
            {item.beijingDate.slice(5)}
          </span>
          <span className="shrink-0 rounded-sm bg-zinc-100 px-1 py-0.5 text-[10px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {item.isHome ? '主' : '客'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              if (!onSwitchTeam || !item.opponentId) return;
              e.stopPropagation();
              onSwitchTeam({
                id: item.opponentId,
                nameCn: item.opponentNameCn,
                logo: item.opponentLogo,
              });
            }}
            className="inline-flex min-w-0 items-center gap-1.5 font-extrabold text-zinc-900 hover:underline dark:text-white"
          >
            {item.opponentLogo && (
              <img
                src={item.opponentLogo}
                alt={item.opponentNameCn}
                className="h-4.5 w-4.5 shrink-0 object-contain"
              />
            )}
            <span className="truncate">{item.opponentNameCn}</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2 tabular-nums">
          {masked ? (
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-black text-zinc-400 dark:bg-zinc-800">
              •••
            </span>
          ) : item.state === 'pre' ? (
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
                      : item.result === 'L'
                      ? 'bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300'
                      : 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {item.result === 'W' ? '胜' : item.result === 'L' ? '负' : '平'}
                </span>
              )}
              <span className="score-display text-sm font-black text-zinc-900 dark:text-white">
                {item.teamScore ?? 0} - {item.oppScore ?? 0}
              </span>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-600" />
        </div>
      </div>
    );
  };

  const renderSquadCard = (m: SoccerTeamSquadMember) => {
    const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(m.id));
    return (
      <div
        key={m.id}
        onClick={() => {
          if (!canInspect) return;
          onInspectPlayer?.({
            id: m.id,
            name: m.name,
            nameCn: m.nameCn,
            headshot: m.headshot,
            jersey: m.jersey,
            positionCn: m.positionCn,
            teamId,
            teamNameCn: shortNameCn,
            teamLogo,
            teamColor,
          });
        }}
        className={`group flex items-center justify-between gap-2.5 rounded-2xl border border-zinc-200/80 bg-white px-3.5 py-2.5 transition dark:border-zinc-800 dark:bg-zinc-900 ${
          canInspect
            ? 'cursor-pointer hover:border-zinc-300 hover:shadow-2xs dark:hover:border-zinc-700'
            : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            style={{ backgroundColor: `${teamColor}16` }}
            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/60 text-xs font-black text-zinc-700 tabular-nums dark:border-zinc-700/60 dark:bg-zinc-800 dark:text-zinc-200"
          >
            {m.headshot ? (
              <img
                src={m.headshot}
                alt={m.nameCn}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>#{m.jersey || '·'}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-extrabold text-zinc-900 group-hover:underline sm:text-sm dark:text-white">
                {m.nameCn}
              </span>
              {m.jersey && (
                <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                  #{m.jersey}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>{m.positionCn}</span>
              {m.nationalityCn && (
                <>
                  <span>·</span>
                  {m.flagLogo && (
                    <img
                      src={m.flagLogo}
                      alt={m.nationalityCn}
                      className="h-3 w-3 object-contain"
                    />
                  )}
                  <span>{m.nationalityCn}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-right text-[11px] text-zinc-400 tabular-nums">
          <div>
            {m.age && <div>{m.age}岁</div>}
            {m.heightCm && <div>{m.heightCm}cm</div>}
          </div>
          {canInspect && (
            <ChevronRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-600" />
          )}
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
            <div className="flex items-center justify-between border-b border-zinc-200/75 px-4 py-3 sm:px-6 dark:border-zinc-800/80">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  style={{ backgroundColor: `${teamColor}16` }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-zinc-200/70 p-2 dark:border-zinc-700/70 dark:bg-zinc-800"
                >
                  {teamLogo && (
                    <img
                      src={teamLogo}
                      alt={teamNameCn}
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-extrabold text-zinc-900 dark:text-white">
                      {teamNameCn}
                    </h2>
                    {onToggleFavorite && teamId && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavorite({
                            sport: 'soccer',
                            teamKey: teamId,
                            teamName: shortNameCn,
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
                      data?.team.defaultLeagueCn,
                      !noSpoiler ? data?.team.standingSummary : null,
                      !noSpoiler ? data?.team.recordSummary : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || '多线赛程与一线队阵容'}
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
                  aria-label="关闭俱乐部抽屉"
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
                  { id: 'schedule' as const, label: '多线赛程与战果', icon: CalendarDays },
                  {
                    id: 'squad' as const,
                    label: `一线队大名单 (${data?.squad.length ?? 0})`,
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
                      className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                        active
                          ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-700 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {loading && !data ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-14 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60"
                    />
                  ))}
                </div>
              ) : error && !data ? (
                <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                  {error}
                </div>
              ) : data ? (
                tab === 'schedule' ? (
                  <div className="space-y-4 pb-6">
                    {data.upcomingFixtures.length > 0 && (
                      <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-2.5 text-xs font-extrabold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
                          接下来赛程（含欧冠 / 联赛 / 国内杯赛）
                        </div>
                        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                          {data.upcomingFixtures.map(renderScheduleRow)}
                        </div>
                      </div>
                    )}

                    {data.recentResults.length > 0 && (
                      <div className="overflow-hidden rounded-3xl border border-zinc-200/85 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="border-b border-zinc-100 bg-zinc-50/90 px-4 py-2.5 text-xs font-extrabold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
                          近期已完赛战果
                        </div>
                        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                          {data.recentResults.map(renderScheduleRow)}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4 pb-6">
                    {POSITION_GROUPS.map((grp) => {
                      const members = data.squad.filter(
                        (s) => s.positionGroup === grp.key
                      );
                      if (members.length === 0) return null;
                      return (
                        <div key={grp.key} className="space-y-2">
                          <div className="px-1 text-xs font-extrabold text-zinc-500 dark:text-zinc-400">
                            {grp.title} · {members.length}人
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {members.map(renderSquadCard)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : null}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
