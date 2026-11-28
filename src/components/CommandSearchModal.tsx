import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  Search,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  CrossSportPulseResponse,
  SearchDirectoryItem,
} from '../types/search';
import type { FavoriteTeam } from '../types/user';
import { useSearchDirectory } from '../hooks/useGlobalPulseAndSearch';

interface CommandSearchModalProps {
  open: boolean;
  pulse: CrossSportPulseResponse | null;
  noSpoiler: boolean;
  isFavorite: (sport: 'nba' | 'soccer' | 'lol', teamKey: string) => boolean;
  onToggleFavorite: (team: FavoriteTeam) => void;
  onSelectEntity: (item: SearchDirectoryItem) => void;
  onSelectMatch: (
    sport: 'nba' | 'soccer' | 'lol',
    matchId: string
  ) => void;
  onClose: () => void;
}

const SPORT_BADGE_CLS: Record<'nba' | 'soccer' | 'lol', string> = {
  nba: 'bg-amber-500/14 text-amber-700 dark:text-amber-300',
  soccer: 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300',
  lol: 'bg-indigo-500/14 text-indigo-700 dark:text-indigo-300',
};

const SPORT_LABEL: Record<'nba' | 'soccer' | 'lol', string> = {
  nba: 'NBA',
  soccer: '足球',
  lol: 'LOL',
};

