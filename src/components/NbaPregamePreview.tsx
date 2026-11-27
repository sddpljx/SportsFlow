import { motion } from 'motion/react';
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Flame,
  HeartPulse,
  History,
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import type {
  GamePreviewData,
  InjurySeverity,
  NbaInjuryItem,
  NbaSeasonLeaderItem,
  NbaTeamPreviewProfile,
  NormalizedGame,
  PlayerCardSeed,
  TeamSide,
} from '../types/nba';
import { resolveDistinctColors } from './NbaPlayerRadar';
import {
  JerseyBadge,
  NbaPositionBadge,
  PlayerHeadshot,
} from './PositionBadge';

export type PregameFocusSection = 'all' | 'injuries' | 'matchup';

interface NbaPregamePreviewProps {
  game: NormalizedGame;
  preview?: GamePreviewData;
  focusSection?: PregameFocusSection;
  maskCurrentGameScore?: boolean;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}

function severityBadgeClass(severity: InjurySeverity): string {
  switch (severity) {
    case 'out':
      return 'bg-rose-500/12 text-rose-600 ring-1 ring-rose-500/25 dark:bg-rose-500/18 dark:text-rose-300 dark:ring-rose-400/30';
    case 'doubtful':
      return 'bg-orange-500/12 text-orange-600 ring-1 ring-orange-500/25 dark:bg-orange-500/18 dark:text-orange-300 dark:ring-orange-400/30';
    case 'questionable':
      return 'bg-amber-500/14 text-amber-700 ring-1 ring-amber-500/25 dark:bg-amber-400/18 dark:text-amber-300 dark:ring-amber-400/30';
    case 'probable':
      return 'bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-400/18 dark:text-emerald-300 dark:ring-emerald-400/30';
  }
}

function severityDotClass(severity: InjurySeverity): string {
  switch (severity) {
    case 'out':
      return 'bg-rose-500';
    case 'doubtful':
      return 'bg-orange-500';
    case 'questionable':
      return 'bg-amber-500';
    case 'probable':
      return 'bg-emerald-500';
  }
}

function summarizeInjuries(items: NbaInjuryItem[]): string {
  if (items.length === 0) return '全员健康';
  const outCount = items.filter((i) => i.severity === 'out' || i.severity === 'doubtful').length;
  const gtdCount = items.length - outCount;
  const parts: string[] = [];
  if (outCount > 0) parts.push(`${outCount} 缺阵`);
  if (gtdCount > 0) parts.push(`${gtdCount} 观察`);
  return parts.join(' · ');
}

