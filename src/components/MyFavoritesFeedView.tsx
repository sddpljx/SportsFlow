import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Plus, Sparkles, Star } from 'lucide-react';
import type {
  NbaTeamHubSeed,
  NormalizedGame,
  PlayerCardSeed,
} from '../types/nba';
import type { LolMatchCardData, LolTeamHubSeed } from '../types/lol';
import type {
  NormalizedSoccerMatch,
  SoccerTeamHubSeed,
} from '../types/soccer';
import type { CrossSportPulseResponse } from '../types/search';
import type { FavoriteTeam } from '../types/user';
import { formatBeijingDateMeta } from './DateStrip';
import { GameCard } from './GameCard';
import { LolMatchCard } from './LolMatchCard';
import { SoccerMatchCard } from './SoccerMatchCard';

interface MyFavoritesFeedViewProps {
  todayBeijing: string;
  pulse: CrossSportPulseResponse | null;
  loading: boolean;
  favorites: FavoriteTeam[];
  noSpoiler: boolean;
  isFavoriteNba: (abbr: string) => boolean;
  isFavoriteSoccer: (clubId: string) => boolean;
  isFavoriteLol: (code: string) => boolean;
  onToggleFavorite: (team: FavoriteTeam) => void;
  onOpenSearch: () => void;
  onSelectNbaGame: (game: NormalizedGame) => void;
  onOpenNbaReplay: (game: NormalizedGame) => void;
  onInspectNbaPlayer: (seed: PlayerCardSeed) => void;
  onInspectNbaTeam: (seed: NbaTeamHubSeed) => void;
  onSelectSoccerMatch: (match: NormalizedSoccerMatch) => void;
  onInspectSoccerClub: (seed: SoccerTeamHubSeed) => void;
  onSelectLolMatch: (match: LolMatchCardData) => void;
  onInspectLolTeam: (seed: LolTeamHubSeed) => void;
}

const STARTER_SUGGESTIONS: FavoriteTeam[] = [
  {
    sport: 'nba',
    teamKey: 'LAL',
    teamName: '湖人',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/lal.png',
  },
  {
    sport: 'nba',
    teamKey: 'GSW',
    teamName: '勇士',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/gs.png',
  },
  {
    sport: 'nba',
    teamKey: 'DEN',
    teamName: '掘金',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/den.png',
  },
  {
    sport: 'nba',
    teamKey: 'BOS',
    teamName: '凯尔特人',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/bos.png',
  },
  {
    sport: 'soccer',
    teamKey: '86',
    teamName: '皇马',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
  },
  {
    sport: 'soccer',
    teamKey: '83',
    teamName: '巴萨',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
  },
  {
    sport: 'soccer',
    teamKey: '359',
    teamName: '阿森纳',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
  },
  {
    sport: 'soccer',
    teamKey: '382',
    teamName: '曼城',
    teamLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
  },
  {
    sport: 'lol',
    teamKey: 'BLG',
    teamName: 'BLG',
    teamLogo: '',
  },
  {
    sport: 'lol',
    teamKey: 'TES',
    teamName: 'TES',
    teamLogo: '',
  },
  {
    sport: 'lol',
    teamKey: 'T1',
    teamName: 'T1',
    teamLogo: '',
  },
  {
    sport: 'lol',
    teamKey: 'GEN',
    teamName: 'GEN',
    teamLogo: '',
  },
];

type UnifiedFeedCard =
  | { kind: 'nba'; id: string; date: string; startIso: string; data: NormalizedGame }
  | {
      kind: 'soccer';
      id: string;
      date: string;
      startIso: string;
      data: NormalizedSoccerMatch;
    }
  | { kind: 'lol'; id: string; date: string; startIso: string; data: LolMatchCardData };

