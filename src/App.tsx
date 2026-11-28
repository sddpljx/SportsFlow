import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarDays,
  Eye,
  EyeOff,
  History,
  Moon,
  RefreshCw,
  Star,
  Sun,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import type {
  GameDetailResponse,
  GameState,
  NbaTeamHubSeed,
  NormalizedGame,
  PlayerCardSeed,
} from './types/nba';
import type {
  LolMatchCardData,
  LolMatchDetailResponse,
  LolRegionFilter,
} from './types/lol';
import {
  addDays,
  getBeijingToday,
  useGameDetail,
  useNbaLeaders,
  useNbaTimelineHistory,
  useScoreboard,
  useStandings,
} from './hooks/useNbaData';
import {
  useLolMatchDetail,
  useLolSchedule,
  useLolStandings,
} from './hooks/useLolData';
import { useUserFavorites } from './hooks/useUserFavorites';
import { AuthModal } from './components/AuthModal';
import { DateStrip, formatBeijingDateMeta } from './components/DateStrip';
import { GameCard } from './components/GameCard';
import { GameDetailSheet, type DetailTab } from './components/GameDetailSheet';
import { NbaDailyPerformers } from './components/NbaDailyPerformers';
import { NbaTeamSheet } from './components/NbaTeamSheet';
import { NbaUpcomingTimeline } from './components/NbaUpcomingTimeline';
import { PlayerTrendSheet } from './components/PlayerTrendSheet';
import { StandingsView } from './components/StandingsView';
import { LolRegionStrip } from './components/LolRegionStrip';
import { LolMatchCard } from './components/LolMatchCard';
import { LolDetailSheet } from './components/LolDetailSheet';
import { LolStandingsView } from './components/LolStandingsView';

type SportMode = 'nba' | 'lol';
type LolStatusFilter = 'all' | 'upcoming' | 'completed';

interface InitialUrlState {
  sport: SportMode;
  view: 'scores' | 'standings';
  date: string | null;
  region: LolRegionFilter;
  nbaGameId: string | null;
  lolMatchId: string | null;
  lolGameNum: number | undefined;
  nbaTeamAbbr: string | null;
}

function parseInitialUrl(): InitialUrlState {
  if (typeof window === 'undefined') {
    return {
      sport: 'nba',
      view: 'scores',
      date: null,
      region: 'all',
      nbaGameId: null,
      lolMatchId: null,
      lolGameNum: undefined,
      nbaTeamAbbr: null,
    };
  }
  const sp = new URLSearchParams(window.location.search);
  const rawSport = sp.get('sport');
  const matchParam = sp.get('match');
  const sport: SportMode =
    rawSport === 'lol' || (!rawSport && matchParam) ? 'lol' : 'nba';
  const view = sp.get('view') === 'standings' ? 'standings' : 'scores';
  const rawDate = sp.get('date');
  const date = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const rawRegion = sp.get('region');
  const region: LolRegionFilter =
    rawRegion === 'lpl' || rawRegion === 'lck' || rawRegion === 'intl'
      ? rawRegion
      : 'all';
  const nbaGameId = sp.get('game') || null;
  const lolMatchId = matchParam || null;
  const gNum = Number(sp.get('g'));
  const lolGameNum = Number.isFinite(gNum) && gNum >= 1 && gNum <= 5 ? gNum : undefined;
  const rawTeam = sp.get('team');
  const nbaTeamAbbr = rawTeam ? rawTeam.trim().toUpperCase() : null;

  return {
    sport,
    view,
    date,
    region,
    nbaGameId,
    lolMatchId,
    lolGameNum,
    nbaTeamAbbr,
  };
}

function makePlaceholderNbaGame(id: string): NormalizedGame {
  return {
    id,
    startTimeIso: new Date().toISOString(),
    beijingDate: '',
    beijingTime: '',
    state: 'post',
    statusText: '加载中...',
    period: 4,
    displayClock: '',
    away: {
      id: 'away',
      abbr: 'NBA',
      nameCn: '客队',
      fullNameCn: '加载中',
      cityCn: '',
      nameEn: 'Away',
      logo: '',
      color: '#52525B',
      record: '',
      score: null,
      winner: false,
      linescores: [],
      topPerformers: [],
    },
    home: {
      id: 'home',
      abbr: 'NBA',
      nameCn: '主队',
      fullNameCn: '加载中',
      cityCn: '',
      nameEn: 'Home',
      logo: '',
      color: '#52525B',
      record: '',
      score: null,
      winner: false,
      linescores: [],
      topPerformers: [],
    },
  };
}

function makePlaceholderLolMatch(id: string): LolMatchCardData {
  return {
    id,
    startTimeIso: '',
    beijingDate: '',
    beijingTime: '',
    state: 'completed',
    statusText: '加载中...',
    leagueSlug: 'lol',
    leagueName: 'LOL',
    leagueLogo: '',
    blockName: '',
    bestOf: 3,
    teamA: { id: 'a', code: '...', name: '加载中', logo: '', gameWins: 0 },
    teamB: { id: 'b', code: '...', name: '加载中', logo: '', gameWins: 0 },
  };
}