function TeamInjuryCard({
  team,
  items,
  onInspectPlayer,
}: {
  team: TeamSide;
  items: NbaInjuryItem[];
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800/80">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src={team.logo} alt={team.nameCn} className="h-6 w-6 shrink-0 object-contain" />
          <span className="truncate text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
            {team.fullNameCn}
          </span>
        </div>
        {items.length === 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            全员健康
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-bold text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
            {summarizeInjuries(items)}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">
            当前暂无伤停报告，主力阵容齐整
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {items.map((inj) => {
            const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(inj.id));
            return (
              <button
                key={inj.id}
                type="button"
                disabled={!canInspect}
                onClick={() => {
                  if (!canInspect) return;
                  onInspectPlayer?.({
                    id: inj.id,
                    name: inj.name,
                    nameCn: inj.nameCn,
                    headshot: inj.headshot,
                    jersey: inj.jersey,
                    position: inj.position,
                    teamAbbr: team.abbr,
                    teamNameCn: team.nameCn,
                    teamColor: team.color,
                  });
                }}
                className={`group flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors first:pt-0.5 last:pb-0.5 ${
                  canInspect
                    ? 'cursor-pointer rounded-xl px-2 -mx-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                    : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative shrink-0">
                    <PlayerHeadshot
                      src={inj.headshot}
                      nameCn={inj.nameCn}
                      teamColor={team.color}
                      sizeClass="h-10 w-10"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white dark:ring-zinc-900 ${severityDotClass(
                        inj.severity
                      )}`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="max-w-[7.5rem] truncate text-sm font-bold text-zinc-900 group-hover:underline sm:max-w-[11rem] dark:text-zinc-100">
                        {inj.nameCn}
                      </span>
                      {inj.jersey && (
                        <span className="shrink-0 text-xs font-semibold text-zinc-400 tabular-nums">
                          #{inj.jersey}
                        </span>
                      )}
                      {inj.position && (
                        <NbaPositionBadge position={inj.position} size="xs" />
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {inj.reasonCn}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${severityBadgeClass(
                      inj.severity
                    )}`}
                  >
                    {inj.statusCn}
                  </span>
                  {canInspect && (
                    <ChevronRight className="h-3.5 w-3.5 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-600 dark:text-zinc-600 dark:group-hover:text-zinc-300" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StarMatchupRow({
  awayLeader,
  homeLeader,
  awayTeam,
  homeTeam,
  distinctAway,
  distinctHome,
  onInspectPlayer,
}: {
  awayLeader: NbaSeasonLeaderItem;
  homeLeader: NbaSeasonLeaderItem;
  awayTeam: TeamSide;
  homeTeam: TeamSide;
  distinctAway: string;
  distinctHome: string;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}) {
  const sum = awayLeader.value + homeLeader.value || 1;
  const awayPct = Math.round((awayLeader.value / sum) * 100);
  const homePct = 100 - awayPct;
  const awayBetter = awayLeader.value >= homeLeader.value;
  const homeBetter = homeLeader.value >= awayLeader.value;

  const categoryTitle =
    awayLeader.category === 'points'
      ? '头号得分核心'
      : awayLeader.category === 'assists'
      ? '头号组织核心'
      : '内线篮板核心';

  const renderPlayerSide = (
    item: NbaSeasonLeaderItem,
    team: TeamSide,
    align: 'left' | 'right'
  ) => {
    const canInspect = Boolean(onInspectPlayer && /^\d+$/.test(item.player.id));
    const isRight = align === 'right';
    return (
      <button
        type="button"
        disabled={!canInspect}
        onClick={() => {
          if (!canInspect) return;
          onInspectPlayer?.({
            id: item.player.id,
            name: item.player.name,
            nameCn: item.player.nameCn,
            headshot: item.player.headshot,
            jersey: item.player.jersey,
            position: item.player.position,
            teamAbbr: team.abbr,
            teamNameCn: team.nameCn,
            teamColor: team.color,
          });
        }}
        className={`group flex min-w-0 items-center gap-3 rounded-xl p-1.5 transition-colors ${
          isRight ? 'flex-row-reverse text-right' : 'text-left'
        } ${
          canInspect ? 'cursor-pointer hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60' : ''
        }`}
      >
        <PlayerHeadshot
          src={item.player.headshot}
          nameCn={item.player.nameCn}
          teamColor={team.color}
          sizeClass="h-11 w-11 md:h-12 md:w-12"
        />
        <div className="min-w-0 flex-1">
          <div
            className={`flex items-center gap-1.5 ${
              isRight ? 'justify-end' : 'justify-start'
            }`}
          >
            <span className="max-w-[7rem] truncate text-sm font-extrabold text-zinc-900 group-hover:underline sm:max-w-[10.5rem] dark:text-zinc-100">
              {item.player.nameCn}
            </span>
            {item.injuryStatusCn && item.injurySeverity && (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${severityBadgeClass(
                  item.injurySeverity
                )}`}
              >
                {item.injuryStatusCn}
              </span>
            )}
          </div>
          <div
            className={`mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400 ${
              isRight ? 'justify-end' : 'justify-start'
            }`}
          >
            <span>{team.nameCn}</span>
            <JerseyBadge jersey={item.player.jersey} />
            {item.player.position && (
              <NbaPositionBadge position={item.player.position} size="xs" showCode={false} />
            )}
          </div>
          {item.subStats.length > 0 && (
            <div className="mt-1 truncate text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
              {item.subStats.map((s) => `${s.label} ${s.value}`).join(' · ')}
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="rounded-2xl border border-zinc-200/75 bg-zinc-50/55 p-3.5 dark:border-zinc-800/90 dark:bg-zinc-900/60">
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        {renderPlayerSide(awayLeader, awayTeam, 'left')}

        <div className="flex flex-col items-center border-y border-dashed border-zinc-200/70 py-1.5 px-2 text-center sm:border-y-0 sm:py-0 dark:border-zinc-800">
          <span className="rounded-full bg-zinc-200/80 px-2.5 py-0.5 text-xs font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {categoryTitle}
          </span>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span
              className={`score-display text-xl font-black md:text-2xl ${
                awayBetter
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {awayLeader.displayValue}
            </span>
            <span className="text-xs font-semibold text-zinc-400">
              {awayLeader.labelCn}
            </span>
            <span
              className={`score-display text-xl font-black md:text-2xl ${
                homeBetter
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {homeLeader.displayValue}
            </span>
          </div>
        </div>

        {renderPlayerSide(homeLeader, homeTeam, 'right')}
      </div>

      <div className="mt-2.5 flex h-2 gap-1 overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-800">
        <motion.div
          initial={{ width: '50%' }}
          animate={{ width: `${awayPct}%` }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          style={{ backgroundColor: distinctAway }}
          className={`h-full rounded-l-full ${awayBetter ? 'opacity-90' : 'opacity-35'}`}
        />
        <motion.div
          initial={{ width: '50%' }}
          animate={{ width: `${homePct}%` }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          style={{ backgroundColor: distinctHome }}
          className={`h-full rounded-r-full ${homeBetter ? 'opacity-90' : 'opacity-35'}`}
        />
      </div>
    </div>
  );
}

function RecentFormCard({
  team,
  profile,
}: {
  team: TeamSide;
  profile: NbaTeamPreviewProfile;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img src={team.logo} alt={team.nameCn} className="h-6 w-6 object-contain" />
          <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
            {team.nameCn}
          </span>
          <span className="text-xs font-medium text-zinc-400 tabular-nums">
            {team.record}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
          <span className="rounded-lg bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {profile.splitLabelCn}
          </span>
          {profile.last10 && (
            <span className="rounded-lg bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              近10场 {profile.last10}
            </span>
          )}
          {profile.streakCn && (
            <span
              className={`rounded-lg px-2 py-0.5 ${
                profile.isWinStreak
                  ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                  : 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
              }`}
            >
              {profile.streakCn}
            </span>
          )}
        </div>
      </div>

      {/* W-L-W-W-W Strip */}
      {profile.recentGames.length > 0 ? (
        <>
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 dark:bg-zinc-800/55">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              近 5 场走势
            </span>
            <div className="flex items-center gap-1.5">
              {profile.recentGames.map((g, idx) => {
                const isWin = g.result === 'W';
                const isLatest = idx === profile.recentGames.length - 1;
                return (
                  <span
                    key={g.eventId || idx}
                    title={`${g.date} ${g.isHome ? 'vs' : '@'} ${g.opponentNameCn} ${g.scoreText}`}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-extrabold transition-transform ${
                      isWin
                        ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                        : 'bg-rose-500/14 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300'
                    } ${
                      isLatest
                        ? 'ring-1 ring-zinc-400/70 dark:ring-zinc-500'
                        : ''
                    }`}
                  >
                    {isWin ? '胜' : '负'}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            {[...profile.recentGames].reverse().map((g, idx) => {
              const isWin = g.result === 'W';
              return (
                <div
                  key={g.eventId || idx}
                  className="flex items-center justify-between text-xs tabular-nums sm:text-[13px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-10 shrink-0 text-zinc-400">{g.date}</span>
                    <span className="text-zinc-400">{g.isHome ? '主场' : '客战'}</span>
                    <span className="truncate font-semibold text-zinc-800 dark:text-zinc-200">
                      {g.opponentNameCn}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                      {g.scoreText}
                    </span>
                    <span
                      className={`w-5 text-right font-extrabold ${
                        isWin
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500 dark:text-rose-400'
                      }`}
                    >
                      {isWin ? '胜' : '负'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="mt-3 py-4 text-center text-xs text-zinc-400">暂无近期比赛记录</div>
      )}
    </div>
  );
}

export function NbaPregamePreview({
  game,
  preview,
  focusSection = 'all',
  maskCurrentGameScore = false,
  onInspectPlayer,
}: NbaPregamePreviewProps) {
  if (!preview) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 py-12 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60">
        正在整理赛前对阵前瞻与伤病名单...
      </div>
    );
  }

  const [distinctAway, distinctHome] = resolveDistinctColors(
    game.away.color,
    game.home.color
  );

  const totalInjuries = preview.away.injuries.length + preview.home.injuries.length;

  const leaderPairs: { away: NbaSeasonLeaderItem; home: NbaSeasonLeaderItem }[] = [];
  for (const cat of ['points', 'assists', 'rebounds'] as const) {
    const aL = preview.away.leaders.find((l) => l.category === cat);
    const hL = preview.home.leaders.find((l) => l.category === cat);
    if (aL && hL) {
      leaderPairs.push({ away: aL, home: hL });
    }
  }

  const showPredictor = focusSection === 'all' || focusSection === 'matchup';
  const showInjuries = focusSection === 'all' || focusSection === 'injuries';
  const showStars = focusSection === 'all' || focusSection === 'injuries';
  const showFormAndSeries = focusSection === 'all' || focusSection === 'matchup';

  return (
    <div className="space-y-5">
      {/* 1. ESPN Pre-Game Win Predictor */}
      {showPredictor && preview.predictor && (
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4.5 dark:border-zinc-800 dark:bg-zinc-900/90">
          <div className="mb-2.5 flex items-center justify-between text-[13px]">
            <div className="flex items-center gap-1.5 font-extrabold text-zinc-800 dark:text-zinc-100">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>赛前胜率预测</span>
            </div>
            <span className="text-xs text-zinc-400">基于双方阵容与赛季效率模型</span>
          </div>

          <div className="flex items-baseline justify-between tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                {game.away.nameCn}
              </span>
              <span
                className={`score-display text-xl font-black sm:text-2xl ${
                  preview.predictor.awayWinPct >= preview.predictor.homeWinPct
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {preview.predictor.awayWinPct.toFixed(1)}%
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span
                className={`score-display text-xl font-black sm:text-2xl ${
                  preview.predictor.homeWinPct >= preview.predictor.awayWinPct
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {preview.predictor.homeWinPct.toFixed(1)}%
              </span>
              <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                {game.home.nameCn}
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex h-2.5 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <motion.div
              initial={{ width: '50%' }}
              animate={{ width: `${preview.predictor.awayWinPct}%` }}
              transition={{ type: 'spring', stiffness: 240, damping: 28 }}
              style={{ backgroundColor: distinctAway }}
              className={`h-full rounded-l-full ${
                preview.predictor.awayWinPct >= preview.predictor.homeWinPct
                  ? 'opacity-90'
                  : 'opacity-45'
              }`}
            />
            <motion.div
              initial={{ width: '50%' }}
              animate={{ width: `${preview.predictor.homeWinPct}%` }}
              transition={{ type: 'spring', stiffness: 240, damping: 28 }}
              style={{ backgroundColor: distinctHome }}
              className={`h-full rounded-r-full ${
                preview.predictor.homeWinPct >= preview.predictor.awayWinPct
                  ? 'opacity-90'
                  : 'opacity-45'
              }`}
            />
          </div>
        </div>
      )}

      {/* 2. Real-Time Injury & Availability Report */}
      {showInjuries && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2 text-[13px] font-extrabold text-zinc-800 dark:text-zinc-100">
              <HeartPulse className="h-4 w-4 text-rose-500" />
              <span>实时伤病与出战状态</span>
              {totalInjuries > 0 && (
                <span className="rounded-full bg-rose-500/12 px-2.5 py-0.5 text-xs font-extrabold text-rose-600 tabular-nums dark:bg-rose-500/20 dark:text-rose-300">
                  {totalInjuries} 人
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs font-medium text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                缺阵
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                出战成疑 / 观察
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <TeamInjuryCard
              team={game.away}
              items={preview.away.injuries}
              onInspectPlayer={onInspectPlayer}
            />
            <TeamInjuryCard
              team={game.home}
              items={preview.home.injuries}
              onInspectPlayer={onInspectPlayer}
            />
          </div>
        </section>
      )}

      {/* 3. Core Star Season Matchup Cards */}
      {showStars && leaderPairs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-2 text-[13px] font-extrabold text-zinc-800 dark:text-zinc-100">
              <Swords className="h-4 w-4 text-amber-500" />
              <span>核心球星数据对位</span>
            </div>
            <span className="text-xs text-zinc-400">点击球员查看近 10 场状态曲线</span>
          </div>

          <div className="space-y-3">
            {leaderPairs.map((pair) => (
              <StarMatchupRow
                key={pair.away.category}
                awayLeader={pair.away}
                homeLeader={pair.home}
                awayTeam={game.away}
                homeTeam={game.home}
                distinctAway={distinctAway}
                distinctHome={distinctHome}
                onInspectPlayer={onInspectPlayer}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Recent 5-Game Form & Splits */}
      {showFormAndSeries &&
        (preview.away.recentGames.length > 0 || preview.home.recentGames.length > 0) && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-0.5 text-[13px] font-extrabold text-zinc-800 dark:text-zinc-100">
              <Flame className="h-4 w-4 text-orange-500" />
              <span>近期状态与主客场表现</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <RecentFormCard team={game.away} profile={preview.away} />
              <RecentFormCard team={game.home} profile={preview.home} />
            </div>
          </section>
        )}

      {/* 5. Season Head-to-Head Series */}
      {showFormAndSeries && preview.seasonSeries && (
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-4.5 dark:border-zinc-800 dark:bg-zinc-900/90">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-extrabold text-zinc-800 dark:text-zinc-100">
              <History className="h-4 w-4 text-blue-500" />
              <span>本赛季交手记录</span>
            </div>
            <span className="rounded-full bg-blue-500/10 px-3 py-0.5 text-xs font-bold text-blue-700 tabular-nums dark:bg-blue-400/15 dark:text-blue-300">
              {preview.seasonSeries.summaryCn}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {preview.seasonSeries.games.map((sg) => {
              const hideCurrent = sg.isCurrentGame && maskCurrentGameScore;
              const isPost = sg.state === 'post' && !hideCurrent;
              const isIn = sg.state === 'in' && !hideCurrent;
              return (
                <div
                  key={sg.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-[13px] tabular-nums ${
                    sg.isCurrentGame
                      ? 'border-blue-400/50 bg-blue-500/6 dark:border-blue-400/35 dark:bg-blue-500/10'
                      : 'border-zinc-100 bg-zinc-50/70 dark:border-zinc-800/80 dark:bg-zinc-800/40'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-xs font-medium text-zinc-400">
                      {sg.dateShort}
                    </span>
                    <span className="truncate font-semibold text-zinc-700 dark:text-zinc-200">
                      {sg.awayNameCn}{' '}
                      {isPost || isIn ? (
                        <strong className="score-display font-black text-zinc-950 dark:text-white">
                          {sg.awayScore} : {sg.homeScore}
                        </strong>
                      ) : (
                        <span className="text-zinc-400">@</span>
                      )}{' '}
                      {sg.homeNameCn}
                    </span>
                  </div>

                  {sg.isCurrentGame ? (
                    <span className="shrink-0 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                      本场对决
                    </span>
                  ) : isPost && sg.winnerAbbr ? (
                    <span className="shrink-0 rounded-lg bg-zinc-200/75 px-2 py-0.5 text-xs font-bold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                      {sg.winnerAbbr === sg.awayAbbr ? sg.awayNameCn : sg.homeNameCn}胜
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-zinc-400">待交手</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. Season Per-Game Team Stats Comparison */}
      {showFormAndSeries && preview.seasonStats.length > 0 && (
        <section className="space-y-3.5 rounded-2xl border border-zinc-200/80 bg-white p-4.5 dark:border-zinc-800 dark:bg-zinc-900/90">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5 text-xs sm:text-[13px] dark:border-zinc-800">
            <span className="truncate font-extrabold text-zinc-800 sm:hidden dark:text-zinc-100">
              {game.away.nameCn}
            </span>
            <span className="hidden font-extrabold text-zinc-800 sm:inline dark:text-zinc-100">
              {game.away.fullNameCn}
            </span>
            <div className="flex shrink-0 items-center gap-1 text-xs font-bold whitespace-nowrap text-zinc-500 sm:gap-1.5">
              <Activity className="h-3.5 w-3.5 text-emerald-500 sm:h-4 sm:w-4" />
              <span>赛季场均实力对比</span>
            </div>
            <span className="truncate font-extrabold text-zinc-800 sm:hidden dark:text-zinc-100">
              {game.home.nameCn}
            </span>
            <span className="hidden font-extrabold text-zinc-800 sm:inline dark:text-zinc-100">
              {game.home.fullNameCn}
            </span>
          </div>

          <div className="space-y-3">
            {preview.seasonStats.map((st) => {
              const sum = st.awayValue + st.homeValue || 1;
              const awayRatio = Math.round((st.awayValue / sum) * 100);
              const homeRatio = 100 - awayRatio;
              const awayBetter = st.lowerBetter
                ? st.awayValue < st.homeValue
                : st.awayValue > st.homeValue;
              const homeBetter = st.lowerBetter
                ? st.homeValue < st.awayValue
                : st.homeValue > st.awayValue;

              return (
                <div key={st.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px] tabular-nums sm:text-sm">
                    <span
                      className={
                        awayBetter
                          ? 'font-extrabold text-zinc-950 dark:text-white'
                          : 'font-medium text-zinc-500 dark:text-zinc-400'
                      }
                    >
                      {st.awayDisplay}
                    </span>
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      {st.labelCn}
                    </span>
                    <span
                      className={
                        homeBetter
                          ? 'font-extrabold text-zinc-950 dark:text-white'
                          : 'font-medium text-zinc-500 dark:text-zinc-400'
                      }
                    >
                      {st.homeDisplay}
                    </span>
                  </div>
                  <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <motion.div
                      initial={{ width: '50%' }}
                      animate={{ width: `${awayRatio}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                      style={{ backgroundColor: distinctAway }}
                      className={`h-full rounded-l-full ${
                        awayBetter ? 'opacity-90' : 'opacity-35'
                      }`}
                    />
                    <motion.div
                      initial={{ width: '50%' }}
                      animate={{ width: `${homeRatio}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                      style={{ backgroundColor: distinctHome }}
                      className={`h-full rounded-r-full ${
                        homeBetter ? 'opacity-90' : 'opacity-35'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {totalInjuries === 0 &&
        leaderPairs.length === 0 &&
        preview.seasonStats.length === 0 &&
        !preview.seasonSeries && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 py-12 text-center text-sm text-zinc-400 dark:border-zinc-800">
            <ShieldAlert className="mb-2 h-6 w-6 text-zinc-300 dark:text-zinc-600" />
            <span>官方赛前前瞻与伤病报告尚未发布</span>
          </div>
        )}
    </div>
  );
}