export function MyFavoritesFeedView({
  todayBeijing,
  pulse,
  loading,
  favorites,
  noSpoiler,
  isFavoriteNba,
  isFavoriteSoccer,
  isFavoriteLol,
  onToggleFavorite,
  onOpenSearch,
  onSelectNbaGame,
  onOpenNbaReplay,
  onInspectNbaPlayer,
  onInspectNbaTeam,
  onSelectSoccerMatch,
  onInspectSoccerClub,
  onSelectLolMatch,
  onInspectLolTeam,
}: MyFavoritesFeedViewProps) {
  const hasFavs = favorites.length > 0;

  const { liveCards, upcomingDateGroups, recentCards } = useMemo(() => {
    if (!pulse) {
      return {
        liveCards: [] as UnifiedFeedCard[],
        upcomingDateGroups: [] as Array<{
          date: string;
          label: string;
          subLabel: string;
          cards: UnifiedFeedCard[];
        }>,
        recentCards: [] as UnifiedFeedCard[],
      };
    }

    const matchNba = (g: NormalizedGame) =>
      !hasFavs || isFavoriteNba(g.away.abbr) || isFavoriteNba(g.home.abbr);
    const matchSoccer = (m: NormalizedSoccerMatch) =>
      !hasFavs || isFavoriteSoccer(m.home.id) || isFavoriteSoccer(m.away.id);
    const matchLol = (m: LolMatchCardData) =>
      !hasFavs || isFavoriteLol(m.teamA.code) || isFavoriteLol(m.teamB.code);

    const live: UnifiedFeedCard[] = [
      ...pulse.nba.liveGames
        .filter(matchNba)
        .map((g): UnifiedFeedCard => ({
          kind: 'nba',
          id: `nba:${g.id}`,
          date: g.beijingDate,
          startIso: g.startTimeIso,
          data: g,
        })),
      ...pulse.soccer.liveMatches
        .filter(matchSoccer)
        .map((m): UnifiedFeedCard => ({
          kind: 'soccer',
          id: `soc:${m.id}`,
          date: m.beijingDate,
          startIso: m.startTimeIso,
          data: m,
        })),
      ...pulse.lol.liveMatches
        .filter(matchLol)
        .map((m): UnifiedFeedCard => ({
          kind: 'lol',
          id: `lol:${m.id}`,
          date: m.beijingDate,
          startIso: m.startTimeIso,
          data: m,
        })),
    ];

    const upcomingRaw: UnifiedFeedCard[] = [
      ...pulse.nba.upcomingGames
        .filter(matchNba)
        .slice(0, hasFavs ? 30 : 8)
        .map((g): UnifiedFeedCard => ({
          kind: 'nba',
          id: `nba:${g.id}`,
          date: g.beijingDate,
          startIso: g.startTimeIso,
          data: g,
        })),
      ...pulse.soccer.upcomingMatches
        .filter(matchSoccer)
        .slice(0, hasFavs ? 30 : 8)
        .map((m): UnifiedFeedCard => ({
          kind: 'soccer',
          id: `soc:${m.id}`,
          date: m.beijingDate,
          startIso: m.startTimeIso,
          data: m,
        })),
      ...pulse.lol.upcomingMatches
        .filter(matchLol)
        .slice(0, hasFavs ? 24 : 6)
        .map((m): UnifiedFeedCard => ({
          kind: 'lol',
          id: `lol:${m.id}`,
          date: m.beijingDate,
          startIso: m.startTimeIso,
          data: m,
        })),
    ].sort((a, b) => a.startIso.localeCompare(b.startIso));

    const byDate = new Map<string, UnifiedFeedCard[]>();
    for (const c of upcomingRaw) {
      if (!c.date) continue;
      const arr = byDate.get(c.date) || [];
      arr.push(c);
      byDate.set(c.date, arr);
    }

    const upcomingGroups = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 7)
      .map(([date, cards]) => {
        const meta = formatBeijingDateMeta(date, todayBeijing);
        return {
          date,
          label: meta.monthDay,
          subLabel: meta.relative,
          cards,
        };
      });

    const recent: UnifiedFeedCard[] = [
      ...pulse.nba.recentCompletedGames
        .filter(matchNba)
        .slice(0, hasFavs ? 12 : 4)
        .map((g): UnifiedFeedCard => ({
          kind: 'nba',
          id: `nba:${g.id}`,
          date: g.beijingDate,
          startIso: g.startTimeIso,
          data: g,
        })),
      ...pulse.soccer.recentCompletedMatches
        .filter(matchSoccer)
        .slice(0, hasFavs ? 12 : 4)
        .map((m): UnifiedFeedCard => ({
          kind: 'soccer',
          id: `soc:${m.id}`,
          date: m.beijingDate,
          startIso: m.startTimeIso,
          data: m,
        })),
      ...pulse.lol.recentCompletedMatches
        .filter(matchLol)
        .slice(0, hasFavs ? 10 : 4)
        .map((m): UnifiedFeedCard => ({
          kind: 'lol',
          id: `lol:${m.id}`,
          date: m.beijingDate,
          startIso: m.startTimeIso,
          data: m,
        })),
    ].sort((a, b) => b.startIso.localeCompare(a.startIso));

    return {
      liveCards: live,
      upcomingDateGroups: upcomingGroups,
      recentCards: recent,
    };
  }, [
    pulse,
    hasFavs,
    isFavoriteNba,
    isFavoriteSoccer,
    isFavoriteLol,
    todayBeijing,
  ]);

  const renderCard = (card: UnifiedFeedCard) => {
    if (card.kind === 'nba') {
      return (
        <GameCard
          key={card.id}
          game={card.data}
          noSpoiler={noSpoiler}
          onSelect={onSelectNbaGame}
          onOpenReplay={onOpenNbaReplay}
          isFavoriteTeam={isFavoriteNba}
          onToggleFavorite={onToggleFavorite}
          onInspectPlayer={onInspectNbaPlayer}
          onInspectTeam={onInspectNbaTeam}
        />
      );
    }
    if (card.kind === 'soccer') {
      return (
        <SoccerMatchCard
          key={card.id}
          match={card.data}
          noSpoiler={noSpoiler}
          onSelect={onSelectSoccerMatch}
          isFavoriteTeam={isFavoriteSoccer}
          onToggleFavorite={onToggleFavorite}
          onInspectTeam={onInspectSoccerClub}
        />
      );
    }
    return (
      <LolMatchCard
        key={card.id}
        match={card.data}
        noSpoiler={noSpoiler}
        onSelect={onSelectLolMatch}
        isFavoriteTeam={isFavoriteLol}
        onToggleFavorite={onToggleFavorite}
        onInspectTeam={onInspectLolTeam}
      />
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. My Favorite Teams Quick-Hub Strip OR Onboarding Starter Grid */}
      <div className="rounded-3xl border border-zinc-200/85 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
            <h2 className="text-sm font-extrabold text-zinc-900 sm:text-base dark:text-white">
              {hasFavs
                ? `我的跨运动主队 (${favorites.length})`
                : '定制你的 NBA · 足球 · LOL 专属看球时间流'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>搜索添加主队</span>
          </button>
        </div>

        {hasFavs ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {favorites.map((fav) => (
              <button
                key={`${fav.sport}:${fav.teamKey}`}
                type="button"
                onClick={() => {
                  if (fav.sport === 'nba') {
                    onInspectNbaTeam({
                      abbr: fav.teamKey,
                      nameCn: fav.teamName,
                      logo: fav.teamLogo,
                    });
                  } else if (fav.sport === 'soccer') {
                    onInspectSoccerClub({
                      id: fav.teamKey,
                      nameCn: fav.teamName,
                      logo: fav.teamLogo,
                    });
                  } else {
                    onInspectLolTeam({
                      code: fav.teamKey,
                      name: fav.teamName,
                      logo: fav.teamLogo,
                    });
                  }
                }}
                className="group inline-flex items-center gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/85 px-3 py-1.5 text-xs font-extrabold text-zinc-800 transition hover:border-amber-400/60 hover:bg-amber-50/40 dark:border-zinc-800 dark:bg-zinc-800/75 dark:text-zinc-100"
              >
                {fav.teamLogo ? (
                  <img
                    src={fav.teamLogo}
                    alt={fav.teamName}
                    className={`h-4.5 w-4.5 object-contain ${
                      fav.sport === 'lol' ? 'rounded-sm bg-zinc-900 p-0.5' : ''
                    }`}
                  />
                ) : (
                  <span className="rounded-sm bg-zinc-900 px-1 text-[10px] text-white">
                    {fav.teamKey}
                  </span>
                )}
                <span>{fav.teamName}</span>
                <span className="text-[10px] font-semibold text-zinc-400 uppercase">
                  {fav.sport === 'soccer' ? '足球' : fav.sport.toUpperCase()}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              轻触下方热门球队一键加星，或按 <kbd className="rounded-sm border border-zinc-300 px-1 font-mono text-[10px] dark:border-zinc-700">⌘K</kbd> 搜索任意俱乐部与战队。未关注前默认展示全站三栖精选赛程：
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTER_SUGGESTIONS.map((s) => (
                <button
                  key={`${s.sport}:${s.teamKey}`}
                  type="button"
                  onClick={() => onToggleFavorite(s)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-bold text-zinc-700 transition hover:border-amber-400 hover:bg-amber-50/50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  {s.teamLogo && (
                    <img
                      src={s.teamLogo}
                      alt={s.teamName}
                      className="h-4 w-4 object-contain"
                    />
                  )}
                  <span>+ {s.teamName}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading && !pulse ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-52 animate-pulse rounded-3xl border border-zinc-200/60 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            />
          ))}
        </div>
      ) : (
        <>
          {/* 2. Live Across All Sports */}
          {liveCards.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 px-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                <span>
                  正在直播 · 跨运动同屏实时同步 ({liveCards.length})
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {liveCards.map(renderCard)}
              </div>
            </section>
          )}

          {/* 3. Chronological Multi-Sport Upcoming Schedule */}
          {upcomingDateGroups.length > 0 ? (
            <div className="space-y-6">
              {upcomingDateGroups.map((grp) => (
                <section key={grp.date} className="space-y-3">
                  <div className="flex items-center gap-2.5 px-0.5">
                    <span className="text-sm font-extrabold text-zinc-800 tabular-nums dark:text-zinc-200">
                      {grp.label} · {grp.subLabel}
                    </span>
                    <span className="text-xs font-medium text-zinc-400 tabular-nums">
                      {grp.cards.length} 场跨界看点
                    </span>
                    <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
                  </div>
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
                  >
                    {grp.cards.map(renderCard)}
                  </motion.div>
                </section>
              ))}
            </div>
          ) : (
            hasFavs &&
            liveCards.length === 0 && (
              <div className="rounded-3xl border border-dashed border-zinc-200 bg-white/60 py-12 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
                你关注的主队未来数日暂无已排定比赛，可点击上方主队徽章查看完整赛季赛历
              </div>
            )
          )}

          {/* 4. Recent Completed Recap */}
          {recentCards.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 px-0.5 text-sm font-extrabold text-zinc-700 dark:text-zinc-300">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>
                  {hasFavs ? '关注主队近期完赛战报' : '全站近期完赛精选'}
                </span>
                <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {recentCards.map(renderCard)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
