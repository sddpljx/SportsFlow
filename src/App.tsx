import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarDays,
  Eye,
  EyeOff,
  History,
  Moon,
  RefreshCw,
  Search,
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
  LolPlayerSeed,
  LolRegionFilter,
  LolTeamHubSeed,
} from './types/lol';
import type {
  NormalizedSoccerMatch,
  SoccerGameState,
  SoccerLeagueFilter,
  SoccerLeagueKey,
  SoccerMatchDetailResponse,
  SoccerPlayerSeed,
  SoccerTeamHubSeed,
} from './types/soccer';
import type { SearchDirectoryItem } from './types/search';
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
import {
  useSoccerMatchDetail,
  useSoccerScoreboard,
  useSoccerStandings,
  useSoccerTimelineHistory,
} from './hooks/useSoccerData';
import { useUserFavorites } from './hooks/useUserFavorites';
import {
  type ClutchAlertItem,
  computeClutchAlerts,
  useCrossSportPulse,
} from './hooks/useGlobalPulseAndSearch';
import { AuthModal } from './components/AuthModal';
import { ClutchAlertBanner } from './components/ClutchAlertBanner';
import { CommandSearchModal } from './components/CommandSearchModal';
import { MyFavoritesFeedView } from './components/MyFavoritesFeedView';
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
import { LolTeamSheet } from './components/LolTeamSheet';
import { LolPlayerSheet } from './components/LolPlayerSheet';
import { SoccerLeagueStrip } from './components/SoccerLeagueStrip';
import { SoccerMatchCard } from './components/SoccerMatchCard';
import { SoccerDetailSheet } from './components/SoccerDetailSheet';
import { SoccerStandingsView } from './components/SoccerStandingsView';
import { SoccerTeamSheet } from './components/SoccerTeamSheet';
import { SoccerPlayerSheet } from './components/SoccerPlayerSheet';

type SportMode = 'feed' | 'nba' | 'soccer' | 'lol';
type LolStatusFilter = 'all' | 'upcoming' | 'completed';

const VALID_SOCCER_LEAGUES = new Set<SoccerLeagueKey>([
  'ucl',
  'epl',
  'laliga',
  'seriea',
  'bundesliga',
  'ligue1',
]);

interface InitialUrlState {
  sport: SportMode;
  view: 'scores' | 'standings';
  date: string | null;
  region: LolRegionFilter;
  soccerLeague: SoccerLeagueFilter;
  nbaGameId: string | null;
  soccerMatchId: string | null;
  soccerClubId: string | null;
  lolMatchId: string | null;
  lolGameNum: number | undefined;
  lolTeamCode: string | null;
  nbaTeamAbbr: string | null;
}