export function CommandSearchModal({
  open,
  pulse,
  noSpoiler,
  isFavorite,
  onToggleFavorite,
  onSelectEntity,
  onSelectMatch,
  onClose,
}: CommandSearchModalProps) {
  const { items, loading } = useSearchDirectory(open);
  const [query, setQuery] = useState<string>('');
  const [sportFilter, setSportFilter] = useState<'all' | 'nba' | 'soccer' | 'lol'>(
    'all'
  );
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  const trimmed = query.trim().toLowerCase();

  // Matching Live / Upcoming Matches for the query
  const matchingGames = useMemo(() => {
    if (!pulse || trimmed.length < 1) return [];
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    const results: Array<{
      key: string;
      sport: 'nba' | 'soccer' | 'lol';
      id: string;
      title: string;
      status: string;
      isLive: boolean;
    }> = [];

    if (sportFilter === 'all' || sportFilter === 'nba') {
      for (const g of [...pulse.nba.liveGames, ...pulse.nba.upcomingGames.slice(0, 20)]) {
        const hay = `${g.away.nameCn} ${g.away.fullNameCn} ${g.away.abbr} ${g.home.nameCn} ${g.home.fullNameCn} ${g.home.abbr}`.toLowerCase();
        if (tokens.every((tk) => hay.includes(tk))) {
          results.push({
            key: `m:nba:${g.id}`,
            sport: 'nba',
            id: g.id,
            title:
              g.state === 'in' && !noSpoiler
                ? `${g.away.nameCn} ${g.away.score ?? 0} - ${g.home.score ?? 0} ${g.home.nameCn}`
                : `${g.away.nameCn} vs ${g.home.nameCn}`,
            status:
              g.state === 'in'
                ? noSpoiler
                  ? '直播中'
                  : g.statusText
                : `${g.beijingDate.slice(5)} ${g.beijingTime}`,
            isLive: g.state === 'in',
          });
        }
      }
    }

    if (sportFilter === 'all' || sportFilter === 'soccer') {
      for (const m of [
        ...pulse.soccer.liveMatches,
        ...pulse.soccer.upcomingMatches.slice(0, 24),
      ]) {
        const hay = `${m.home.nameCn} ${m.home.fullNameCn} ${m.away.nameCn} ${m.away.fullNameCn} ${m.leagueNameCn} ${m.leagueShortCn}`.toLowerCase();
        if (tokens.every((tk) => hay.includes(tk))) {
          results.push({
            key: `m:soccer:${m.id}`,
            sport: 'soccer',
            id: m.id,
            title:
              m.state === 'in' && !noSpoiler
                ? `${m.home.nameCn} ${m.home.score ?? 0} : ${m.away.score ?? 0} ${m.away.nameCn}`
                : `${m.home.nameCn} vs ${m.away.nameCn}`,
            status: `${m.leagueShortCn} · ${
              m.state === 'in'
                ? noSpoiler
                  ? '直播中'
                  : m.statusText
                : `${m.beijingDate.slice(5)} ${m.beijingTime}`
            }`,
            isLive: m.state === 'in',
          });
        }
      }
    }

    if (sportFilter === 'all' || sportFilter === 'lol') {
      for (const m of [...pulse.lol.liveMatches, ...pulse.lol.upcomingMatches.slice(0, 16)]) {
        const hay = `${m.teamA.code} ${m.teamA.name} ${m.teamB.code} ${m.teamB.name} ${m.leagueName}`.toLowerCase();
        if (tokens.every((tk) => hay.includes(tk))) {
          results.push({
            key: `m:lol:${m.id}`,
            sport: 'lol',
            id: m.id,
            title:
              m.state === 'inProgress' && !noSpoiler
                ? `${m.teamA.code} ${m.teamA.gameWins} : ${m.teamB.gameWins} ${m.teamB.code}`
                : `${m.teamA.code} vs ${m.teamB.code}`,
            status: `${m.leagueName} BO${m.bestOf} · ${
              m.state === 'inProgress' ? '直播中' : `${m.beijingDate.slice(5)} ${m.beijingTime}`
            }`,
            isLive: m.state === 'inProgress',
          });
        }
      }
    }

    return results.slice(0, 4);
  }, [pulse, trimmed, sportFilter, noSpoiler]);

  const filteredEntities = useMemo(() => {
    const pool =
      sportFilter === 'all'
        ? items
        : items.filter((it) => it.sport === sportFilter);

    if (!trimmed) {
      // Curated starter showcase across NBA, Football & LOL
      const pickTop = (sp: 'nba' | 'soccer' | 'lol', count: number) =>
        pool.filter((x) => x.sport === sp).slice(0, count);

      if (sportFilter !== 'all') return pool.slice(0, 18);
      return [
        ...pickTop('nba', 6),
        ...pickTop('soccer', 6),
        ...pickTop('lol', 6),
      ];
    }

    const tokens = trimmed.split(/\s+/).filter(Boolean);
    const scored: Array<{ item: SearchDirectoryItem; score: number }> = [];

    for (const it of pool) {
      const titleLow = it.titleCn.toLowerCase();
      const idLow = it.id.toLowerCase();
      if (!tokens.every((tk) => it.keywords.includes(tk) || titleLow.includes(tk))) {
        continue;
      }
      let score = it.priority;
      if (titleLow === trimmed || idLow === trimmed) score += 120;
      else if (titleLow.startsWith(trimmed) || idLow.startsWith(trimmed)) score += 75;
      else if (it.teamNameCn?.toLowerCase() === trimmed) score += 60;
      if (it.kind.endsWith('_team') || it.kind === 'soccer_club') score += 8;
      scored.push({ item: it, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 20).map((s) => s.item);
  }, [items, sportFilter, trimmed]);

  useEffect(() => {
    setActiveIdx(0);
  }, [trimmed, sportFilter]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) =>
          Math.min(Math.max(0, filteredEntities.length - 1), i + 1)
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filteredEntities[activeIdx]) {
        e.preventDefault();
        onSelectEntity(filteredEntities[activeIdx]);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filteredEntities, activeIdx, onSelectEntity, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-12 sm:pt-20">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="relative z-10 flex max-h-[80dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-zinc-200/85 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-2.5 border-b border-zinc-200/75 px-4 py-3.5 dark:border-zinc-800">
              <Search className="h-4.5 w-4.5 shrink-0 text-zinc-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索球队、俱乐部、球星或电竞选手（如 库里 / 皇马 / BLG / Faker）…"
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 focus:outline-none dark:text-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 px-2 py-0.5 text-[11px] font-bold text-zinc-400 hover:text-zinc-700 dark:border-zinc-700"
              >
                ESC
              </button>
            </div>

            {/* Sport Scope Filter Strip */}
            <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/75 px-4 py-2 dark:border-zinc-800/80 dark:bg-zinc-950/40">
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    { id: 'all' as const, label: '全站搜索' },
                    { id: 'nba' as const, label: 'NBA' },
                    { id: 'soccer' as const, label: '欧洲足球' },
                    { id: 'lol' as const, label: 'LOL 电竞' },
                  ] as const
                ).map((tab) => {
                  const active = sportFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSportFilter(tab.id)}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="hidden text-[11px] text-zinc-400 sm:inline">
                ↑↓ 选择 · Enter 直达 · ★ 关注主队
              </span>
            </div>

            {/* Results Body */}
            <div className="flex-1 overflow-y-auto p-2.5">
              {/* Direct Live / Upcoming Match Hits */}
              {matchingGames.length > 0 && (
                <div className="mb-2.5">
                  <div className="px-2.5 py-1 text-[11px] font-extrabold text-zinc-400">
                    近期焦点赛程直达
                  </div>
                  <div className="space-y-1">
                    {matchingGames.map((mg) => (
                      <button
                        key={mg.key}
                        type="button"
                        onClick={() => {
                          onSelectMatch(mg.sport, mg.id);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-2xl bg-zinc-50/90 px-3 py-2 text-left text-xs transition hover:bg-zinc-100 dark:bg-zinc-800/55 dark:hover:bg-zinc-800"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                              SPORT_BADGE_CLS[mg.sport]
                            }`}
                          >
                            {SPORT_LABEL[mg.sport]}
                          </span>
                          {mg.isLive && (
                            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                          )}
                          <span className="truncate font-extrabold text-zinc-900 dark:text-white">
                            {mg.title}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
                          <span>{mg.status}</span>
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-300" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="px-2.5 py-1 text-[11px] font-extrabold text-zinc-400">
                {trimmed ? `球队 / 俱乐部 / 球员选手 (${filteredEntities.length})` : '热门主队与明星索引'}
              </div>

              {loading && items.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-400">
                  正在建立三栖球队与球星索引…
                </div>
              ) : filteredEntities.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-400">
                  未找到与「{query}」匹配的球队或球员，试试中文简称或英文缩写
                </div>
              ) : (
                <div className="space-y-0.5">
                  {filteredEntities.map((it, idx) => {
                    const isTeam =
                      it.kind === 'nba_team' ||
                      it.kind === 'soccer_club' ||
                      it.kind === 'lol_team';
                    const fav =
                      isTeam && it.teamKey
                        ? isFavorite(it.sport, it.teamKey)
                        : false;
                    const active = idx === activeIdx;

                    return (
                      <div
                        key={it.uid}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          onSelectEntity(it);
                          onClose();
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2.5 transition ${
                          active
                            ? 'bg-zinc-100 dark:bg-zinc-800/90'
                            : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/45'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/70 p-1 dark:border-zinc-700 ${
                              it.sport === 'lol'
                                ? 'bg-zinc-900'
                                : 'bg-white dark:bg-zinc-800'
                            }`}
                          >
                            {it.logo ? (
                              <img
                                src={it.logo}
                                alt={it.titleCn}
                                loading="lazy"
                                className={`h-full w-full ${
                                  isTeam ? 'object-contain' : 'rounded-lg object-cover'
                                }`}
                              />
                            ) : isTeam ? (
                              <Users className="h-4 w-4 text-zinc-400" />
                            ) : (
                              <User className="h-4 w-4 text-zinc-400" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                                  SPORT_BADGE_CLS[it.sport]
                                }`}
                              >
                                {SPORT_LABEL[it.sport]}
                              </span>
                              <span className="truncate text-sm font-extrabold text-zinc-900 dark:text-white">
                                {it.titleCn}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                              {it.subtitle}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isTeam && it.teamKey && (
                            <button
                              type="button"
                              title={fav ? '取消关注主队' : '加星关注主队'}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite({
                                  sport: it.sport,
                                  teamKey: it.teamKey!,
                                  teamName: it.teamNameCn || it.titleCn,
                                  teamLogo: it.logo || '',
                                });
                              }}
                              className={`rounded-full p-1.5 transition ${
                                fav
                                  ? 'text-amber-400'
                                  : 'text-zinc-300 hover:bg-zinc-200/60 hover:text-amber-400 dark:text-zinc-600 dark:hover:bg-zinc-700'
                              }`}
                            >
                              <Star
                                className={`h-4 w-4 ${fav ? 'fill-amber-400' : ''}`}
                              />
                            </button>
                          )}
                          <span className="rounded-lg bg-zinc-200/65 px-2 py-0.5 text-[11px] font-bold text-zinc-600 dark:bg-zinc-700/80 dark:text-zinc-300">
                            {isTeam ? '主页' : '档案'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