export function App() {
  const todayBeijing = getBeijingToday();
  const initUrl = useMemo(() => parseInitialUrl(), []);

  const [sport, setSport] = useState<SportMode>(initUrl.sport);
  const [view, setView] = useState<'scores' | 'standings'>(initUrl.view);
  const showDebugTools = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('debug') === '1';
  }, []);
  const [simulate, setSimulate] = useState<boolean>(false);
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [noSpoiler, setNoSpoiler] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const v =
        window.localStorage.getItem('newsflow:no_spoiler') ??
        window.localStorage.getItem('newsflow:nba:no_spoiler');
      return v === '1';
    } catch {
      return false;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem('newsflow:no_spoiler', noSpoiler ? '1' : '0');
      window.localStorage.setItem('newsflow:nba:no_spoiler', noSpoiler ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [noSpoiler]);

  // NBA State (null = default Upcoming Games Stream; YYYY-MM-DD = Date Filter)
  const [selectedDate, setSelectedDate] = useState<string | null>(initUrl.date);
  const [selectedNbaGame, setSelectedNbaGame] = useState<NormalizedGame | null>(() =>
    initUrl.nbaGameId ? makePlaceholderNbaGame(initUrl.nbaGameId) : null
  );
  const [detailInitialTab, setDetailInitialTab] = useState<DetailTab>('boxscore');
  const [detailAutoReplay, setDetailAutoReplay] = useState<boolean>(false);
  const [detailOpenNonce, setDetailOpenNonce] = useState<number>(0);
  const [inspectedNbaPlayer, setInspectedNbaPlayer] =
    useState<PlayerCardSeed | null>(null);
  const [inspectedNbaTeam, setInspectedNbaTeam] = useState<NbaTeamHubSeed | null>(() =>
    initUrl.nbaTeamAbbr ? { abbr: initUrl.nbaTeamAbbr } : null
  );

  const openNbaGameDetail = useCallback(
    (chosen: NormalizedGame, tab?: DetailTab, autoReplay = false) => {
      const resolvedTab: DetailTab =
        tab ??
        (chosen.state === 'pre'
          ? 'preview'
          : noSpoiler && (chosen.state === 'post' || chosen.state === 'in')
          ? 'live'
          : 'boxscore');
      const resolvedAutoReplay =
        autoReplay ||
        (noSpoiler && chosen.state === 'post' && resolvedTab === 'live');

      setDetailInitialTab(resolvedTab);
      setDetailAutoReplay(resolvedAutoReplay);
      setDetailOpenNonce((n) => n + 1);
      setSelectedNbaGame(chosen);
    },
    [noSpoiler]
  );

  // LOL State
  const [lolRegion, setLolRegion] = useState<LolRegionFilter>(initUrl.region);
  const [lolStatusFilter, setLolStatusFilter] = useState<LolStatusFilter>('all');
  const [selectedLolMatch, setSelectedLolMatch] = useState<LolMatchCardData | null>(() =>
    initUrl.lolMatchId ? makePlaceholderLolMatch(initUrl.lolMatchId) : null
  );
  const [selectedLolGameNum, setSelectedLolGameNum] = useState<number | undefined>(
    initUrl.lolGameNum
  );

  const openLolMatchDetail = useCallback(
    (chosen: LolMatchCardData, explicitGameNum?: number) => {
      // When anti-spoiler is ON, always open at Game 1 so total games played is never spoiled!
      const startGame =
        explicitGameNum ??
        (noSpoiler && (chosen.state === 'completed' || chosen.state === 'inProgress')
          ? 1
          : undefined);
      setSelectedLolGameNum(startGame);
      setSelectedLolMatch(chosen);
    },
    [noSpoiler]
  );

  const [dark, setDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // ==========================================================
  // Auth & Dual-Track Favorite Teams State
  // ==========================================================
  const {
    user,
    favorites,
    isFavorite,
    toggleFavorite,
    login,
    register,
    logout,
  } = useUserFavorites();

  const isFavoriteNba = useCallback(
    (abbr: string) => isFavorite('nba', abbr),
    [isFavorite]
  );
  const isFavoriteLol = useCallback(
    (code: string) => isFavorite('lol', code),
    [isFavorite]
  );

  const activeFavCount = useMemo(
    () => favorites.filter((f) => f.sport === sport).length,
    [favorites, sport]
  );

  useEffect(() => {
    if (activeFavCount === 0 && onlyFavorites) {
      setOnlyFavorites(false);
    }
  }, [activeFavCount, onlyFavorites]);

  // ==========================================================
  // NBA Data Hooks (paused cleanly when sport === 'lol')
  // ==========================================================
  const {
    detail: nbaDetail,
    setDetail: setNbaDetail,
    loading: nbaDetailLoading,
    error: nbaDetailError,
  } = useGameDetail(sport === 'nba' ? selectedNbaGame?.id ?? null : null, simulate);

  useEffect(() => {
    if (nbaDetail?.game && selectedNbaGame?.id === nbaDetail.game.id) {
      setSelectedNbaGame(nbaDetail.game);
    }
  }, [nbaDetail, selectedNbaGame?.id]);

  const handleLiveNbaDetail = useCallback(
    (incoming: GameDetailResponse) => {
      setNbaDetail(incoming);
      setSelectedNbaGame(incoming.game);
    },
    [setNbaDetail]
  );

  const {
    data: nbaBoard,
    upcomingData: nbaUpcoming,
    loading: nbaLoading,
    error: nbaError,
    lastPulseAt: nbaPulse,
    manualRefresh: refreshNba,
  } = useScoreboard(
    sport === 'nba',
    selectedDate,
    simulate,
    selectedNbaGame?.id ?? null,
    handleLiveNbaDetail
  );

  const openNbaGameById = useCallback(
    (gameId: string) => {
      const known = [
        ...(nbaBoard?.games ?? []),
        ...(nbaUpcoming?.liveGames ?? []),
        ...(nbaUpcoming?.upcomingGroups.flatMap((g) => g.games) ?? []),
      ].find((g) => g.id === gameId);
      setInspectedNbaTeam(null);
      openNbaGameDetail(known ?? makePlaceholderNbaGame(gameId));
    },
    [nbaBoard, nbaUpcoming, openNbaGameDetail]
  );

  const timelineScrollSnapRef = useRef<{
    scrollHeight: number;
    scrollY: number;
  } | null>(null);

  const captureTimelineScrollSnap = useCallback(() => {
    timelineScrollSnapRef.current = {
      scrollHeight: document.documentElement.scrollHeight,
      scrollY: window.scrollY,
    };
  }, []);

  const {
    historyBlocks: nbaHistoryBlocks,
    loadingHistory: nbaHistoryLoading,
    hasMoreHistory: nbaHasMoreHistory,
    nextHintDate: nbaNextHistoryDate,
    loadPreviousMatchday: loadPreviousNbaMatchday,
    clearHistory: clearNbaHistory,
  } = useNbaTimelineHistory(
    sport === 'nba' && view === 'scores' && selectedDate === null,
    nbaUpcoming?.recentCompletedDate ?? null,
    todayBeijing,
    captureTimelineScrollSnap
  );

  const handleSelectNbaDate = useCallback((target: string | null) => {
    setSelectedDate((prev) => {
      if (prev === null && target === null) {
        const anchor = document.getElementById('nba-upcoming-anchor');
        if (anchor) {
          const y = anchor.getBoundingClientRect().top + window.scrollY - 118;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
      }
      return target;
    });
  }, []);

  useEffect(() => {
    if (!selectedNbaGame) return;
    if (selectedDate !== null && nbaBoard) {
      const updated = nbaBoard.games.find((g) => g.id === selectedNbaGame.id);
      if (updated) setSelectedNbaGame(updated);
    } else if (selectedDate === null && nbaUpcoming) {
      const all = [
        ...nbaUpcoming.liveGames,
        ...nbaUpcoming.upcomingGroups.flatMap((grp) => grp.games),
      ];
      const updated = all.find((g) => g.id === selectedNbaGame.id);
      if (updated) setSelectedNbaGame(updated);
    }
  }, [selectedDate, nbaBoard, nbaUpcoming, selectedNbaGame?.id]);

  const {
    data: nbaStandings,
    loading: nbaStandingsLoading,
    error: nbaStandingsError,
  } = useStandings(sport === 'nba' && view === 'standings');

  const { data: nbaLeaders, loading: nbaLeadersLoading } = useNbaLeaders(
    sport === 'nba' && view === 'standings'
  );

  // ==========================================================
  // LOL Data Hooks (paused cleanly when sport === 'nba')
  // ==========================================================
  const {
    detail: lolDetail,
    setDetail: setLolDetail,
    loading: lolDetailLoading,
    error: lolDetailError,
  } = useLolMatchDetail(
    sport === 'lol' ? selectedLolMatch?.id ?? null : null,
    selectedLolGameNum,
    simulate
  );

  useEffect(() => {
    if (lolDetail?.match && selectedLolMatch?.id === lolDetail.match.id) {
      setSelectedLolMatch(lolDetail.match);
    }
  }, [lolDetail, selectedLolMatch?.id]);

  const handleLiveLolDetail = useCallback(
    (incoming: LolMatchDetailResponse) => {
      setLolDetail(incoming);
      setSelectedLolMatch(incoming.match);
    },
    [setLolDetail]
  );

  const {
    data: lolSched,
    loading: lolLoading,
    error: lolError,
    lastPulseAt: lolPulse,
    manualRefresh: refreshLol,
  } = useLolSchedule(
    sport === 'lol',
    lolRegion,
    simulate,
    selectedLolMatch?.id ?? null,
    selectedLolGameNum,
    handleLiveLolDetail
  );

  useEffect(() => {
    if (!selectedLolMatch || !lolSched) return;
    const updated = lolSched.matches.find((m) => m.id === selectedLolMatch.id);
    if (updated) setSelectedLolMatch(updated);
  }, [lolSched, selectedLolMatch?.id]);

  const {
    data: lolStandings,
    loading: lolStandingsLoading,
    error: lolStandingsError,
  } = useLolStandings(sport === 'lol' && view === 'standings');

  // ==========================================================
  // URL Deep-Link Synchronization & One-Click Share Link
  // ==========================================================
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentSp = new URLSearchParams(window.location.search);
    const nextSp = new URLSearchParams();

    if (currentSp.get('debug') === '1') nextSp.set('debug', '1');
    if (sport !== 'nba') nextSp.set('sport', sport);
    if (view !== 'scores') nextSp.set('view', view);

    if (sport === 'nba') {
      if (selectedDate) nextSp.set('date', selectedDate);
      if (selectedNbaGame?.id) nextSp.set('game', selectedNbaGame.id);
      else if (inspectedNbaTeam?.abbr) nextSp.set('team', inspectedNbaTeam.abbr);
    } else {
      if (lolRegion !== 'all') nextSp.set('region', lolRegion);
      if (selectedLolMatch?.id) {
        nextSp.set('match', selectedLolMatch.id);
        if (selectedLolGameNum) nextSp.set('g', String(selectedLolGameNum));
      }
    }

    const qs = nextSp.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    const currUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    sport,
    view,
    selectedDate,
    selectedNbaGame?.id,
    inspectedNbaTeam?.abbr,
    lolRegion,
    selectedLolMatch?.id,
    selectedLolGameNum,
  ]);

  const copyShareLink = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Fallback for non-HTTPS clipboard contexts
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    }
  }, []);

  // ==========================================================
  // Client-Side Favorite Pinning & Filtering (Zero Cache Split!)
  // ==========================================================
  const isNbaGameFav = useCallback(
    (g: NormalizedGame) =>
      isFavoriteNba(g.away.abbr) || isFavoriteNba(g.home.abbr),
    [isFavoriteNba]
  );

  const rawNbaGames = nbaBoard?.games ?? [];
  const nbaGames = useMemo(() => {
    const source = onlyFavorites ? rawNbaGames.filter(isNbaGameFav) : rawNbaGames;
    const stateOrder: Record<GameState, number> = { in: 0, pre: 1, post: 2 };

    return [...source].sort((a, b) => {
      if (stateOrder[a.state] !== stateOrder[b.state]) {
        return stateOrder[a.state] - stateOrder[b.state];
      }
      const aFav = isNbaGameFav(a) ? 0 : 1;
      const bFav = isNbaGameFav(b) ? 0 : 1;
      if (aFav !== bFav) return aFav - bFav;
      if (noSpoiler && a.state === 'post') {
        const exDiff = (b.excitement?.score ?? 0) - (a.excitement?.score ?? 0);
        if (exDiff !== 0) return exDiff;
      }
      return a.startTimeIso.localeCompare(b.startTimeIso);
    });
  }, [rawNbaGames, onlyFavorites, noSpoiler, isNbaGameFav]);

  const nbaUpcomingGrouped = useMemo(() => {
    if (!nbaUpcoming) {
      return { liveList: [], dateGroups: [], totalShown: 0, rawTotal: 0 };
    }
    const sortFavThenTime = (arr: NormalizedGame[]) =>
      [...arr].sort((a, b) => {
        const aFav = isNbaGameFav(a) ? 0 : 1;
        const bFav = isNbaGameFav(b) ? 0 : 1;
        if (aFav !== bFav) return aFav - bFav;
        return a.startTimeIso.localeCompare(b.startTimeIso);
      });

    const rawLive = nbaUpcoming.liveGames;
    const liveList = sortFavThenTime(
      onlyFavorites ? rawLive.filter(isNbaGameFav) : rawLive
    );

    let shownUpcoming = 0;
    const dateGroups = nbaUpcoming.upcomingGroups
      .map((grp) => {
        const filtered = onlyFavorites
          ? grp.games.filter(isNbaGameFav)
          : grp.games;
        shownUpcoming += filtered.length;
        const meta = formatBeijingDateMeta(grp.date, todayBeijing);
        return {
          date: grp.date,
          meta,
          items: sortFavThenTime(filtered),
        };
      })
      .filter((grp) => grp.items.length > 0);

    return {
      liveList,
      dateGroups,
      totalShown: liveList.length + shownUpcoming,
      rawTotal: rawLive.length + nbaUpcoming.totalUpcoming,
    };
  }, [nbaUpcoming, onlyFavorites, isNbaGameFav, todayBeijing]);

  const rawLolMatches = lolSched?.matches ?? [];
  const lolGrouped = useMemo(() => {
    const isMatchFav = (m: LolMatchCardData) =>
      isFavoriteLol(m.teamA.code) || isFavoriteLol(m.teamB.code);

    const favFiltered = onlyFavorites
      ? rawLolMatches.filter(isMatchFav)
      : rawLolMatches;
    const matches =
      lolStatusFilter === 'upcoming'
        ? favFiltered.filter((m) => m.state !== 'completed')
        : lolStatusFilter === 'completed'
        ? favFiltered.filter((m) => m.state === 'completed')
        : favFiltered;

    const sortFavFirst = (arr: LolMatchCardData[]) =>
      [...arr].sort((a, b) => (isMatchFav(a) ? 0 : 1) - (isMatchFav(b) ? 0 : 1));

    const liveList = sortFavFirst(matches.filter((m) => m.state === 'inProgress'));
    const rest = matches.filter((m) => m.state !== 'inProgress');

    const dateGroups: { date: string; label: string; items: LolMatchCardData[] }[] = [];
    for (const m of rest) {
      const last = dateGroups[dateGroups.length - 1];
      if (last && last.date === m.beijingDate) {
        last.items.push(m);
      } else {
        const [yr, mo, da] = m.beijingDate.split('-');
        const label =
          yr === todayBeijing.slice(0, 4)
            ? `${Number(mo)}月${Number(da)}日`
            : `${yr}年${Number(mo)}月${Number(da)}日`;
        dateGroups.push({ date: m.beijingDate, label, items: [m] });
      }
    }

    for (const grp of dateGroups) {
      grp.items = sortFavFirst(grp.items);
    }

    return { liveList, dateGroups, totalShown: matches.length };
  }, [rawLolMatches, onlyFavorites, lolStatusFilter, isFavoriteLol, todayBeijing]);

  // Desktop Left/Right arrow shortcut for NBA dates
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        sport !== 'nba' ||
        selectedNbaGame ||
        inspectedNbaTeam ||
        inspectedNbaPlayer ||
        authModalOpen ||
        view !== 'scores'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        setSelectedDate((d) => addDays(d ?? todayBeijing, -1));
      } else if (e.key === 'ArrowRight') {
        setSelectedDate((d) => addDays(d ?? todayBeijing, 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    sport,
    selectedNbaGame,
    inspectedNbaTeam,
    inspectedNbaPlayer,
    authModalOpen,
    view,
    todayBeijing,
  ]);

  const lastPulseAt = sport === 'nba' ? nbaPulse : lolPulse;
  const isNbaUpcomingMode = sport === 'nba' && selectedDate === null;
  const liveMatchCount =
    sport === 'nba'
      ? selectedDate === null
        ? nbaUpcoming?.liveCount ?? 0
        : nbaBoard?.liveCount ?? 0
      : lolSched?.liveCount ?? 0;
  const totalMatchCount =
    sport === 'nba'
      ? selectedDate === null
        ? nbaUpcomingGrouped.totalShown
        : rawNbaGames.length
      : lolGrouped.totalShown;

  // ==========================================================
  // Live Browser Tab Ticker (document.title)
  // ==========================================================
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (noSpoiler) {
      document.title = '🔒 防剧透开启 · SportsFlow';
      return;
    }

    if (selectedNbaGame && selectedNbaGame.state === 'in') {
      document.title = `🔴 ${selectedNbaGame.statusText} ${selectedNbaGame.away.nameCn} ${
        selectedNbaGame.away.score ?? 0
      }-${selectedNbaGame.home.score ?? 0} ${selectedNbaGame.home.nameCn} · SportsFlow`;
      return;
    }

    if (selectedLolMatch && selectedLolMatch.state === 'inProgress') {
      const r = selectedLolMatch.liveRift;
      const riftNote = r
        ? ` (${r.blueKills}:${r.redKills})`
        : '';
      document.title = `🔴 ${selectedLolMatch.statusText} ${selectedLolMatch.teamA.code} ${selectedLolMatch.teamA.gameWins}-${selectedLolMatch.teamB.gameWins} ${selectedLolMatch.teamB.code}${riftNote} · SportsFlow`;
      return;
    }

    // Prioritize any live favorite game on active sport
    if (sport === 'nba') {
      const allLiveNba =
        selectedDate === null
          ? nbaUpcoming?.liveGames ?? []
          : rawNbaGames.filter((g) => g.state === 'in');
      const favLive = allLiveNba.find(isNbaGameFav) || allLiveNba[0];
      if (favLive) {
        document.title = `🔴 ${favLive.statusText} ${favLive.away.nameCn} ${
          favLive.away.score ?? 0
        }-${favLive.home.score ?? 0} ${favLive.home.nameCn} · SportsFlow`;
        return;
      }
    } else {
      const allLiveLol = rawLolMatches.filter((m) => m.state === 'inProgress');
      const favLiveLol =
        allLiveLol.find(
          (m) => isFavoriteLol(m.teamA.code) || isFavoriteLol(m.teamB.code)
        ) || allLiveLol[0];
      if (favLiveLol) {
        document.title = `🔴 ${favLiveLol.statusText} ${favLiveLol.teamA.code} ${favLiveLol.teamA.gameWins}-${favLiveLol.teamB.gameWins} ${favLiveLol.teamB.code} · SportsFlow`;
        return;
      }
    }

    document.title = 'SportsFlow · NBA & LOL 极速实时赛事流';
  }, [
    noSpoiler,
    sport,
    selectedDate,
    selectedNbaGame,
    selectedLolMatch,
    nbaUpcoming?.liveGames,
    rawNbaGames,
    rawLolMatches,
    isNbaGameFav,
    isFavoriteLol,
  ]);

  return (
    <div className="min-h-screen overflow-x-clip bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Sticky Minimalist Glass Header */}
      <header className="sticky top-0 z-30 w-full overflow-x-clip border-b border-zinc-200/75 bg-zinc-50/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2 sm:gap-2 sm:px-6 sm:py-3">
          {/* Brand + NBA / LOL Sport Switcher */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-[11px] font-black tracking-tighter text-white shadow-2xs sm:h-8 sm:w-8 sm:rounded-xl sm:text-xs dark:bg-white dark:text-zinc-950">
                SF
              </div>
              <span className="hidden text-[15px] font-extrabold tracking-tight md:inline">
                SportsFlow
              </span>
            </div>

            <div className="hidden h-4 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

            <div className="inline-flex shrink-0 rounded-full bg-zinc-200/75 p-0.5 dark:bg-zinc-800/90">
              {(
                [
                  { id: 'nba', label: 'NBA' },
                  { id: 'lol', label: 'LOL' },
                ] as const
              ).map((item) => {
                const active = sport === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSport(item.id)}
                    className={`relative rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[13px] ${
                      active
                        ? 'text-white dark:text-zinc-950'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="header-sport-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-zinc-900 shadow-xs dark:bg-zinc-100"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Controls: View Tabs + Global No-Spoiler + Account + Theme */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <div className="inline-flex shrink-0 rounded-xl bg-zinc-200/70 p-0.5 dark:bg-zinc-800/90">
              {[
                { id: 'scores' as const, label: '赛程', icon: CalendarDays },
                { id: 'standings' as const, label: '榜单', icon: Trophy },
              ].map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-1.5 sm:text-[13px] ${
                      active
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="top-view-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                      />
                    )}
                    <Icon className="relative z-10 hidden h-4 w-4 sm:block" />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Global Anti-Spoiler Toggle (covers both NBA & LOL BO3/BO5!) */}
            <button
              type="button"
              onClick={() => setNoSpoiler((v) => !v)}
              aria-label={noSpoiler ? '关闭防剧透模式' : '开启防剧透模式'}
              title={
                noSpoiler
                  ? '防剧透已开启：隐藏 NBA 比分与 LOL 大比分/决胜局数'
                  : '开启防剧透模式：隐藏完赛/直播比分与系列赛局数，安心补看'
              }
              className={`flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border text-xs font-bold whitespace-nowrap transition active:scale-95 sm:h-auto sm:w-auto sm:px-3 sm:py-1.5 ${
                noSpoiler
                  ? 'border-violet-500/45 bg-violet-500/14 text-violet-700 dark:border-violet-400/40 dark:bg-violet-400/18 dark:text-violet-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              {noSpoiler ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-300" />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              )}
              <span className="hidden sm:inline">
                {noSpoiler ? '防剧透开' : '防剧透'}
              </span>
            </button>

            {showDebugTools && (
              <button
                type="button"
                onClick={() => setSimulate((s) => !s)}
                title="调试模式：模拟实时比分推送"
                className={`flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border text-xs font-bold whitespace-nowrap transition active:scale-95 md:h-auto md:w-auto md:px-3 md:py-1.5 ${
                  simulate
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-400/15 dark:text-emerald-300'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                <Zap
                  className={`h-3.5 w-3.5 shrink-0 ${
                    simulate ? 'fill-emerald-500 text-emerald-500' : 'text-amber-500'
                  }`}
                />
                <span className="hidden md:inline">
                  {simulate ? '演练中' : '演练'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={user ? `${user.username} · 管理关注主队` : '登录 / 管理关注主队'}
              title={user ? `${user.username} · 管理关注主队` : '登录 / 管理关注主队'}
              className={`relative flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-full border px-2 text-xs font-bold whitespace-nowrap transition active:scale-95 sm:h-auto sm:gap-1.5 sm:px-3 sm:py-1.5 ${
                user
                  ? 'border-zinc-900/15 bg-zinc-900 text-white hover:bg-zinc-800 dark:border-white/20 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden max-w-24 truncate sm:inline">
                {user ? user.username : '登录'}
              </span>
              {favorites.length > 0 && (
                <span
                  className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold tabular-nums sm:h-4.5 sm:min-w-4.5 sm:text-[11px] ${
                    user
                      ? 'bg-amber-400 text-zinc-950'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {favorites.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="切换深色模式"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 transition hover:text-zinc-900 active:scale-95 sm:h-9 sm:w-9 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              {dark ? (
                <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              ) : (
                <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Sub-Strip: DateStrip for NBA, RegionStrip for LOL */}
        {view === 'scores' && (
          <div className="mx-auto max-w-6xl border-t border-zinc-200/50 px-2.5 sm:px-6 dark:border-zinc-800/60">
            {sport === 'nba' ? (
              <DateStrip
                selectedDate={selectedDate}
                todayDate={todayBeijing}
                onSelectDate={handleSelectNbaDate}
              />
            ) : (
              <LolRegionStrip
                region={lolRegion}
                onSelectRegion={setLolRegion}
              />
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-3.5 py-4 sm:px-6 sm:py-7">
        {view === 'scores' ? (
          <div className="space-y-4 sm:space-y-5">
            {/* Clean Match Summary + Status / Favorites Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 sm:text-[13px] dark:text-zinc-400">
              <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
                {liveMatchCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                    <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500 sm:h-2.5 sm:w-2.5" />
                    <span>
                      {liveMatchCount} 场进行中
                      {isNbaUpcomingMode && nbaUpcoming && nbaUpcoming.totalUpcoming > 0
                        ? ` · 接下来 ${nbaUpcoming.totalUpcoming} 场`
                        : ''}
                    </span>
                  </span>
                ) : totalMatchCount > 0 ? (
                  <span className="font-medium tabular-nums">
                    {isNbaUpcomingMode
                      ? `接下来共 ${totalMatchCount} 场待开赛`
                      : sport === 'nba' && selectedDate
                      ? `${formatBeijingDateMeta(selectedDate, todayBeijing).monthDay} · 共 ${totalMatchCount} 场比赛`
                      : `共 ${totalMatchCount} 场系列赛`}
                  </span>
                ) : (
                  <span />
                )}

                {sport === 'nba' && selectedDate !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="text-xs font-semibold whitespace-nowrap text-zinc-500 underline-offset-2 transition hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
                  >
                    ← 返回近期流
                  </button>
                )}

                {sport === 'lol' && (
                  <div className="inline-flex rounded-full bg-zinc-200/65 p-0.5 text-[11px] font-bold dark:bg-zinc-800/85">
                    {(
                      [
                        { id: 'all' as const, label: '全部' },
                        { id: 'upcoming' as const, label: '直播 / 待赛' },
                        { id: 'completed' as const, label: '完赛回看' },
                      ] as const
                    ).map((f) => {
                      const active = lolStatusFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setLolStatusFilter(f.id)}
                          className={`rounded-full px-2.5 py-0.5 transition ${
                            active
                              ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                {isNbaUpcomingMode &&
                  nbaHistoryBlocks.length === 0 &&
                  nbaUpcoming?.recentCompletedDate &&
                  nbaUpcoming.recentCompletedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void loadPreviousNbaMatchday();
                      }}
                      title="在上方展开最近完赛结果与实况回放"
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap text-zinc-400 transition hover:bg-zinc-200/60 hover:text-zinc-700 sm:px-2.5 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <History className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden">历史回放</span>
                      <span className="hidden sm:inline">
                        {
                          formatBeijingDateMeta(
                            nbaUpcoming.recentCompletedDate,
                            todayBeijing
                          ).relative
                        }
                        回放 ({nbaUpcoming.recentCompletedCount})
                      </span>
                    </button>
                  )}

                {activeFavCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyFavorites((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap transition sm:gap-1.5 sm:px-3 ${
                      onlyFavorites
                        ? 'border-amber-400/60 bg-amber-400/15 text-amber-700 dark:border-amber-400/40 dark:text-amber-300'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-amber-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 shrink-0 ${
                        onlyFavorites ? 'fill-amber-400 text-amber-500' : 'text-amber-400'
                      }`}
                    />
                    <span>{onlyFavorites ? `只看关注 (${activeFavCount})` : `只看关注`}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={sport === 'nba' ? refreshNba : refreshLol}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap text-zinc-500 transition hover:bg-zinc-200/60 hover:text-zinc-800 sm:gap-1.5 sm:px-2.5 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <RefreshCw key={lastPulseAt} className="h-3.5 w-3.5 shrink-0" />
                  <span>刷新</span>
                </button>
              </div>
            </div>

            {/* ==================== NBA SCORES VIEW ==================== */}
            {sport === 'nba' ? (
              selectedDate === null ? (
                nbaLoading && !nbaUpcoming ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-52 animate-pulse rounded-3xl border border-zinc-200/60 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    ))}
                  </div>
                ) : nbaError && !nbaUpcoming ? (
                  <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                    <p>{nbaError}</p>
                    <button
                      type="button"
                      onClick={refreshNba}
                      className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      重试
                    </button>
                  </div>
                ) : (
                  <NbaUpcomingTimeline
                    todayBeijing={todayBeijing}
                    liveList={nbaUpcomingGrouped.liveList}
                    upcomingDateGroups={nbaUpcomingGrouped.dateGroups}
                    historyBlocks={nbaHistoryBlocks}
                    loadingHistory={nbaHistoryLoading}
                    hasMoreHistory={nbaHasMoreHistory}
                    nextHintDate={nbaNextHistoryDate}
                    recentCompletedCount={nbaUpcoming?.recentCompletedCount ?? 0}
                    onlyFavorites={onlyFavorites}
                    noSpoiler={noSpoiler}
                    rawUpcomingTotal={nbaUpcomingGrouped.rawTotal}
                    scrollSnapRef={timelineScrollSnapRef}
                    onLoadPreviousMatchday={loadPreviousNbaMatchday}
                    onClearHistory={clearNbaHistory}
                    onDisableFavoritesFilter={() => setOnlyFavorites(false)}
                    onSelectGame={(chosen) => openNbaGameDetail(chosen)}
                    onOpenReplay={(chosen) =>
                      openNbaGameDetail(chosen, 'live', chosen.state === 'post')
                    }
                    isFavoriteTeam={isFavoriteNba}
                    onToggleFavorite={toggleFavorite}
                    onInspectPlayer={setInspectedNbaPlayer}
                    onInspectTeam={setInspectedNbaTeam}
                  />
                )
              ) : nbaLoading && !nbaBoard ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-52 animate-pulse rounded-3xl border border-zinc-200/60 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  ))}
                </div>
              ) : nbaError && !nbaBoard ? (
                <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                  <p>{nbaError}</p>
                  <button
                    type="button"
                    onClick={refreshNba}
                    className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    重试
                  </button>
                </div>
              ) : nbaGames.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-200 bg-white/50 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
                  <p className="text-base font-bold text-zinc-700 dark:text-zinc-300">
                    {onlyFavorites && rawNbaGames.length > 0
                      ? '该日暂无你关注的 NBA 主队比赛'
                      : '该日无 NBA 比赛安排'}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                    {onlyFavorites && rawNbaGames.length > 0
                      ? `当日共有 ${rawNbaGames.length} 场其它球队比赛`
                      : '（如遇感恩节或全明星休赛日，联盟不排比赛）'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {onlyFavorites && rawNbaGames.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setOnlyFavorites(false)}
                        className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        查看当日全部比赛
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedDate(null)}
                          className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                        >
                          查看即将进行赛程
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          ← 看前一天
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          看后一天 →
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <NbaDailyPerformers
                    games={nbaGames}
                    title="当日高光球星 Top 5"
                    noSpoiler={noSpoiler}
                    onInspectPlayer={setInspectedNbaPlayer}
                    onSelectGame={(chosen) => openNbaGameDetail(chosen)}
                  />

                  <motion.div
                    key={`nba-${selectedDate}-${onlyFavorites ? 'fav' : 'all'}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
                  >
                    {nbaGames.map((g) => (
                      <GameCard
                        key={g.id}
                        game={g}
                        noSpoiler={noSpoiler}
                        onSelect={(chosen) => openNbaGameDetail(chosen)}
                        onOpenReplay={(chosen) =>
                          openNbaGameDetail(chosen, 'live', chosen.state === 'post')
                        }
                        isFavoriteTeam={isFavoriteNba}
                        onToggleFavorite={toggleFavorite}
                        onInspectPlayer={setInspectedNbaPlayer}
                        onInspectTeam={setInspectedNbaTeam}
                      />
                    ))}
                  </motion.div>
                </div>
              )
            ) : /* ==================== LOL SCORES VIEW ==================== */ lolLoading &&
              !lolSched ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-52 animate-pulse rounded-3xl border border-zinc-200/60 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                  />
                ))}
              </div>
            ) : lolError && !lolSched ? (
              <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                <p>{lolError}</p>
                <button
                  type="button"
                  onClick={refreshLol}
                  className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  重试
                </button>
              </div>
            ) : lolGrouped.totalShown === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-200 bg-white/50 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
                <p className="text-base font-bold text-zinc-700 dark:text-zinc-300">
                  {onlyFavorites && rawLolMatches.length > 0
                    ? '当前赛区列表暂无你关注的战队对局'
                    : lolStatusFilter !== 'all'
                    ? '当前筛选状态下暂无对局'
                    : '暂无 LOL 赛程数据'}
                </p>
                {(onlyFavorites || lolStatusFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyFavorites(false);
                      setLolStatusFilter('all');
                    }}
                    className="mt-4 rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                  >
                    显示全部赛程
                  </button>
                )}
              </div>
            ) : (
              <motion.div
                key={`lol-${lolRegion}-${lolStatusFilter}-${onlyFavorites ? 'fav' : 'all'}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="space-y-7"
              >
                {lolGrouped.liveList.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 px-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                      <span>焦点对局实时进行中 · 峡谷经济与资源同步推送</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {lolGrouped.liveList.map((m) => (
                        <LolMatchCard
                          key={m.id}
                          match={m}
                          noSpoiler={noSpoiler}
                          onSelect={(chosen) => openLolMatchDetail(chosen)}
                          isFavoriteTeam={isFavoriteLol}
                          onToggleFavorite={toggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {lolGrouped.dateGroups.map((grp) => (
                  <section key={grp.date} className="space-y-3">
                    <div className="flex items-center gap-2.5 px-0.5">
                      <span className="text-sm font-extrabold text-zinc-800 tabular-nums dark:text-zinc-200">
                        {grp.label}
                      </span>
                      <span className="text-xs font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
                        {grp.items.length} 场对局
                      </span>
                      <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {grp.items.map((m) => (
                        <LolMatchCard
                          key={m.id}
                          match={m}
                          noSpoiler={noSpoiler}
                          onSelect={(chosen) => openLolMatchDetail(chosen)}
                          isFavoriteTeam={isFavoriteLol}
                          onToggleFavorite={toggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </motion.div>
            )}
          </div>
        ) : /* ==================== STANDINGS / LEADERS / BRACKETS VIEW ==================== */ sport ===
          'nba' ? (
          <StandingsView
            data={nbaStandings}
            loading={nbaStandingsLoading}
            error={nbaStandingsError}
            leadersData={nbaLeaders}
            leadersLoading={nbaLeadersLoading}
            isFavoriteTeam={isFavoriteNba}
            onToggleFavorite={toggleFavorite}
            onInspectTeam={setInspectedNbaTeam}
            onInspectPlayer={setInspectedNbaPlayer}
          />
        ) : (
          <LolStandingsView
            data={lolStandings}
            loading={lolStandingsLoading}
            error={lolStandingsError}
            noSpoiler={noSpoiler}
            isFavoriteTeam={isFavoriteLol}
            onToggleFavorite={toggleFavorite}
            onSelectMatch={(chosen) => openLolMatchDetail(chosen)}
          />
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
        <div className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
          <span className="font-semibold text-zinc-500 dark:text-zinc-400">
            SportsFlow
          </span>
          <span className="text-zinc-300 dark:text-zinc-700">/</span>
          <span>©️Galaxy_Ron</span>
          <span className="rounded-full border border-zinc-200/80 bg-zinc-100/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            v1.7.0
          </span>
        </div>
      </footer>

      {/* NBA Detail Sheet */}
      <GameDetailSheet
        seedGame={selectedNbaGame}
        detail={nbaDetail}
        loading={nbaDetailLoading}
        error={nbaDetailError}
        initialTab={detailInitialTab}
        autoStartReplay={detailAutoReplay}
        noSpoiler={noSpoiler}
        openNonce={detailOpenNonce}
        onClose={() => setSelectedNbaGame(null)}
        onInspectPlayer={setInspectedNbaPlayer}
        onInspectTeam={setInspectedNbaTeam}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
      />

      {/* NBA Team Hub Sheet (z-[55], stacks above GameDetailSheet & below PlayerTrendSheet) */}
      <NbaTeamSheet
        seed={inspectedNbaTeam}
        noSpoiler={noSpoiler}
        isFavoriteTeam={isFavoriteNba}
        onToggleFavorite={toggleFavorite}
        onSelectGameId={openNbaGameById}
        onInspectPlayer={setInspectedNbaPlayer}
        onSwitchTeam={setInspectedNbaTeam}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
        onClose={() => setInspectedNbaTeam(null)}
      />

      {/* NBA Player Recent 10-Game Trend Sheet (z-[60]) */}
      <PlayerTrendSheet
        seed={inspectedNbaPlayer}
        onClose={() => setInspectedNbaPlayer(null)}
      />

      {/* LOL 5v5 Lane & Gold Detail Sheet */}
      <LolDetailSheet
        seedMatch={selectedLolMatch}
        detail={lolDetail}
        loading={lolDetailLoading}
        error={lolDetailError}
        noSpoiler={noSpoiler}
        selectedGameNum={selectedLolGameNum}
        onSelectGameNum={(num) => setSelectedLolGameNum(num)}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
        onClose={() => {
          setSelectedLolMatch(null);
          setSelectedLolGameNum(undefined);
        }}
      />

      {/* Account Auth & Favorite Teams Modal */}
      <AuthModal
        open={authModalOpen}
        user={user}
        favorites={favorites}
        onClose={() => setAuthModalOpen(false)}
        onLogin={login}
        onRegister={register}
        onLogout={logout}
        onToggleFavorite={toggleFavorite}
      />
    </div>
  );
}