function parseInitialUrl(): InitialUrlState {
  if (typeof window === 'undefined') {
    return {
      sport: 'nba',
      view: 'scores',
      date: null,
      region: 'all',
      soccerLeague: 'all',
      nbaGameId: null,
      soccerMatchId: null,
      soccerClubId: null,
      lolMatchId: null,
      lolGameNum: undefined,
      lolTeamCode: null,
      nbaTeamAbbr: null,
    };
  }
  const sp = new URLSearchParams(window.location.search);
  const rawSport = sp.get('sport');
  const matchParam = sp.get('match');
  const clubParam = sp.get('club');
  const sport: SportMode =
    rawSport === 'feed'
      ? 'feed'
      : rawSport === 'soccer' || (!rawSport && clubParam)
      ? 'soccer'
      : rawSport === 'lol' || (!rawSport && matchParam)
      ? 'lol'
      : 'nba';

  const view = sp.get('view') === 'standings' ? 'standings' : 'scores';
  const rawDate = sp.get('date');
  const date = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;

  const rawRegion = sp.get('region');
  const region: LolRegionFilter =
    rawRegion === 'lpl' || rawRegion === 'lck' || rawRegion === 'intl'
      ? rawRegion
      : 'all';

  const rawLg = sp.get('league');
  const soccerLeague: SoccerLeagueFilter =
    rawLg && VALID_SOCCER_LEAGUES.has(rawLg as SoccerLeagueKey)
      ? (rawLg as SoccerLeagueKey)
      : 'all';

  const gameParam = sp.get('game') || null;
  const nbaGameId = sport === 'nba' ? gameParam : null;
  const soccerMatchId = sport === 'soccer' ? gameParam : null;
  const soccerClubId = clubParam && /^\d+$/.test(clubParam) ? clubParam : null;

  const lolMatchId = matchParam || null;
  const gNum = Number(sp.get('g'));
  const lolGameNum = Number.isFinite(gNum) && gNum >= 1 && gNum <= 5 ? gNum : undefined;
  const rawTeam = sp.get('team');
  const nbaTeamAbbr =
    sport === 'nba' && rawTeam ? rawTeam.trim().toUpperCase() : null;
  const lolTeamCode =
    sport === 'lol' && rawTeam ? rawTeam.trim().toUpperCase() : null;

  return {
    sport,
    view,
    date,
    region,
    soccerLeague,
    nbaGameId,
    soccerMatchId,
    soccerClubId,
    lolMatchId,
    lolGameNum,
    lolTeamCode,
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

function makePlaceholderSoccerMatch(id: string): NormalizedSoccerMatch {
  return {
    id,
    leagueKey: 'ucl',
    leagueSlug: 'uefa.champions',
    leagueNameCn: '欧洲足球赛事',
    leagueShortCn: '足球',
    startTimeIso: new Date().toISOString(),
    beijingDate: '',
    beijingTime: '',
    state: 'post',
    statusText: '加载中...',
    period: 2,
    displayClock: '',
    home: {
      id: '',
      abbr: 'HOM',
      nameCn: '主队',
      fullNameCn: '加载中',
      nameEn: 'Home',
      logo: '',
      color: '#3b82f6',
      record: '',
      score: null,
      winner: false,
      redCards: 0,
    },
    away: {
      id: '',
      abbr: 'AWY',
      nameCn: '客队',
      fullNameCn: '加载中',
      nameEn: 'Away',
      logo: '',
      color: '#ef4444',
      record: '',
      score: null,
      winner: false,
      redCards: 0,
    },
    goals: [],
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
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem('newsflow:no_spoiler', noSpoiler ? '1' : '0');
      window.localStorage.setItem('newsflow:nba:no_spoiler', noSpoiler ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [noSpoiler]);

  // ==========================================================
  // NBA State
  // ==========================================================
  const [selectedDate, setSelectedDate] = useState<string | null>(
    initUrl.sport === 'nba' ? initUrl.date : null
  );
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

  // ==========================================================
  // Football (UCL & Top 5 European Leagues) State
  // ==========================================================
  const [soccerLeague, setSoccerLeague] = useState<SoccerLeagueFilter>(
    initUrl.soccerLeague
  );
  const [soccerStandingsLeague, setSoccerStandingsLeague] =
    useState<SoccerLeagueKey>(
      initUrl.soccerLeague !== 'all' ? initUrl.soccerLeague : 'ucl'
    );
  const [soccerDate, setSoccerDate] = useState<string | null>(
    initUrl.sport === 'soccer' ? initUrl.date : null
  );
  const [selectedSoccerMatch, setSelectedSoccerMatch] =
    useState<NormalizedSoccerMatch | null>(() =>
      initUrl.soccerMatchId ? makePlaceholderSoccerMatch(initUrl.soccerMatchId) : null
    );
  const [inspectedSoccerClub, setInspectedSoccerClub] =
    useState<SoccerTeamHubSeed | null>(() =>
      initUrl.soccerClubId ? { id: initUrl.soccerClubId } : null
    );
  const [inspectedSoccerPlayer, setInspectedSoccerPlayer] =
    useState<SoccerPlayerSeed | null>(null);

  const handleSelectSoccerLeague = useCallback((lg: SoccerLeagueFilter) => {
    setSoccerLeague(lg);
    if (lg !== 'all') {
      setSoccerStandingsLeague(lg);
    }
  }, []);

  // ==========================================================
  // LOL State
  // ==========================================================
  const [lolRegion, setLolRegion] = useState<LolRegionFilter>(initUrl.region);
  const [lolStatusFilter, setLolStatusFilter] = useState<LolStatusFilter>('all');
  const [selectedLolMatch, setSelectedLolMatch] = useState<LolMatchCardData | null>(() =>
    initUrl.lolMatchId ? makePlaceholderLolMatch(initUrl.lolMatchId) : null
  );
  const [selectedLolGameNum, setSelectedLolGameNum] = useState<number | undefined>(
    initUrl.lolGameNum
  );
  const [inspectedLolTeam, setInspectedLolTeam] = useState<LolTeamHubSeed | null>(() =>
    initUrl.lolTeamCode ? { code: initUrl.lolTeamCode } : null
  );
  const [inspectedLolPlayer, setInspectedLolPlayer] = useState<LolPlayerSeed | null>(
    null
  );

  const openLolMatchDetail = useCallback(
    (chosen: LolMatchCardData, explicitGameNum?: number) => {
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
  // Auth & Tri-Sport Favorite Teams State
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
  const isFavoriteSoccer = useCallback(
    (clubId: string) => isFavorite('soccer', clubId),
    [isFavorite]
  );
  const isFavoriteLol = useCallback(
    (code: string) => isFavorite('lol', code),
    [isFavorite]
  );

  const activeFavCount = useMemo(
    () =>
      sport === 'feed'
        ? favorites.length
        : favorites.filter((f) => f.sport === sport).length,
    [favorites, sport]
  );

  // Global Cross-Sport Pulse (powers My Feed & Dynamic Clutch Alerts across all tabs!)
  const {
    data: globalPulse,
    loading: globalPulseLoading,
    lastPulseAt: globalPulseAt,
    manualRefresh: refreshGlobalPulse,
  } = useCrossSportPulse(true, simulate);

  const clutchAlerts = useMemo(
    () =>
      computeClutchAlerts({
        pulse: globalPulse,
        noSpoiler,
        isFavNba: isFavoriteNba,
        isFavSoccer: isFavoriteSoccer,
        isFavLol: isFavoriteLol,
      }),
    [globalPulse, noSpoiler, isFavoriteNba, isFavoriteSoccer, isFavoriteLol]
  );

  // Global ⌘K / Ctrl+K Shortcut for Instant Search
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (activeFavCount === 0 && onlyFavorites) {
      setOnlyFavorites(false);
    }
  }, [activeFavCount, onlyFavorites]);

  // ==========================================================
  // NBA Data Hooks
  // ==========================================================
  const {
    detail: nbaDetail,
    setDetail: setNbaDetail,
    loading: nbaDetailLoading,
    error: nbaDetailError,
  } = useGameDetail(selectedNbaGame?.id ?? null, simulate);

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
        ...(globalPulse?.nba.liveGames ?? []),
        ...(globalPulse?.nba.upcomingGames ?? []),
        ...(globalPulse?.nba.recentCompletedGames ?? []),
      ].find((g) => g.id === gameId);
      setInspectedNbaTeam(null);
      openNbaGameDetail(known ?? makePlaceholderNbaGame(gameId));
    },
    [nbaBoard, nbaUpcoming, globalPulse, openNbaGameDetail]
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
  // Football Data Hooks
  // ==========================================================
  const {
    detail: soccerDetail,
    setDetail: setSoccerDetail,
    loading: soccerDetailLoading,
    error: soccerDetailError,
  } = useSoccerMatchDetail(selectedSoccerMatch?.id ?? null, simulate);

  useEffect(() => {
    if (soccerDetail?.match && selectedSoccerMatch?.id === soccerDetail.match.id) {
      setSelectedSoccerMatch(soccerDetail.match);
    }
  }, [soccerDetail, selectedSoccerMatch?.id]);

  const handleLiveSoccerDetail = useCallback(
    (incoming: SoccerMatchDetailResponse) => {
      setSoccerDetail(incoming);
      setSelectedSoccerMatch(incoming.match);
    },
    [setSoccerDetail]
  );

  const {
    data: soccerBoard,
    upcomingData: soccerUpcoming,
    loading: soccerLoading,
    error: soccerError,
    lastPulseAt: soccerPulse,
    manualRefresh: refreshSoccer,
  } = useSoccerScoreboard(
    sport === 'soccer',
    soccerLeague,
    soccerDate,
    simulate,
    selectedSoccerMatch?.id ?? null,
    handleLiveSoccerDetail
  );

  useEffect(() => {
    if (!selectedSoccerMatch) return;
    if (soccerDate !== null && soccerBoard) {
      const updated = soccerBoard.matches.find((m) => m.id === selectedSoccerMatch.id);
      if (updated) setSelectedSoccerMatch(updated);
    } else if (soccerDate === null && soccerUpcoming) {
      const all = [
        ...soccerUpcoming.liveMatches,
        ...soccerUpcoming.upcomingGroups.flatMap((g) => g.matches),
        ...soccerUpcoming.recentCompletedMatches,
      ];
      const updated = all.find((m) => m.id === selectedSoccerMatch.id);
      if (updated) setSelectedSoccerMatch(updated);
    }
  }, [soccerDate, soccerBoard, soccerUpcoming, selectedSoccerMatch?.id]);

  const {
    historyBlocks: soccerHistoryBlocks,
    loadingHistory: soccerHistoryLoading,
    hasMoreHistory: soccerHasMoreHistory,
    loadPreviousMatchday: loadPreviousSoccerMatchday,
    clearHistory: clearSoccerHistory,
  } = useSoccerTimelineHistory(
    sport === 'soccer' && view === 'scores' && soccerDate === null,
    soccerLeague,
    soccerUpcoming?.recentCompletedDate ?? null,
    todayBeijing
  );

  const openSoccerMatchById = useCallback(
    (matchId: string) => {
      const known = [
        ...(soccerBoard?.matches ?? []),
        ...(soccerUpcoming?.liveMatches ?? []),
        ...(soccerUpcoming?.upcomingGroups.flatMap((g) => g.matches) ?? []),
        ...(soccerUpcoming?.recentCompletedMatches ?? []),
        ...(globalPulse?.soccer.liveMatches ?? []),
        ...(globalPulse?.soccer.upcomingMatches ?? []),
        ...(globalPulse?.soccer.recentCompletedMatches ?? []),
      ].find((m) => m.id === matchId);
      setInspectedSoccerClub(null);
      setInspectedSoccerPlayer(null);
      setSelectedSoccerMatch(known ?? makePlaceholderSoccerMatch(matchId));
    },
    [soccerBoard, soccerUpcoming, globalPulse]
  );

  const {
    data: soccerStandings,
    loading: soccerStandingsLoading,
    error: soccerStandingsError,
  } = useSoccerStandings(
    sport === 'soccer' && view === 'standings',
    soccerStandingsLeague
  );

  // ==========================================================
  // LOL Data Hooks
  // ==========================================================
  const {
    detail: lolDetail,
    setDetail: setLolDetail,
    loading: lolDetailLoading,
    error: lolDetailError,
  } = useLolMatchDetail(
    selectedLolMatch?.id ?? null,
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

  const openLolMatchById = useCallback(
    (matchId: string, explicitGameNum?: number) => {
      const known = [
        ...(lolSched?.matches ?? []),
        ...(globalPulse?.lol.liveMatches ?? []),
        ...(globalPulse?.lol.upcomingMatches ?? []),
        ...(globalPulse?.lol.recentCompletedMatches ?? []),
      ].find((m) => m.id === matchId);
      setInspectedLolPlayer(null);
      setInspectedLolTeam(null);
      openLolMatchDetail(known ?? makePlaceholderLolMatch(matchId), explicitGameNum);
    },
    [lolSched, globalPulse, openLolMatchDetail]
  );

  const handleTriggerClutchAlert = useCallback(
    (alert: ClutchAlertItem) => {
      if (alert.nbaGame) {
        openNbaGameDetail(alert.nbaGame, 'live');
      } else if (alert.soccerMatch) {
        setSelectedSoccerMatch(alert.soccerMatch);
      } else if (alert.lolMatch) {
        openLolMatchDetail(alert.lolMatch);
      }
    },
    [openNbaGameDetail, openLolMatchDetail]
  );

  const handleSelectSearchEntity = useCallback((item: SearchDirectoryItem) => {
    if (item.kind === 'nba_team') {
      setInspectedNbaTeam({
        abbr: item.id,
        nameCn: item.titleCn,
        logo: item.logo,
        color: item.color,
      });
    } else if (item.kind === 'nba_player') {
      setInspectedNbaPlayer({
        id: item.id,
        nameCn: item.titleCn,
        headshot: item.logo,
        jersey: item.jersey,
        position: item.positionCn,
        teamAbbr: item.teamKey,
        teamNameCn: item.teamNameCn,
        teamColor: item.color,
      });
    } else if (item.kind === 'soccer_club') {
      setInspectedSoccerClub({
        id: item.id,
        nameCn: item.titleCn,
        logo: item.logo,
        color: item.color,
      });
    } else if (item.kind === 'soccer_player') {
      setInspectedSoccerPlayer({
        id: item.id,
        nameCn: item.titleCn,
        headshot: item.logo,
        jersey: item.jersey,
        teamId: item.teamKey,
        teamNameCn: item.teamNameCn,
        teamColor: item.color,
      });
    } else if (item.kind === 'lol_team') {
      setInspectedLolTeam({
        code: item.id,
        name: item.teamNameCn || item.id,
        logo: item.logo,
      });
    } else if (item.kind === 'lol_player') {
      setInspectedLolPlayer({
        displayName: item.id,
        teamCode: item.teamKey || '',
        teamName: item.teamNameCn,
        role: item.role as any,
        roleCn: item.positionCn,
        headshot: item.logo,
      });
    }
  }, []);

  const handleSelectSearchMatch = useCallback(
    (targetSport: 'nba' | 'soccer' | 'lol', matchId: string) => {
      if (targetSport === 'nba') openNbaGameById(matchId);
      else if (targetSport === 'soccer') openSoccerMatchById(matchId);
      else openLolMatchById(matchId);
    },
    [openNbaGameById, openSoccerMatchById, openLolMatchById]
  );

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
    if (sport !== 'feed' && view !== 'scores') nextSp.set('view', view);

    if (sport === 'feed') {
      if (selectedNbaGame?.id) nextSp.set('game', selectedNbaGame.id);
      else if (selectedSoccerMatch?.id) nextSp.set('game', selectedSoccerMatch.id);
      else if (selectedLolMatch?.id) nextSp.set('match', selectedLolMatch.id);
    } else if (sport === 'nba') {
      if (selectedDate) nextSp.set('date', selectedDate);
      if (selectedNbaGame?.id) nextSp.set('game', selectedNbaGame.id);
      else if (inspectedNbaTeam?.abbr) nextSp.set('team', inspectedNbaTeam.abbr);
    } else if (sport === 'soccer') {
      const activeLg = view === 'standings' ? soccerStandingsLeague : soccerLeague;
      if (activeLg !== 'all') nextSp.set('league', activeLg);
      if (view === 'scores' && soccerDate) nextSp.set('date', soccerDate);
      if (selectedSoccerMatch?.id) nextSp.set('game', selectedSoccerMatch.id);
      else if (inspectedSoccerClub?.id) nextSp.set('club', inspectedSoccerClub.id);
    } else {
      if (lolRegion !== 'all') nextSp.set('region', lolRegion);
      if (selectedLolMatch?.id) {
        nextSp.set('match', selectedLolMatch.id);
        if (selectedLolGameNum) nextSp.set('g', String(selectedLolGameNum));
      } else if (inspectedLolTeam?.code) {
        nextSp.set('team', inspectedLolTeam.code);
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
    soccerLeague,
    soccerStandingsLeague,
    soccerDate,
    selectedSoccerMatch?.id,
    inspectedSoccerClub?.id,
    lolRegion,
    selectedLolMatch?.id,
    selectedLolGameNum,
    inspectedLolTeam?.code,
  ]);

  const copyShareLink = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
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

  const isSoccerMatchFav = useCallback(
    (m: NormalizedSoccerMatch) =>
      isFavoriteSoccer(m.home.id) || isFavoriteSoccer(m.away.id),
    [isFavoriteSoccer]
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

  const rawSoccerMatches = soccerBoard?.matches ?? [];
  const soccerDateMatches = useMemo(() => {
    const source = onlyFavorites
      ? rawSoccerMatches.filter(isSoccerMatchFav)
      : rawSoccerMatches;
    const stateOrder: Record<SoccerGameState, number> = { in: 0, pre: 1, post: 2 };

    return [...source].sort((a, b) => {
      if (stateOrder[a.state] !== stateOrder[b.state]) {
        return stateOrder[a.state] - stateOrder[b.state];
      }
      const aFav = isSoccerMatchFav(a) ? 0 : 1;
      const bFav = isSoccerMatchFav(b) ? 0 : 1;
      if (aFav !== bFav) return aFav - bFav;
      if (noSpoiler && a.state === 'post') {
        const exDiff = (b.excitement?.score ?? 0) - (a.excitement?.score ?? 0);
        if (exDiff !== 0) return exDiff;
      }
      return a.startTimeIso.localeCompare(b.startTimeIso);
    });
  }, [rawSoccerMatches, onlyFavorites, noSpoiler, isSoccerMatchFav]);

  const soccerUpcomingGrouped = useMemo(() => {
    if (!soccerUpcoming) {
      return {
        liveList: [],
        dateGroups: [],
        recentFallbackList: [],
        recentFallbackDate: null as string | null,
        totalShown: 0,
        rawTotal: 0,
      };
    }

    const sortFavThenTime = (arr: NormalizedSoccerMatch[]) =>
      [...arr].sort((a, b) => {
        const aFav = isSoccerMatchFav(a) ? 0 : 1;
        const bFav = isSoccerMatchFav(b) ? 0 : 1;
        if (aFav !== bFav) return aFav - bFav;
        return a.startTimeIso.localeCompare(b.startTimeIso);
      });

    const rawLive = soccerUpcoming.liveMatches;
    const liveList = sortFavThenTime(
      onlyFavorites ? rawLive.filter(isSoccerMatchFav) : rawLive
    );

    let shownUpcoming = 0;
    const dateGroups = soccerUpcoming.upcomingGroups
      .map((grp) => {
        const filtered = onlyFavorites
          ? grp.matches.filter(isSoccerMatchFav)
          : grp.matches;
        shownUpcoming += filtered.length;
        const meta = formatBeijingDateMeta(grp.date, todayBeijing);
        return {
          date: grp.date,
          meta,
          items: sortFavThenTime(filtered),
        };
      })
      .filter((grp) => grp.items.length > 0);

    const rawRecent = soccerUpcoming.recentCompletedMatches;
    const recentFallbackList = sortFavThenTime(
      onlyFavorites ? rawRecent.filter(isSoccerMatchFav) : rawRecent
    );

    return {
      liveList,
      dateGroups,
      recentFallbackList,
      recentFallbackDate: soccerUpcoming.recentCompletedDate,
      totalShown: liveList.length + shownUpcoming,
      rawTotal: rawLive.length + soccerUpcoming.totalUpcoming,
    };
  }, [soccerUpcoming, onlyFavorites, isSoccerMatchFav, todayBeijing]);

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
      [...arr].sort((a, b) => {
        const aFav = isMatchFav(a) ? 0 : 1;
        const bFav = isMatchFav(b) ? 0 : 1;
        if (aFav !== bFav) return aFav - bFav;
        if (noSpoiler && a.state === 'completed' && b.state === 'completed') {
          const exDiff = (b.excitement?.score ?? 0) - (a.excitement?.score ?? 0);
          if (exDiff !== 0) return exDiff;
        }
        return 0;
      });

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
  }, [rawLolMatches, onlyFavorites, lolStatusFilter, noSpoiler, isFavoriteLol, todayBeijing]);

  // Desktop Left/Right arrow shortcut for NBA & Soccer dates
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (sport !== 'nba' && sport !== 'soccer') ||
        selectedNbaGame ||
        inspectedNbaTeam ||
        inspectedNbaPlayer ||
        selectedSoccerMatch ||
        inspectedSoccerClub ||
        inspectedSoccerPlayer ||
        authModalOpen ||
        searchOpen ||
        view !== 'scores'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        if (sport === 'nba') {
          setSelectedDate((d) => addDays(d ?? todayBeijing, -1));
        } else {
          setSoccerDate((d) => addDays(d ?? todayBeijing, -1));
        }
      } else if (e.key === 'ArrowRight') {
        if (sport === 'nba') {
          setSelectedDate((d) => addDays(d ?? todayBeijing, 1));
        } else {
          setSoccerDate((d) => addDays(d ?? todayBeijing, 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    sport,
    selectedNbaGame,
    inspectedNbaTeam,
    inspectedNbaPlayer,
    selectedSoccerMatch,
    inspectedSoccerClub,
    inspectedSoccerPlayer,
    authModalOpen,
    searchOpen,
    view,
    todayBeijing,
  ]);

  const lastPulseAt =
    sport === 'feed'
      ? globalPulseAt
      : sport === 'nba'
      ? nbaPulse
      : sport === 'soccer'
      ? soccerPulse
      : lolPulse;
  const isNbaUpcomingMode = sport === 'nba' && selectedDate === null;
  const isSoccerUpcomingMode = sport === 'soccer' && soccerDate === null;

  const liveMatchCount =
    sport === 'feed'
      ? (globalPulse?.nba.liveGames.length ?? 0) +
        (globalPulse?.soccer.liveMatches.length ?? 0) +
        (globalPulse?.lol.liveMatches.length ?? 0)
      : sport === 'nba'
      ? selectedDate === null
        ? nbaUpcoming?.liveCount ?? 0
        : nbaBoard?.liveCount ?? 0
      : sport === 'soccer'
      ? soccerDate === null
        ? soccerUpcoming?.liveCount ?? 0
        : soccerBoard?.liveCount ?? 0
      : lolSched?.liveCount ?? 0;

  const totalMatchCount =
    sport === 'feed'
      ? favorites.length
      : sport === 'nba'
      ? selectedDate === null
        ? nbaUpcomingGrouped.totalShown
        : rawNbaGames.length
      : sport === 'soccer'
      ? soccerDate === null
        ? soccerUpcomingGrouped.totalShown || soccerUpcomingGrouped.recentFallbackList.length
        : rawSoccerMatches.length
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

    if (selectedSoccerMatch && selectedSoccerMatch.state === 'in') {
      document.title = `🔴 ${selectedSoccerMatch.statusText} ${selectedSoccerMatch.home.nameCn} ${
        selectedSoccerMatch.home.score ?? 0
      }-${selectedSoccerMatch.away.score ?? 0} ${selectedSoccerMatch.away.nameCn} · SportsFlow`;
      return;
    }

    if (selectedLolMatch && selectedLolMatch.state === 'inProgress') {
      const r = selectedLolMatch.liveRift;
      const riftNote = r ? ` (${r.blueKills}:${r.redKills})` : '';
      document.title = `🔴 ${selectedLolMatch.statusText} ${selectedLolMatch.teamA.code} ${selectedLolMatch.teamA.gameWins}-${selectedLolMatch.teamB.gameWins} ${selectedLolMatch.teamB.code}${riftNote} · SportsFlow`;
      return;
    }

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
    } else if (sport === 'soccer') {
      const allLiveSoccer =
        soccerDate === null
          ? soccerUpcoming?.liveMatches ?? []
          : rawSoccerMatches.filter((m) => m.state === 'in');
      const favLiveSoccer =
        allLiveSoccer.find(isSoccerMatchFav) || allLiveSoccer[0];
      if (favLiveSoccer) {
        document.title = `🔴 ${favLiveSoccer.statusText} ${favLiveSoccer.home.nameCn} ${
          favLiveSoccer.home.score ?? 0
        }-${favLiveSoccer.away.score ?? 0} ${favLiveSoccer.away.nameCn} · SportsFlow`;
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

    document.title = 'SportsFlow · NBA · 足球 · LOL 极速实时赛事流';
  }, [
    noSpoiler,
    sport,
    selectedDate,
    soccerDate,
    selectedNbaGame,
    selectedSoccerMatch,
    selectedLolMatch,
    nbaUpcoming?.liveGames,
    soccerUpcoming?.liveMatches,
    rawNbaGames,
    rawSoccerMatches,
    rawLolMatches,
    isNbaGameFav,
    isSoccerMatchFav,
    isFavoriteLol,
  ]);

  return (
    <div className="min-h-screen overflow-x-clip bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Sticky Minimalist Glass Header */}
      <header className="sticky top-0 z-30 w-full overflow-x-clip border-b border-zinc-200/75 bg-zinc-50/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2 sm:gap-2 sm:px-6 sm:py-3">
          {/* Brand + NBA / 足球 / LOL Sport Switcher */}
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
                  {
                    id: 'feed' as const,
                    label: favorites.length > 0 ? `★ 关注` : '关注',
                  },
                  { id: 'nba' as const, label: 'NBA' },
                  { id: 'soccer' as const, label: '足球' },
                  { id: 'lol' as const, label: 'LOL' },
                ] as const
              ).map((item) => {
                const active = sport === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSport(item.id);
                      if (item.id === 'feed') setView('scores');
                    }}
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

          {/* Right Controls: Search + View Tabs + Global No-Spoiler + Account + Theme */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Global ⌘K Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="全局搜索球队与球员 (⌘K)"
              title="全局搜索三栖球队、俱乐部与球星选手 (⌘K)"
              className="flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-white text-xs font-bold text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:h-auto sm:w-auto sm:px-3 sm:py-1.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span className="hidden lg:inline">搜索</span>
              <kbd className="hidden rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-400 xl:inline dark:bg-zinc-800">
                ⌘K
              </kbd>
            </button>

            {sport !== 'feed' && (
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
            )}

            {/* Global Anti-Spoiler Toggle (covers NBA, Football & LOL!) */}
            <button
              type="button"
              onClick={() => setNoSpoiler((v) => !v)}
              aria-label={noSpoiler ? '关闭防剧透模式' : '开启防剧透模式'}
              title={
                noSpoiler
                  ? '防剧透已开启：隐藏 NBA / 足球 / LOL 比分与关键赛果'
                  : '开启防剧透模式：隐藏完赛/直播比分与进球详情，安心补看'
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

        {/* Sub-Strip: DateStrip for NBA, LeagueStrip+DateStrip for Football, RegionStrip for LOL */}
        {view === 'scores' && sport !== 'feed' && (
          <div className="mx-auto max-w-6xl border-t border-zinc-200/50 px-2.5 sm:px-6 dark:border-zinc-800/60">
            {sport === 'nba' ? (
              <DateStrip
                key="nba-dates"
                selectedDate={selectedDate}
                todayDate={todayBeijing}
                onSelectDate={handleSelectNbaDate}
              />
            ) : sport === 'soccer' ? (
              <div className="divide-y divide-zinc-200/45 dark:divide-zinc-800/55">
                <SoccerLeagueStrip
                  league={soccerLeague}
                  onSelectLeague={handleSelectSoccerLeague}
                />
                <DateStrip
                  key="soccer-dates"
                  selectedDate={soccerDate}
                  todayDate={todayBeijing}
                  onSelectDate={setSoccerDate}
                />
              </div>
            ) : (
              <LolRegionStrip
                region={lolRegion}
                onSelectRegion={setLolRegion}
              />
            )}
          </div>
        )}
      </header>

      {/* Dynamic Cross-Sport Clutch / Late-Drama / Decider Alert Capsule (#1) */}
      <ClutchAlertBanner
        alerts={clutchAlerts}
        onTriggerAlert={handleTriggerClutchAlert}
      />

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-3.5 py-4 sm:px-6 sm:py-7">
        {sport === 'feed' ? (
          <MyFavoritesFeedView
            todayBeijing={todayBeijing}
            pulse={globalPulse}
            loading={globalPulseLoading}
            favorites={favorites}
            noSpoiler={noSpoiler}
            isFavoriteNba={isFavoriteNba}
            isFavoriteSoccer={isFavoriteSoccer}
            isFavoriteLol={isFavoriteLol}
            onToggleFavorite={toggleFavorite}
            onOpenSearch={() => setSearchOpen(true)}
            onSelectNbaGame={(chosen) => openNbaGameDetail(chosen)}
            onOpenNbaReplay={(chosen) =>
              openNbaGameDetail(chosen, 'live', chosen.state === 'post')
            }
            onInspectNbaPlayer={setInspectedNbaPlayer}
            onInspectNbaTeam={setInspectedNbaTeam}
            onSelectSoccerMatch={setSelectedSoccerMatch}
            onInspectSoccerClub={setInspectedSoccerClub}
            onSelectLolMatch={(chosen) => openLolMatchDetail(chosen)}
            onInspectLolTeam={setInspectedLolTeam}
          />
        ) : view === 'scores' ? (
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
                        : isSoccerUpcomingMode &&
                          soccerUpcoming &&
                          soccerUpcoming.totalUpcoming > 0
                        ? ` · 接下来 ${soccerUpcoming.totalUpcoming} 场`
                        : ''}
                    </span>
                  </span>
                ) : totalMatchCount > 0 ? (
                  <span className="font-medium tabular-nums">
                    {isNbaUpcomingMode
                      ? `接下来共 ${totalMatchCount} 场待开赛`
                      : isSoccerUpcomingMode
                      ? soccerUpcomingGrouped.totalShown > 0
                        ? `接下来共 ${soccerUpcomingGrouped.totalShown} 场绿茵焦点战`
                        : `最近一轮共 ${soccerUpcomingGrouped.recentFallbackList.length} 场完赛战报`
                      : sport === 'nba' && selectedDate
                      ? `${formatBeijingDateMeta(selectedDate, todayBeijing).monthDay} · 共 ${totalMatchCount} 场比赛`
                      : sport === 'soccer' && soccerDate
                      ? `${formatBeijingDateMeta(soccerDate, todayBeijing).monthDay} · 共 ${totalMatchCount} 场足球赛`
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

                {sport === 'soccer' && soccerDate !== null && (
                  <button
                    type="button"
                    onClick={() => setSoccerDate(null)}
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

                {isSoccerUpcomingMode &&
                  soccerHistoryBlocks.length === 0 &&
                  soccerUpcomingGrouped.totalShown > 0 &&
                  soccerUpcoming?.recentCompletedDate &&
                  soccerUpcoming.recentCompletedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void loadPreviousSoccerMatchday();
                      }}
                      title="展开最近完赛足球比赛日"
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap text-zinc-400 transition hover:bg-zinc-200/60 hover:text-zinc-700 sm:px-2.5 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                      <History className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden">近期赛果</span>
                      <span className="hidden sm:inline">
                        {
                          formatBeijingDateMeta(
                            soccerUpcoming.recentCompletedDate,
                            todayBeijing
                          ).monthDay
                        }
                        赛果 ({soccerUpcoming.recentCompletedCount})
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
                  onClick={
                    sport === 'nba'
                      ? refreshNba
                      : sport === 'soccer'
                      ? refreshSoccer
                      : refreshLol
                  }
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
            ) : sport === 'soccer' ? (
              /* ==================== FOOTBALL (UCL & TOP 5 LEAGUES) SCORES VIEW ==================== */
              soccerDate === null ? (
                soccerLoading && !soccerUpcoming ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-52 animate-pulse rounded-3xl border border-zinc-200/60 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    ))}
                  </div>
                ) : soccerError && !soccerUpcoming ? (
                  <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                    <p>{soccerError}</p>
                    <button
                      type="button"
                      onClick={refreshSoccer}
                      className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      重试
                    </button>
                  </div>
                ) : soccerUpcomingGrouped.totalShown === 0 &&
                  soccerUpcomingGrouped.recentFallbackList.length === 0 &&
                  soccerHistoryBlocks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-200 bg-white/50 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
                    <p className="text-base font-bold text-zinc-700 dark:text-zinc-300">
                      {onlyFavorites
                        ? '近期暂无你关注的足球俱乐部赛事'
                        : '近期暂无排定的该项足球赛事'}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      {onlyFavorites && (
                        <button
                          type="button"
                          onClick={() => setOnlyFavorites(false)}
                          className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-zinc-950"
                        >
                          查看全部赛事
                        </button>
                      )}
                      {soccerLeague !== 'all' && (
                        <button
                          type="button"
                          onClick={() => handleSelectSoccerLeague('all')}
                          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          切换到精选全局
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <motion.div
                    key={`soccer-upcoming-${soccerLeague}-${onlyFavorites ? 'fav' : 'all'}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    {/* Expanded History Matchdays */}
                    {soccerHistoryBlocks.length > 0 && (
                      <div className="space-y-5">
                        <div className="flex items-center justify-between rounded-2xl border border-zinc-200/75 bg-white/80 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/75">
                          <div className="flex items-center gap-2 font-bold text-zinc-700 dark:text-zinc-200">
                            <History className="h-3.5 w-3.5 text-zinc-400" />
                            <span>已展开近期完赛比赛日</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {soccerHasMoreHistory && (
                              <button
                                type="button"
                                disabled={soccerHistoryLoading}
                                onClick={() => void loadPreviousSoccerMatchday()}
                                className="rounded-full bg-zinc-100 px-3 py-1 font-semibold text-zinc-700 hover:bg-zinc-200 disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-200"
                              >
                                {soccerHistoryLoading ? '加载中…' : '↑ 再往前一轮'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={clearSoccerHistory}
                              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            >
                              收起
                            </button>
                          </div>
                        </div>

                        {soccerHistoryBlocks.map((blk) => {
                          const meta = formatBeijingDateMeta(blk.date, todayBeijing);
                          return (
                            <section key={`hist-${blk.date}`} className="space-y-3">
                              <div className="flex items-center gap-2.5 px-0.5">
                                <span className="text-sm font-extrabold text-zinc-700 tabular-nums dark:text-zinc-300">
                                  {meta.monthDay} · {meta.relative}完赛
                                </span>
                                <span className="text-xs font-medium text-zinc-400 tabular-nums">
                                  {blk.matches.length} 场
                                </span>
                                <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
                              </div>
                              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {blk.matches.map((m) => (
                                  <SoccerMatchCard
                                    key={m.id}
                                    match={m}
                                    noSpoiler={noSpoiler}
                                    onSelect={setSelectedSoccerMatch}
                                    isFavoriteTeam={isFavoriteSoccer}
                                    onToggleFavorite={toggleFavorite}
                                    onInspectTeam={setInspectedSoccerClub}
                                  />
                                ))}
                              </div>
                            </section>
                          );
                        })}
                      </div>
                    )}

                    {/* Live Matches */}
                    {soccerUpcomingGrouped.liveList.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-center gap-2 px-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                          <span>正在直播 · 绿茵实时比分与控球态势同步推送</span>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                          {soccerUpcomingGrouped.liveList.map((m) => (
                            <SoccerMatchCard
                              key={m.id}
                              match={m}
                              noSpoiler={noSpoiler}
                              onSelect={setSelectedSoccerMatch}
                              isFavoriteTeam={isFavoriteSoccer}
                              onToggleFavorite={toggleFavorite}
                              onInspectTeam={setInspectedSoccerClub}
                            />
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Upcoming Date Groups */}
                    {soccerUpcomingGrouped.dateGroups.map((grp) => (
                      <section key={grp.date} className="space-y-3">
                        <div className="flex items-center gap-2.5 px-0.5">
                          <span className="text-sm font-extrabold text-zinc-800 tabular-nums dark:text-zinc-200">
                            {grp.meta.monthDay} · {grp.meta.relative}
                          </span>
                          <span className="text-xs font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
                            {grp.items.length} 场对决
                          </span>
                          <div className="h-px flex-1 bg-zinc-200/75 dark:bg-zinc-800" />
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                          {grp.items.map((m) => (
                            <SoccerMatchCard
                              key={m.id}
                              match={m}
                              noSpoiler={noSpoiler}
                              onSelect={setSelectedSoccerMatch}
                              isFavoriteTeam={isFavoriteSoccer}
                              onToggleFavorite={toggleFavorite}
                              onInspectTeam={setInspectedSoccerClub}
                            />
                          ))}
                        </div>
                      </section>
                    ))}

                    {/* Tournament Off-Week Fallback (e.g. UCL between bi-weekly matchdays) */}
                    {soccerUpcomingGrouped.totalShown === 0 &&
                      soccerUpcomingGrouped.recentFallbackList.length > 0 && (
                        <section className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-500/20 bg-blue-500/[0.04] px-4 py-2.5 text-xs text-zinc-600 dark:border-blue-400/20 dark:bg-blue-400/[0.06] dark:text-zinc-300">
                            <span>
                              本周处于赛程间歇期，已为你自动呈现最近一轮（
                              {soccerUpcomingGrouped.recentFallbackDate
                                ? formatBeijingDateMeta(
                                    soccerUpcomingGrouped.recentFallbackDate,
                                    todayBeijing
                                  ).monthDay
                                : '上轮'}
                              ）完整战报
                            </span>
                            <button
                              type="button"
                              onClick={() => setView('standings')}
                              className="font-extrabold text-blue-600 hover:underline dark:text-blue-400"
                            >
                              查看积分与射手榜 →
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {soccerUpcomingGrouped.recentFallbackList.map((m) => (
                              <SoccerMatchCard
                                key={m.id}
                                match={m}
                                noSpoiler={noSpoiler}
                                onSelect={setSelectedSoccerMatch}
                                isFavoriteTeam={isFavoriteSoccer}
                                onToggleFavorite={toggleFavorite}
                                onInspectTeam={setInspectedSoccerClub}
                              />
                            ))}
                          </div>
                        </section>
                      )}
                  </motion.div>
                )
              ) : soccerLoading && !soccerBoard ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-52 animate-pulse rounded-3xl border border-zinc-200/60 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  ))}
                </div>
              ) : soccerError && !soccerBoard ? (
                <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                  <p>{soccerError}</p>
                  <button
                    type="button"
                    onClick={refreshSoccer}
                    className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    重试
                  </button>
                </div>
              ) : soccerDateMatches.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-200 bg-white/50 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
                  <p className="text-base font-bold text-zinc-700 dark:text-zinc-300">
                    {onlyFavorites && rawSoccerMatches.length > 0
                      ? '该日暂无你关注的足球俱乐部比赛'
                      : '该日暂无所选足球联赛安排'}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                    （欧冠通常于周三/周四凌晨进行，五大联赛集中于周六至周一）
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {onlyFavorites && rawSoccerMatches.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setOnlyFavorites(false)}
                        className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-zinc-950"
                      >
                        查看当日全部比赛 ({rawSoccerMatches.length})
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSoccerDate(null)}
                          className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-zinc-950"
                        >
                          查看近期焦点赛程
                        </button>
                        {soccerLeague !== 'all' && (
                          <button
                            type="button"
                            onClick={() => handleSelectSoccerLeague('all')}
                            className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                          >
                            看当日全部六大赛事
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSoccerDate(addDays(soccerDate, -1))}
                          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          ← 看前一天
                        </button>
                        <button
                          type="button"
                          onClick={() => setSoccerDate(addDays(soccerDate, 1))}
                          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          看后一天 →
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <motion.div
                  key={`soccer-${soccerDate}-${soccerLeague}-${onlyFavorites ? 'fav' : 'all'}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
                >
                  {soccerDateMatches.map((m) => (
                    <SoccerMatchCard
                      key={m.id}
                      match={m}
                      noSpoiler={noSpoiler}
                      onSelect={setSelectedSoccerMatch}
                      isFavoriteTeam={isFavoriteSoccer}
                      onToggleFavorite={toggleFavorite}
                      onInspectTeam={setInspectedSoccerClub}
                    />
                  ))}
                </motion.div>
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
                          onInspectTeam={setInspectedLolTeam}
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
                          onInspectTeam={setInspectedLolTeam}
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
        ) : sport === 'soccer' ? (
          <SoccerStandingsView
            league={soccerStandingsLeague}
            onSelectLeague={setSoccerStandingsLeague}
            data={soccerStandings}
            loading={soccerStandingsLoading}
            error={soccerStandingsError}
            isFavoriteTeam={isFavoriteSoccer}
            onToggleFavorite={toggleFavorite}
            onInspectTeam={setInspectedSoccerClub}
            onInspectPlayer={setInspectedSoccerPlayer}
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
            onInspectTeam={setInspectedLolTeam}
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
            v2.0.0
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

      {/* NBA Team Hub Sheet */}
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

      {/* NBA Player Recent 10-Game Trend Sheet */}
      <PlayerTrendSheet
        seed={inspectedNbaPlayer}
        onClose={() => setInspectedNbaPlayer(null)}
      />

      {/* Football Match Center Sheet (Timeline / Tactical Pitch / Stats / Form) */}
      <SoccerDetailSheet
        seedMatch={selectedSoccerMatch}
        detail={soccerDetail}
        loading={soccerDetailLoading}
        error={soccerDetailError}
        noSpoiler={noSpoiler}
        onClose={() => setSelectedSoccerMatch(null)}
        onInspectTeam={setInspectedSoccerClub}
        onInspectPlayer={setInspectedSoccerPlayer}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
      />

      {/* Football Club Hub Sheet (z-[55], stacks above SoccerDetailSheet) */}
      <SoccerTeamSheet
        seed={inspectedSoccerClub}
        noSpoiler={noSpoiler}
        isFavoriteTeam={isFavoriteSoccer}
        onToggleFavorite={toggleFavorite}
        onSelectMatchId={openSoccerMatchById}
        onSwitchTeam={setInspectedSoccerClub}
        onInspectPlayer={setInspectedSoccerPlayer}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
        onClose={() => setInspectedSoccerClub(null)}
      />

      {/* Football Player Multi-Competition Profile & Form Sheet (z-[60]) */}
      <SoccerPlayerSheet
        seed={inspectedSoccerPlayer}
        noSpoiler={noSpoiler}
        onInspectTeam={setInspectedSoccerClub}
        onSelectMatchId={openSoccerMatchById}
        onClose={() => setInspectedSoccerPlayer(null)}
      />

      {/* LOL 5v5 Lane, Hexagon Radar, Fearless BP & Gold Detail Sheet */}
      <LolDetailSheet
        seedMatch={selectedLolMatch}
        detail={lolDetail}
        loading={lolDetailLoading}
        error={lolDetailError}
        noSpoiler={noSpoiler}
        selectedGameNum={selectedLolGameNum}
        onSelectGameNum={(num) => setSelectedLolGameNum(num)}
        onSelectMatchId={(id) => openLolMatchById(id)}
        onInspectTeam={setInspectedLolTeam}
        onInspectPlayer={setInspectedLolPlayer}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
        onClose={() => {
          setSelectedLolMatch(null);
          setSelectedLolGameNum(undefined);
        }}
      />

      {/* LOL Team Hub Sheet (z-[55]) */}
      <LolTeamSheet
        seed={inspectedLolTeam}
        noSpoiler={noSpoiler}
        isFavoriteTeam={isFavoriteLol}
        onToggleFavorite={toggleFavorite}
        onSelectMatchId={(id) => openLolMatchById(id)}
        onInspectPlayer={setInspectedLolPlayer}
        onSwitchTeam={setInspectedLolTeam}
        onShareLink={copyShareLink}
        copiedShare={copiedShare}
        onClose={() => setInspectedLolTeam(null)}
      />

      {/* LOL Player Multi-Game Hexagon & Trend Sheet (z-[60]) */}
      <LolPlayerSheet
        seed={inspectedLolPlayer}
        onSelectMatchGame={(matchId, gameNum) => openLolMatchById(matchId, gameNum)}
        onClose={() => setInspectedLolPlayer(null)}
      />

      {/* Global ⌘K Command Search Modal */}
      <CommandSearchModal
        open={searchOpen}
        pulse={globalPulse}
        noSpoiler={noSpoiler}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onSelectEntity={handleSelectSearchEntity}
        onSelectMatch={handleSelectSearchMatch}
        onClose={() => setSearchOpen(false)}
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
