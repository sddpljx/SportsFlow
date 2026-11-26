import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarDays,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import type { GameDetailResponse, NormalizedGame } from './types/nba';
import type {
  LolMatchCardData,
  LolMatchDetailResponse,
  LolRegionFilter,
} from './types/lol';
import {
  addDays,
  getBeijingToday,
  useGameDetail,
  useScoreboard,
  useStandings,
} from './hooks/useNbaData';
import {
  useLolMatchDetail,
  useLolSchedule,
  useLolStandings,
} from './hooks/useLolData';
import { DateStrip } from './components/DateStrip';
import { GameCard } from './components/GameCard';
import { GameDetailSheet } from './components/GameDetailSheet';
import { StandingsView } from './components/StandingsView';
import { LolRegionStrip } from './components/LolRegionStrip';
import { LolMatchCard } from './components/LolMatchCard';
import { LolDetailSheet } from './components/LolDetailSheet';
import { LolStandingsView } from './components/LolStandingsView';

type SportMode = 'nba' | 'lol';

export function App() {
  const todayBeijing = getBeijingToday();
  const [sport, setSport] = useState<SportMode>('nba');
  const [view, setView] = useState<'scores' | 'standings'>('scores');
  const [simulate, setSimulate] = useState<boolean>(false);

  // NBA State
  const [selectedDate, setSelectedDate] = useState<string>(todayBeijing);
  const [selectedNbaGame, setSelectedNbaGame] = useState<NormalizedGame | null>(null);

  // LOL State
  const [lolRegion, setLolRegion] = useState<LolRegionFilter>('all');
  const [selectedLolMatch, setSelectedLolMatch] = useState<LolMatchCardData | null>(null);
  const [selectedLolGameNum, setSelectedLolGameNum] = useState<number | undefined>(
    undefined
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
  // NBA Data Hooks (paused cleanly when sport === 'lol')
  // ==========================================================
  const {
    detail: nbaDetail,
    setDetail: setNbaDetail,
    loading: nbaDetailLoading,
    error: nbaDetailError,
  } = useGameDetail(sport === 'nba' ? selectedNbaGame?.id ?? null : null, simulate);

  const handleLiveNbaDetail = useCallback(
    (incoming: GameDetailResponse) => {
      setNbaDetail(incoming);
      setSelectedNbaGame(incoming.game);
    },
    [setNbaDetail]
  );

  const {
    data: nbaBoard,
    loading: nbaLoading,
    error: nbaError,
    sseConnected: nbaSse,
    lastPulseAt: nbaPulse,
    manualRefresh: refreshNba,
  } = useScoreboard(
    sport === 'nba',
    selectedDate,
    simulate,
    selectedNbaGame?.id ?? null,
    handleLiveNbaDetail
  );

  useEffect(() => {
    if (!selectedNbaGame || !nbaBoard) return;
    const updated = nbaBoard.games.find((g) => g.id === selectedNbaGame.id);
    if (updated) setSelectedNbaGame(updated);
  }, [nbaBoard, selectedNbaGame?.id]);

  const {
    data: nbaStandings,
    loading: nbaStandingsLoading,
    error: nbaStandingsError,
  } = useStandings(sport === 'nba' && view === 'standings');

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
    sseConnected: lolSse,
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

  // Group LoL matches cleanly into Live vs Matchday Date sections
  const lolGrouped = useMemo(() => {
    const matches = lolSched?.matches ?? [];
    const liveList = matches.filter((m) => m.state === 'inProgress');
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
    return { liveList, dateGroups };
  }, [lolSched, todayBeijing]);

  // Desktop Left/Right arrow shortcut for NBA dates
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (sport !== 'nba' || selectedNbaGame || view !== 'scores') return;
      if (e.key === 'ArrowLeft') setSelectedDate((d) => addDays(d, -1));
      else if (e.key === 'ArrowRight') setSelectedDate((d) => addDays(d, 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sport, selectedNbaGame, view]);

  const nbaGames = nbaBoard?.games ?? [];
  const lolMatches = lolSched?.matches ?? [];
  const sseConnected = sport === 'nba' ? nbaSse : lolSse;
  const lastPulseAt = sport === 'nba' ? nbaPulse : lolPulse;
  const hasRealLive =
    sport === 'nba'
      ? nbaGames.some((g) => g.state === 'in' && !g.isSimulated)
      : lolMatches.some((m) => m.state === 'inProgress' && !m.isSimulated);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Sticky Minimalist Glass Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/75 bg-zinc-50/85 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          {/* Brand + NBA / LOL Sport Switcher */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-xs font-black tracking-tighter text-white dark:bg-white dark:text-zinc-950">
                NF
              </div>
              <span className="hidden text-sm font-bold tracking-tight sm:inline">
                Newsflow
              </span>
            </div>

            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

            <div className="inline-flex rounded-full bg-zinc-200/75 p-0.5 dark:bg-zinc-800/90">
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
                    className={`relative rounded-full px-3 py-1 text-xs font-bold transition-colors ${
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

          {/* Right Controls: View Tabs + Live Replay Toggle + Theme */}
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-zinc-200/70 p-0.5 dark:bg-zinc-800/90">
              {[
                { id: 'scores' as const, label: '赛程', icon: CalendarDays },
                { id: 'standings' as const, label: '排名', icon: Trophy },
              ].map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`relative flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors sm:px-3 ${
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
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSimulate((s) => !s)}
              title="开启后服务端每 2.2 秒通过 SSE 推送实时比分/经济与选手状态变化"
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${
                simulate
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-400/15 dark:text-emerald-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              <Zap
                className={`h-3.5 w-3.5 ${
                  simulate ? 'fill-emerald-500 text-emerald-500' : 'text-amber-500'
                }`}
              />
              <span className="hidden sm:inline">
                {simulate ? '实况演练中' : '实况演练'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="切换深色模式"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 transition hover:text-zinc-900 active:scale-95 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Sub-Strip: DateStrip for NBA, RegionStrip for LOL */}
        {view === 'scores' && (
          <div className="mx-auto max-w-5xl border-t border-zinc-200/50 px-3 sm:px-6 dark:border-zinc-800/60">
            {sport === 'nba' ? (
              <DateStrip
                selectedDate={selectedDate}
                todayDate={todayBeijing}
                onSelectDate={setSelectedDate}
              />
            ) : (
              <LolRegionStrip
                region={lolRegion}
                ddVersion={lolSched?.ddVersion}
                onSelectRegion={setLolRegion}
              />
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
        {view === 'scores' ? (
          <div className="space-y-4">
            {/* Live Channel Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      sseConnected
                        ? 'bg-emerald-500'
                        : 'bg-zinc-300 dark:bg-zinc-600'
                    }`}
                  />
                  {simulate
                    ? `SSE 毫秒级实况流已激活（每 2.2 秒动态推送 ${
                        sport === 'nba' ? '末节战况' : '峡谷击杀与经济差'
                      }）`
                    : sseConnected
                    ? `SSE 实时通道在线 · ${
                        sport === 'nba' ? 'ESPN 源' : '拳头官方赛事源 (LPL/LCK)'
                      }`
                    : '正在连接实时通道…'}
                </span>
              </div>

              <button
                type="button"
                onClick={sport === 'nba' ? refreshNba : refreshLol}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <RefreshCw key={lastPulseAt} className="h-3 w-3" />
                <span>刷新</span>
              </button>
            </div>

            {/* Off-hours / Off-season Interactive Demo Prompt */}
            {!simulate &&
              !hasRealLive &&
              ((sport === 'nba' && nbaGames.length > 0) ||
                (sport === 'lol' && lolMatches.length > 0)) && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white/80 px-4 py-3 text-xs dark:border-zinc-800/90 dark:bg-zinc-900/70"
                >
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
                    {sport === 'nba' ? (
                      <span>
                        当前处于休赛时段。想立即体验<strong>滚轮跳分、实时胜率条与动态球员统计</strong>？
                      </span>
                    ) : (
                      <span>
                        当前处于休赛期窗口。点击开启<strong>峡谷实况演练</strong>，体验实时击杀跳动、经济差拔河条与动态大龙战报！
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimulate(true)}
                    className="rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 active:scale-95 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    开启实况演练 →
                  </button>
                </motion.div>
              )}

            {/* ==================== NBA SCORES VIEW ==================== */}
            {sport === 'nba' ? (
              nbaLoading && !nbaBoard ? (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-44 animate-pulse rounded-2xl border border-zinc-200/60 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  ))}
                </div>
              ) : nbaError && !nbaBoard ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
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
                  <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                    该日无 NBA 比赛安排
                  </p>
                  <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                    （如遇感恩节或全明星休赛日，联盟不排比赛）
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                      className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      ← 看前一天
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                      className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      看后一天 →
                    </button>
                  </div>
                </div>
              ) : (
                <motion.div
                  key={`nba-${selectedDate}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3"
                >
                  {nbaGames.map((g) => (
                    <GameCard
                      key={g.id}
                      game={g}
                      onSelect={(chosen) => setSelectedNbaGame(chosen)}
                    />
                  ))}
                </motion.div>
              )
            ) : /* ==================== LOL SCORES VIEW ==================== */ lolLoading &&
              !lolSched ? (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-48 animate-pulse rounded-2xl border border-zinc-200/60 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                  />
                ))}
              </div>
            ) : lolError && !lolSched ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                <p>{lolError}</p>
                <button
                  type="button"
                  onClick={refreshLol}
                  className="mt-3 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  重试
                </button>
              </div>
            ) : (
              <motion.div
                key={`lol-${lolRegion}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                {lolGrouped.liveList.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-center gap-2 px-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      <span>焦点对局实时进行中</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                      {lolGrouped.liveList.map((m) => (
                        <LolMatchCard
                          key={m.id}
                          match={m}
                          onSelect={(chosen) => {
                            setSelectedLolGameNum(undefined);
                            setSelectedLolMatch(chosen);
                          }}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {lolGrouped.dateGroups.map((grp) => (
                  <section key={grp.date} className="space-y-2.5">
                    <div className="flex items-center gap-2 px-0.5">
                      <span className="text-xs font-bold text-zinc-700 tabular-nums dark:text-zinc-300">
                        {grp.label}
                      </span>
                      <div className="h-px flex-1 bg-zinc-200/70 dark:bg-zinc-800" />
                    </div>
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                      {grp.items.map((m) => (
                        <LolMatchCard
                          key={m.id}
                          match={m}
                          onSelect={(chosen) => {
                            setSelectedLolGameNum(undefined);
                            setSelectedLolMatch(chosen);
                          }}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </motion.div>
            )}
          </div>
        ) : /* ==================== STANDINGS VIEW ==================== */ sport === 'nba' ? (
          <StandingsView
            data={nbaStandings}
            loading={nbaStandingsLoading}
            error={nbaStandingsError}
          />
        ) : (
          <LolStandingsView
            data={lolStandings}
            loading={lolStandingsLoading}
            error={lolStandingsError}
          />
        )}
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center text-[11px] text-zinc-400 dark:text-zinc-600">
        {sport === 'nba'
          ? '纯净无广告 · 键盘 ← → 快速切换日期 · 点击任意卡片查看球员正负值与胜率曲线'
          : '纯净无广告 · 官方 LiveStats 数据源 · 点击任意系列赛查看每局分路对位、六神装与经济曲线'}
      </footer>

      {/* NBA Detail Sheet */}
      <GameDetailSheet
        seedGame={selectedNbaGame}
        detail={nbaDetail}
        loading={nbaDetailLoading}
        error={nbaDetailError}
        onClose={() => setSelectedNbaGame(null)}
      />

      {/* LOL 5v5 Lane & Gold Detail Sheet */}
      <LolDetailSheet
        seedMatch={selectedLolMatch}
        detail={lolDetail}
        loading={lolDetailLoading}
        error={lolDetailError}
        selectedGameNum={selectedLolGameNum}
        onSelectGameNum={(num) => setSelectedLolGameNum(num)}
        onClose={() => {
          setSelectedLolMatch(null);
          setSelectedLolGameNum(undefined);
        }}
      />
    </div>
  );
}
