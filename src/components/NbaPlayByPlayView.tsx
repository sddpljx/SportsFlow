import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CheckCircle2,
  Crosshair,
  Eye,
  Flame,
  FastForward,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  GameFlowSummary,
  LeadFlowPoint,
  NbaHighlightKind,
  NbaPlayItem,
  NbaShotPoint,
  NormalizedGame,
  PlayerCardSeed,
  PlayerStatLine,
} from '../types/nba';
import { resolveDistinctColors } from './NbaPlayerRadar';
import { NbaShotChart } from './NbaShotChart';
import { NbaLeadFlowChart } from './NbaLeadFlowChart';

export interface ReplayScoreSnapshot {
  replayIndex: number;
  sec: number;
  period: number;
  clock: string;
  awayScore: number;
  homeScore: number;
  isPlaying: boolean;
  lastTextCn: string;
}

interface NbaPlayByPlayViewProps {
  plays: NbaPlayItem[];
  game: NormalizedGame;
  shots?: NbaShotPoint[];
  leadFlow?: LeadFlowPoint[];
  flowSummary?: GameFlowSummary;
  awayPlayers?: PlayerStatLine[];
  homePlayers?: PlayerStatLine[];
  initialReplayIndex?: number | null;
  autoStartReplay?: boolean;
  spoilerLocked?: boolean;
  onUnlockSpoiler?: () => void;
  onReplayComplete?: () => void;
  onReplaySnapshotChange?: (snap: ReplayScoreSnapshot | null) => void;
  onInspectPlayer?: (seed: PlayerCardSeed) => void;
}

type ReplayPaceFilter = 'scoring' | 'highlights' | 'all';
type FeedFilter = 'all' | 'scoring' | 'highlights';

interface HighlightTheme {
  tagEn: string;
  defaultLabel: string;
  gradientBg: string;
  borderGlow: string;
  badgeBg: string;
  accentHex: string;
  secondaryHex: string;
  shake: 'heavy' | 'clutch' | 'light';
}

const HIGHLIGHT_THEMES: Record<NbaHighlightKind, HighlightTheme> = {
  clutch: {
    tagEn: 'CLUTCH MOMENT',
    defaultLabel: '关键时刻绝命一击',
    gradientBg:
      'linear-gradient(135deg, rgba(245,158,11,0.28) 0%, rgba(168,85,247,0.26) 52%, rgba(15,23,42,0.96) 100%)',
    borderGlow: 'rgba(251, 191, 36, 0.65)',
    badgeBg: 'linear-gradient(90deg, #F59E0B 0%, #EC4899 55%, #8B5CF6 100%)',
    accentHex: '#FBBF24',
    secondaryHex: '#C084FC',
    shake: 'clutch',
  },
  dunk: {
    tagEn: 'MONSTER SLAM',
    defaultLabel: '雷霆炸筐暴扣',
    gradientBg:
      'linear-gradient(135deg, rgba(239,68,68,0.30) 0%, rgba(249,115,22,0.24) 50%, rgba(15,23,42,0.96) 100%)',
    borderGlow: 'rgba(249, 115, 22, 0.65)',
    badgeBg: 'linear-gradient(90deg, #EF4444 0%, #F97316 60%, #FACC15 100%)',
    accentHex: '#FB923C',
    secondaryHex: '#F87171',
    shake: 'heavy',
  },
  deep_three: {
    tagEn: 'FROM DOWNTOWN',
    defaultLabel: '超远三分穿云箭',
    gradientBg:
      'linear-gradient(135deg, rgba(6,182,212,0.28) 0%, rgba(59,130,246,0.25) 52%, rgba(15,23,42,0.96) 100%)',
    borderGlow: 'rgba(34, 211, 238, 0.65)',
    badgeBg: 'linear-gradient(90deg, #06B6D4 0%, #3B82F6 55%, #8B5CF6 100%)',
    accentHex: '#22D3EE',
    secondaryHex: '#60A5FA',
    shake: 'light',
  },
  and_one: {
    tagEn: 'AND-ONE POWER',
    defaultLabel: '强硬打成 2+1',
    gradientBg:
      'linear-gradient(135deg, rgba(234,179,8,0.28) 0%, rgba(16,185,129,0.24) 52%, rgba(15,23,42,0.96) 100%)',
    borderGlow: 'rgba(250, 204, 21, 0.62)',
    badgeBg: 'linear-gradient(90deg, #EAB308 0%, #10B981 100%)',
    accentHex: '#FACC15',
    secondaryHex: '#34D399',
    shake: 'clutch',
  },
  three: {
    tagEn: 'SPLASH THREE',
    defaultLabel: '三分空心入网',
    gradientBg:
      'linear-gradient(135deg, rgba(16,185,129,0.26) 0%, rgba(6,182,212,0.22) 52%, rgba(15,23,42,0.96) 100%)',
    borderGlow: 'rgba(52, 211, 153, 0.58)',
    badgeBg: 'linear-gradient(90deg, #10B981 0%, #06B6D4 100%)',
    accentHex: '#34D399',
    secondaryHex: '#22D3EE',
    shake: 'light',
  },
  run: {
    tagEn: 'ON FIRE RUN',
    defaultLabel: '高潮攻击波',
    gradientBg:
      'linear-gradient(135deg, rgba(244,63,94,0.28) 0%, rgba(251,146,60,0.24) 52%, rgba(15,23,42,0.96) 100%)',
    borderGlow: 'rgba(251, 113, 133, 0.60)',
    badgeBg: 'linear-gradient(90deg, #F43F5E 0%, #FB923C 100%)',
    accentHex: '#FB7185',
    secondaryHex: '#FDBA74',
    shake: 'light',
  },
};

const PARTICLES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.14;
  const dist = 48 + ((i * 29) % 74);
  const size = 3.5 + (i % 4) * 1.6;
  return {
    id: i,
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist * 0.72,
    size,
    delay: (i % 5) * 0.03,
    isAlt: i % 2 === 0,
  };
});

function formatPeriodLabel(period: number): string {
  return period <= 4 ? `Q${period}` : `OT${period - 4}`;
}

function MiniCourtShotArc({
  coord,
  accentHex,
  secondaryHex,
  nonce,
}: {
  coord: { x: number; y: number };
  accentHex: string;
  secondaryHex: string;
  nonce: number;
}) {
  // SVG space: 0..150 x 0..135; Rim at (75, 18)
  const rimX = 75;
  const rimY = 18;
  const sx = Math.max(8, Math.min(142, coord.x * 3));
  const sy = Math.max(12, Math.min(126, 18 + coord.y * 2.75));
  const midX = (sx + rimX) / 2;
  const distPx = Math.hypot(sx - rimX, sy - rimY);
  const arcLift = Math.min(46, Math.max(16, distPx * 0.48));
  const ctrlY = Math.max(4, Math.min(sy, rimY) - arcLift);
  const arcPath = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${rimX} ${rimY}`;

  return (
    <div className="relative hidden shrink-0 overflow-hidden rounded-xl border border-white/12 bg-zinc-950/75 p-1.5 shadow-inner sm:block">
      <svg viewBox="0 0 150 135" className="h-[92px] w-[104px] overflow-visible">
        {/* Court markings */}
        <g fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth={1.2}>
          <rect x={2} y={2} width={146} height={131} rx={6} />
          <rect x={51} y={2} width={48} height={54} />
          <path d="M 9 2 L 9 42 A 71 71 0 0 0 141 42 L 141 2" />
          <circle cx={rimX} cy={56} r={17} strokeDasharray="3 3" />
        </g>

        {/* Animated Trajectory Arc */}
        <motion.path
          key={`arc-glow-${nonce}`}
          d={arcPath}
          fill="none"
          stroke={secondaryHex}
          strokeWidth={5}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.75 }}
          animate={{ pathLength: 1, opacity: [0.75, 0.45, 0.15] }}
          transition={{ duration: 0.62, ease: 'easeOut' }}
          style={{ filter: 'blur(3px)' }}
        />
        <motion.path
          key={`arc-core-${nonce}`}
          d={arcPath}
          fill="none"
          stroke={accentHex}
          strokeWidth={2.4}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.3 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.52, ease: 'easeOut' }}
        />

        {/* Shooter Spot */}
        <motion.circle
          key={`spot-${nonce}`}
          cx={sx}
          cy={sy}
          r={4}
          fill={accentHex}
          initial={{ scale: 0 }}
          animate={{ scale: [0, 1.35, 1] }}
          transition={{ duration: 0.3 }}
        />

        {/* Rim Splash Shockwave */}
        <motion.circle
          key={`rim-wave-${nonce}`}
          cx={rimX}
          cy={rimY}
          r={5}
          fill="none"
          stroke={accentHex}
          strokeWidth={2}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [0.4, 2.8, 3.6], opacity: [0, 0.95, 0] }}
          transition={{ delay: 0.42, duration: 0.65, ease: 'easeOut' }}
        />

        {/* Rim */}
        <circle
          cx={rimX}
          cy={rimY}
          r={3.5}
          fill="none"
          stroke="#F59E0B"
          strokeWidth={2}
        />
      </svg>
      <div className="mt-0.5 text-center text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
        落点轨迹
      </div>
    </div>
  );
}

function HighlightStageCard({
  play,
  nonce,
  game,
  awayColor,
  homeColor,
  onClear,
}: {
  play: NbaPlayItem;
  nonce: number;
  game: NormalizedGame;
  awayColor: string;
  homeColor: string;
  onClear?: () => void;
}) {
  const kind: NbaHighlightKind =
    play.highlight || (play.scoreValue === 3 ? 'three' : 'run');
  const theme = HIGHLIGHT_THEMES[kind];
  const team =
    play.side === 'away'
      ? game.away
      : play.side === 'home'
      ? game.home
      : undefined;
  const teamColor =
    play.side === 'away' ? awayColor : play.side === 'home' ? homeColor : theme.accentHex;

  const shakeAnim =
    theme.shake === 'heavy'
      ? {
          x: [0, -7, 7, -5, 4, -2, 0],
          y: [0, 6, -5, 4, -2, 0],
          scale: [0.97, 1.018, 1],
        }
      : theme.shake === 'clutch'
      ? {
          x: [0, -5, 5, -3, 2, 0],
          scale: [0.98, 1.015, 1],
        }
      : {
          scale: [0.985, 1.01, 1],
        };

  return (
    <motion.div
      key={`${play.id}-${nonce}`}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0, ...shakeAnim }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.44, ease: 'easeOut' }}
      style={{
        backgroundImage: theme.gradientBg,
        boxShadow: `0 12px 34px -10px ${theme.borderGlow}, inset 0 1px 0 0 rgba(255,255,255,0.16)`,
        borderColor: theme.borderGlow,
      }}
      className="relative overflow-hidden rounded-2xl border bg-slate-950 p-3.5 text-white sm:p-4"
    >
      {/* Sweeping Anamorphic Light Beam */}
      <motion.div
        key={`beam-${nonce}`}
        initial={{ x: '-130%', opacity: 0.85 }}
        animate={{ x: '230%', opacity: 0 }}
        transition={{ duration: 0.95, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />

      {/* Team Logo Ambient Watermark */}
      {team?.logo && (
        <img
          src={team.logo}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-5 h-32 w-32 object-contain opacity-[0.11] blur-[0.5px]"
        />
      )}

      {/* Concentric Energy Shockwave Rings */}
      <div className="pointer-events-none absolute left-14 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <motion.div
          key={`ring1-${nonce}`}
          initial={{ scale: 0.2, opacity: 0.9 }}
          animate={{ scale: 3.1, opacity: 0 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
          style={{ borderColor: theme.accentHex }}
          className="h-20 w-20 rounded-full border-2"
        />
        <motion.div
          key={`ring2-${nonce}`}
          initial={{ scale: 0.2, opacity: 0.75 }}
          animate={{ scale: 2.3, opacity: 0 }}
          transition={{ delay: 0.1, duration: 0.75, ease: 'easeOut' }}
          style={{ borderColor: teamColor }}
          className="absolute inset-0 h-20 w-20 rounded-full border"
        />

        {/* Radial Particle Burst */}
        {PARTICLES.map((pt) => (
          <motion.span
            key={`pt-${nonce}-${pt.id}`}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{
              x: pt.dx,
              y: pt.dy,
              scale: [0, 1.25, 0],
              opacity: [1, 0.9, 0],
            }}
            transition={{
              delay: pt.delay,
              duration: 0.78,
              ease: 'easeOut',
            }}
            style={{
              width: pt.size,
              height: pt.size,
              backgroundColor: pt.isAlt ? theme.accentHex : theme.secondaryHex,
              boxShadow: `0 0 8px ${pt.isAlt ? theme.accentHex : theme.secondaryHex}`,
            }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          />
        ))}
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* Player Spotlight Avatar / Team Crest */}
          <motion.div
            initial={{ scale: 0.65, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 460, damping: 22 }}
            style={{
              borderColor: theme.accentHex,
              boxShadow: `0 0 18px -2px ${theme.accentHex}`,
            }}
            className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-zinc-900/90"
          >
            {play.playerHeadshot ? (
              <img
                src={play.playerHeadshot}
                alt={play.playerNameCn || ''}
                className="h-full w-full object-cover"
              />
            ) : team?.logo ? (
              <img
                src={team.logo}
                alt={team.nameCn}
                className="h-10 w-10 object-contain"
              />
            ) : (
              <Sparkles className="h-6 w-6 text-amber-400" />
            )}
            {team?.logo && play.playerHeadshot && (
              <img
                src={team.logo}
                alt={team.nameCn}
                className="absolute right-0.5 bottom-0.5 h-4 w-4 rounded-full bg-zinc-950/80 p-0.5 object-contain"
              />
            )}
          </motion.div>

          {/* Kinetic Badge + Commentary + Live Score */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <motion.span
                initial={{ scale: 0.7, x: -8 }}
                animate={{ scale: 1, x: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                style={{ background: theme.badgeBg }}
                className="inline-flex -skew-x-6 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black tracking-wide text-white shadow-sm"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>{play.highlightLabel || theme.defaultLabel}</span>
              </motion.span>

              <span className="rounded-md bg-white/12 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-zinc-200">
                {formatPeriodLabel(play.period)} {play.clock}
              </span>

              <span className="hidden text-[10px] font-bold tracking-widest text-white/55 uppercase sm:inline">
                {theme.tagEn}
              </span>
            </div>

            <p className="mt-1.5 truncate text-sm font-bold tracking-tight text-white sm:text-[15px]">
              {team && !play.textCn.startsWith(team.nameCn)
                ? `${team.nameCn} · `
                : ''}
              {play.textCn}
            </p>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums text-zinc-300">
              <span className="whitespace-nowrap">
                回合比分：{game.away.nameCn}{' '}
                <strong
                  className={
                    play.side === 'away' ? 'font-black text-amber-300' : 'text-white'
                  }
                >
                  {play.awayScore}
                </strong>{' '}
                -{' '}
                <strong
                  className={
                    play.side === 'home' ? 'font-black text-amber-300' : 'text-white'
                  }
                >
                  {play.homeScore}
                </strong>{' '}
                {game.home.nameCn}
              </span>
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="shrink-0 text-[11px] whitespace-nowrap text-zinc-400 underline-offset-2 hover:text-white hover:underline"
                >
                  收起特效
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Giant Score Pop + Spatial Mini-Court Arc */}
        <div className="flex shrink-0 items-center gap-2.5">
          {play.scoreValue > 0 && (
            <motion.div
              key={`pts-${nonce}`}
              initial={{ scale: 0.25, rotate: -14, opacity: 0 }}
              animate={{ scale: [0.25, 1.26, 1], rotate: [-14, 4, 0], opacity: 1 }}
              transition={{ type: 'spring', stiffness: 460, damping: 20 }}
              style={{
                color: theme.accentHex,
                textShadow: `0 0 22px ${theme.accentHex}`,
              }}
              className="text-right text-3xl font-black italic tracking-tighter tabular-nums sm:text-4xl"
            >
              +{play.scoreValue}
            </motion.div>
          )}

          {play.coord && (
            <MiniCourtShotArc
              coord={play.coord}
              accentHex={theme.accentHex}
              secondaryHex={theme.secondaryHex}
              nonce={nonce}
            />
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function NbaPlayByPlayView({
  plays,
  game,
  shots = [],
  leadFlow = [],
  flowSummary,
  awayPlayers = [],
  homePlayers = [],
  initialReplayIndex = null,
  autoStartReplay = false,
  spoilerLocked = false,
  onUnlockSpoiler,
  onReplayComplete,
  onReplaySnapshotChange,
  onInspectPlayer,
}: NbaPlayByPlayViewProps) {
  const [awayColor, homeColor] = resolveDistinctColors(
    game.away.color,
    game.home.color
  );

  // Replay Engine State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [replayPace, setReplayPace] = useState<ReplayPaceFilter>('scoring');
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [replayIndex, setReplayIndex] = useState<number | null>(initialReplayIndex);
  const [replayFinishedBanner, setReplayFinishedBanner] = useState<boolean>(false);
  const [showSyncCharts, setShowSyncCharts] = useState<boolean>(false);

  // Feed Browse Filters (used when inspecting feed)
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<number | 'all'>('all');

  // Active Highlight FX Stage
  const [stagePlay, setStagePlay] = useState<NbaPlayItem | null>(null);
  const [stageNonce, setStageNonce] = useState<number>(0);

  const triggerStage = useCallback((play: NbaPlayItem) => {
    setStagePlay(play);
    setStageNonce((n) => n + 1);
  }, []);

  const highlightPlays = useMemo(
    () => plays.filter((p) => Boolean(p.highlight)),
    [plays]
  );

  // Pick initial showcase highlight when opening a finished/live game without active replay
  useEffect(() => {
    setReplayFinishedBanner(false);
    if (plays.length === 0) {
      setStagePlay(null);
      return;
    }
    if (initialReplayIndex !== null && plays[initialReplayIndex]) {
      setReplayIndex(initialReplayIndex);
      return;
    }

    if (autoStartReplay && plays.length > 0) {
      const firstIdx = plays.findIndex((p) => p.scoringPlay) ?? 0;
      const startIdx = spoilerLocked ? 0 : firstIdx >= 0 ? firstIdx : 0;
      setReplayIndex(startIdx);
      setIsPlaying(true);
      const p = plays[startIdx];
      if (p && (p.highlight || p.scoringPlay)) {
        triggerStage(p);
      } else {
        setStagePlay(null);
      }
      return;
    }

    if (spoilerLocked) {
      setReplayIndex(0);
      setStagePlay(null);
      return;
    }

    // Default spotlight: show the most dramatic clutch / dunk / deep_three bucket of the game!
    const best =
      [...highlightPlays].reverse().find((p) => p.highlight === 'clutch') ||
      [...highlightPlays].reverse().find((p) => p.highlight === 'dunk') ||
      [...highlightPlays].reverse().find((p) => p.highlight === 'deep_three') ||
      highlightPlays[highlightPlays.length - 1] ||
      null;

    if (best) {
      setStagePlay(best);
      setStageNonce(1);
    }
  }, [game.id, autoStartReplay]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ensure re-enabling spoiler lock never leaves replayIndex at null (which would expose end-of-game feed)
  useEffect(() => {
    if (spoilerLocked && replayIndex === null && plays.length > 0) {
      setReplayIndex(0);
      setStagePlay(null);
    }
  }, [spoilerLocked, replayIndex, plays.length]);

  // Auto-fire Highlight Stage on newly streamed live plays ('in' state)
  const prevPlayCountRef = useRef<number>(plays.length);
  const prevGameIdRef = useRef<string>(game.id);
  useEffect(() => {
    if (prevGameIdRef.current !== game.id) {
      prevGameIdRef.current = game.id;
      prevPlayCountRef.current = plays.length;
      return;
    }
    if (game.state === 'in' && plays.length > prevPlayCountRef.current && !isPlaying) {
      const added = plays.slice(prevPlayCountRef.current);
      const stageCandidate = [...added]
        .reverse()
        .find((p) => Boolean(p.highlight) || p.scoreValue >= 3);
      if (stageCandidate) {
        triggerStage(stageCandidate);
      }
    }
    prevPlayCountRef.current = plays.length;
  }, [plays, game.id, game.state, isPlaying, triggerStage]);

  // Determine next play index during automated replay according to replayPace
  const findNextReplayIdx = useCallback(
    (fromIdx: number): number | null => {
      for (let i = fromIdx + 1; i < plays.length; i++) {
        const p = plays[i];
        if (replayPace === 'all') return i;
        if (replayPace === 'highlights') {
          if (p.highlight) return i;
        } else {
          // 'scoring': all scoring plays + blocks + period boundaries
          if (
            p.scoringPlay ||
            p.highlight ||
            /遮天大帽|比赛结束/.test(p.textCn)
          ) {
            return i;
          }
        }
      }
      return null;
    },
    [plays, replayPace]
  );

  // Replay Stepping Timer
  useEffect(() => {
    if (!isPlaying || plays.length === 0) return;

    const currIdx = replayIndex ?? 0;
    const currPlay = plays[currIdx];
    const baseMs = speed === 4 ? 580 : speed === 2 ? 1050 : 1850;
    const extraHighlightDwell =
      currPlay?.highlight && speed < 4 ? (speed === 1 ? 850 : 480) : 0;

    const timer = window.setTimeout(() => {
      const nxt = findNextReplayIdx(currIdx);
      if (nxt === null) {
        setIsPlaying(false);
        if (spoilerLocked) {
          setReplayFinishedBanner(true);
          onReplayComplete?.();
        }
        return;
      }
      setReplayIndex(nxt);
      const nextPlay = plays[nxt];
      if (
        nextPlay &&
        (nextPlay.highlight ||
          replayPace === 'highlights' ||
          nextPlay.scoreValue >= 3)
      ) {
        triggerStage(nextPlay);
      }
    }, baseMs + extraHighlightDwell);

    return () => window.clearTimeout(timer);
  }, [isPlaying, replayIndex, speed, findNextReplayIdx, plays, replayPace, triggerStage]);

  // Sync evolving replay scoreboard & elapsed second up to GameDetailSheet
  useEffect(() => {
    if (!onReplaySnapshotChange) return;
    if (replayIndex === null || !plays[replayIndex]) {
      return;
    }
    const cur = plays[replayIndex];
    onReplaySnapshotChange({
      replayIndex,
      sec: cur.sec,
      period: cur.period,
      clock: cur.clock,
      awayScore: cur.awayScore,
      homeScore: cur.homeScore,
      isPlaying,
      lastTextCn: cur.textCn,
    });
  }, [replayIndex, isPlaying, plays, onReplaySnapshotChange]);

  const handleSeekSec = useCallback(
    (targetSec: number) => {
      if (plays.length === 0) return;
      let bestIdx = 0;
      let bestDiff = Infinity;
      plays.forEach((p, idx) => {
        const d = Math.abs(p.sec - targetSec);
        if (d < bestDiff) {
          bestDiff = d;
          bestIdx = idx;
        }
      });
      setReplayIndex(bestIdx);
      if (plays[bestIdx] && (plays[bestIdx].highlight || plays[bestIdx].scoringPlay)) {
        triggerStage(plays[bestIdx]);
      }
    },
    [plays, triggerStage]
  );

  const handleTogglePlay = () => {
    if (plays.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    let startIdx = replayIndex;
    if (startIdx === null || startIdx >= plays.length - 1) {
      const firstHit =
        replayPace === 'highlights'
          ? plays.findIndex((p) => Boolean(p.highlight))
          : replayPace === 'scoring'
          ? plays.findIndex((p) => p.scoringPlay)
          : 0;
      startIdx = firstHit >= 0 ? firstHit : 0;
      setReplayIndex(startIdx);
    }
    const p = plays[startIdx];
    if (p && (p.highlight || p.scoringPlay)) {
      triggerStage(p);
    }
    setIsPlaying(true);
  };

  const handleJumpToCrunchTime = () => {
    if (plays.length === 0) return;
    // Jump to Q4 <= 5:00 (elapsed >= 2580s) or start of Q4 (elapsed >= 2160s)
    let idx = plays.findIndex((p) => p.period >= 4 && p.sec >= 2520 && p.scoringPlay);
    if (idx < 0) idx = plays.findIndex((p) => p.period >= 4);
    if (idx < 0) idx = Math.max(0, Math.floor(plays.length * 0.75));
    setPeriodFilter('all');
    setReplayIndex(idx);
    setIsPlaying(true);
    if (plays[idx]) triggerStage(plays[idx]);
  };

  const handleResetReplay = () => {
    setIsPlaying(false);
    setReplayIndex(null);
    onReplaySnapshotChange?.(null);
  };

  const periodsAvailable = useMemo(() => {
    const set = new Set<number>();
    for (const p of plays) set.add(p.period);
    return Array.from(set).sort((a, b) => a - b);
  }, [plays]);

  const effectiveReplayIdx = spoilerLocked ? replayIndex ?? 0 : replayIndex;

  // Visible plays in the feed:
  // - When replay is active (effectiveReplayIdx !== null), slice 0..effectiveReplayIdx and reverse so latest play sits right under the Stage!
  // - Otherwise show full feed in reverse chronological order (Q4 end -> Q1 start) with user's period/category filter.
  const visibleFeed = useMemo(() => {
    const source =
      effectiveReplayIdx !== null ? plays.slice(0, effectiveReplayIdx + 1) : plays;

    const filtered = source.filter((p) => {
      if (
        effectiveReplayIdx === null &&
        periodFilter !== 'all' &&
        p.period !== periodFilter
      ) {
        return false;
      }
      if (feedFilter === 'scoring') return p.scoringPlay;
      if (feedFilter === 'highlights') return Boolean(p.highlight);
      return true;
    });

    return [...filtered].reverse();
  }, [plays, effectiveReplayIdx, periodFilter, feedFilter]);

  if (plays.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/50 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
        <Radio className="mb-2 h-6 w-6 text-zinc-400" />
        <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
          {game.state === 'pre'
            ? '比赛尚未开球，开赛后将实时推送中文文字实况与进球特效'
            : '暂无该场比赛逐回合实况记录'}
        </p>
        <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
          {game.state === 'pre'
            ? `预计北京时间 ${game.beijingTime} 正式打响`
            : '请稍后刷新重试'}
        </p>
      </div>
    );
  }

  const progressPct =
    effectiveReplayIdx !== null && plays.length > 1
      ? Math.round((effectiveReplayIdx / (plays.length - 1)) * 100)
      : 100;

  return (
    <div className="space-y-3.5">
      {replayFinishedBanner && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>实况回放已完结 · 已自动为你解锁终场比分与全部统计图表</span>
          </div>
        </div>
      )}
      {/* 1. Broadcast Highlight FX Stage */}
      <AnimatePresence mode="wait">
        {stagePlay && (
          <HighlightStageCard
            play={stagePlay}
            nonce={stageNonce}
            game={game}
            awayColor={awayColor}
            homeColor={homeColor}
            onClear={() => setStagePlay(null)}
          />
        )}
      </AnimatePresence>

      {/* 2. Interactive Replay Deck (for finished games AND mid-game DVR review!) */}
      <div className="rounded-2xl border border-zinc-200/85 bg-zinc-50/90 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-xs transition active:scale-95 ${
                isPlaying
                  ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>暂停回放</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>
                    {replayIndex !== null && replayIndex < plays.length - 1
                      ? '继续回放'
                      : game.state === 'in'
                      ? '从头回看'
                      : '开始实况回放'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleJumpToCrunchTime}
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-500/20 active:scale-95 dark:border-amber-400/35 dark:text-amber-300"
            >
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              <span>末节决战</span>
            </button>

            {spoilerLocked ? (
              onUnlockSpoiler && (
                <button
                  type="button"
                  onClick={onUnlockSpoiler}
                  title="解除防剧透保护，查看终场完整实况与技术统计"
                  className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/10 px-2.5 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-500/18 dark:border-violet-400/35 dark:text-violet-300"
                >
                  <Eye className="h-3 w-3" />
                  <span>揭晓终场赛果</span>
                </button>
              )
            ) : (
              replayIndex !== null && (
                <button
                  type="button"
                  onClick={handleResetReplay}
                  title="退出回放进度，显示终场完整记录"
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>终场全览</span>
                </button>
              )
            )}
          </div>

          {/* Pace Mode + Speed Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-full bg-zinc-200/75 p-0.5 dark:bg-zinc-800">
              {(
                [
                  { id: 'scoring', label: '进球实况' },
                  { id: 'highlights', label: '高光集锦' },
                  { id: 'all', label: '全量回合' },
                ] as const
              ).map((m) => {
                const active = replayPace === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setReplayPace(m.id)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      active
                        ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
              title="切换回放倍速"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-extrabold tabular-nums text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              <FastForward className="h-3.5 w-3.5 text-zinc-400" />
              <span>{speed}x</span>
            </button>

            {(shots.length > 0 || leadFlow.length > 1) && (
              <button
                type="button"
                onClick={() => setShowSyncCharts((v) => !v)}
                title="在回放面板内同步展开半场投篮落点与分差流向游标"
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition ${
                  showSyncCharts
                    ? 'border-emerald-500/45 bg-emerald-500/14 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-400/16 dark:text-emerald-300'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>{showSyncCharts ? '收起同步图谱' : '同步落点/分差'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Timeline Scrubber with Highlight Diamonds */}
        <div className="mt-3 space-y-1.5">
          <div
            role="slider"
            tabIndex={0}
            aria-label="实况回放时间轴"
            aria-valuemin={0}
            aria-valuemax={plays.length - 1}
            aria-valuenow={replayIndex ?? plays.length - 1}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(
                0,
                Math.min(1, (e.clientX - rect.left) / rect.width)
              );
              const idx = Math.round(ratio * (plays.length - 1));
              setReplayIndex(idx);
              if (plays[idx] && (plays[idx].highlight || plays[idx].scoringPlay)) {
                triggerStage(plays[idx]);
              }
            }}
            className="group relative flex h-5 cursor-pointer items-center select-none"
          >
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 transition-[width] duration-200"
              />
            </div>

            {/* Highlight Event Pins along Scrubber (hidden ahead of cursor when spoilerLocked!) */}
            {highlightPlays
              .filter((hp) => !spoilerLocked || hp.seq <= (effectiveReplayIdx ?? 0))
              .map((hp) => {
                const leftPct =
                  plays.length > 1 ? (hp.seq / (plays.length - 1)) * 100 : 0;
                const isMajor =
                  hp.highlight === 'clutch' ||
                  hp.highlight === 'dunk' ||
                  hp.highlight === 'deep_three';
                if (!isMajor && highlightPlays.length > 26) return null;
                return (
                  <button
                    key={hp.id}
                    type="button"
                    title={`${formatPeriodLabel(hp.period)} ${hp.clock} · ${
                      hp.highlightLabel || hp.textCn
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setReplayIndex(hp.seq);
                      triggerStage(hp);
                    }}
                    style={{ left: `${leftPct}%` }}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] transition hover:scale-150 ${
                      hp.highlight === 'clutch'
                        ? 'h-2.5 w-2.5 bg-amber-400 ring-1 ring-zinc-900/40'
                        : hp.highlight === 'dunk'
                        ? 'h-2 w-2 bg-orange-500'
                        : 'h-2 w-2 bg-cyan-400'
                    }`}
                  />
                );
              })}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
            <span className="min-w-0 truncate">
              {spoilerLocked && effectiveReplayIdx !== null && plays[effectiveReplayIdx]
                ? `防剧透演进：${formatPeriodLabel(
                    plays[effectiveReplayIdx].period
                  )} ${plays[effectiveReplayIdx].clock}`
                : effectiveReplayIdx !== null && plays[effectiveReplayIdx]
                ? `回放进度：${formatPeriodLabel(plays[effectiveReplayIdx].period)} ${
                    plays[effectiveReplayIdx].clock
                  } (${effectiveReplayIdx + 1}/${plays.length})`
                : game.state === 'in'
                ? `实时直播流 · 已更新 ${plays.length} 回合`
                : `全场 ${plays.length} 回合 · ${highlightPlays.length} 个高光（点锚点看特效）`}
            </span>
            <span className="shrink-0 whitespace-nowrap">
              Q1 →{' '}
              {spoilerLocked
                ? '终场'
                : periodsAvailable.length > 4
                ? 'OT'
                : 'Q4'}
            </span>
          </div>
        </div>
      </div>

      {/* 2.5 Synchronized Shot Chart & Lead Flow Companion Panel */}
      <AnimatePresence initial={false}>
        {showSyncCharts && (shots.length > 0 || leadFlow.length > 1) && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-3 rounded-2xl border border-zinc-200/85 bg-white p-3.5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-1.5 font-extrabold text-zinc-800 dark:text-zinc-100">
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                <span>实况回放多维同步视窗（点击分差曲线可任意跳转时间轴）</span>
              </div>
              {effectiveReplayIdx !== null && plays[effectiveReplayIdx] && (
                <span className="rounded-full bg-amber-500/14 px-2.5 py-0.5 font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                  游标：{formatPeriodLabel(plays[effectiveReplayIdx].period)}{' '}
                  {plays[effectiveReplayIdx].clock}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              {shots.length > 0 && (
                <NbaShotChart
                  shots={shots}
                  away={game.away}
                  home={game.home}
                  awayPlayers={awayPlayers}
                  homePlayers={homePlayers}
                  replayCursorSec={
                    effectiveReplayIdx !== null && plays[effectiveReplayIdx]
                      ? plays[effectiveReplayIdx].sec
                      : null
                  }
                  compact
                />
              )}

              {leadFlow.length > 1 && flowSummary && (
                <NbaLeadFlowChart
                  points={leadFlow}
                  summary={flowSummary}
                  away={game.away}
                  home={game.home}
                  replayCursorSec={
                    effectiveReplayIdx !== null && plays[effectiveReplayIdx]
                      ? plays[effectiveReplayIdx].sec
                      : null
                  }
                  maskFuture={spoilerLocked}
                  compact
                  onSeekSec={handleSeekSec}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Feed Filter Pills (Category + Quarter) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
          {(
            [
              {
                id: 'all',
                label: spoilerLocked ? '全部回合' : `全部 (${plays.length})`,
              },
              {
                id: 'scoring',
                label: spoilerLocked
                  ? '仅看得分'
                  : `仅看得分 (${plays.filter((p) => p.scoringPlay).length})`,
              },
              {
                id: 'highlights',
                label: spoilerLocked
                  ? '高光进球'
                  : `高光进球 (${highlightPlays.length})`,
              },
            ] as const
          ).map((f) => {
            const active = feedFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFeedFilter(f.id)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? f.id === 'highlights'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {f.id === 'highlights' && <Sparkles className="h-3 w-3 shrink-0" />}
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>

        {effectiveReplayIdx === null && periodsAvailable.length > 1 && (
          <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setPeriodFilter('all')}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition ${
                periodFilter === 'all'
                  ? 'bg-zinc-200 text-zinc-900 dark:bg-zinc-700 dark:text-white'
                  : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              整场
            </button>
            {periodsAvailable.map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPeriodFilter(pNum)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap tabular-nums transition ${
                  periodFilter === pNum
                    ? 'bg-zinc-200 text-zinc-900 dark:bg-zinc-700 dark:text-white'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                }`}
              >
                {formatPeriodLabel(pNum)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. Play-by-Play Stream List */}
      <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200/80 bg-white md:max-h-[460px] md:overflow-y-auto dark:divide-zinc-800/70 dark:border-zinc-800 dark:bg-zinc-900">
        {visibleFeed.length === 0 ? (
          <div className="py-10 text-center text-sm text-zinc-400">
            当前筛选条件下暂无回合记录
          </div>
        ) : (
          visibleFeed.slice(0, 180).map((item, idx) => {
            const team =
              item.side === 'away'
                ? game.away
                : item.side === 'home'
                ? game.home
                : undefined;
            const sideColor =
              item.side === 'away'
                ? awayColor
                : item.side === 'home'
                ? homeColor
                : '#71717A';
            const isNewestActive = idx === 0 && (isPlaying || game.state === 'in');
            const hlTheme = item.highlight ? HIGHLIGHT_THEMES[item.highlight] : null;

            const commentaryNode =
              item.playerId &&
              /^\d+$/.test(item.playerId) &&
              onInspectPlayer &&
              item.playerNameCn &&
              item.textCn.startsWith(item.playerNameCn) ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectPlayer({
                        id: item.playerId!,
                        nameCn: item.playerNameCn!,
                        headshot: item.playerHeadshot,
                        teamAbbr: team?.abbr,
                        teamNameCn: team?.nameCn,
                        teamColor: team?.color,
                      });
                    }}
                    className="font-extrabold decoration-zinc-400 underline-offset-2 hover:underline"
                  >
                    {item.playerNameCn}
                  </button>
                  {item.textCn.slice(item.playerNameCn.length)}
                </>
              ) : (
                item.textCn
              );

            return (
              <motion.div
                key={item.id}
                initial={isNewestActive ? { opacity: 0, y: -12 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                onClick={() => {
                  if (item.highlight || item.scoringPlay) {
                    triggerStage(item);
                  }
                  if (replayIndex !== null) {
                    setReplayIndex(item.seq);
                  }
                }}
                className={`group px-3.5 py-2.5 text-[13px] transition-colors sm:px-4 sm:py-3 sm:text-sm ${
                  item.highlight || item.scoringPlay ? 'cursor-pointer' : ''
                } ${
                  item.highlight
                    ? 'bg-amber-500/[0.05] hover:bg-amber-500/[0.09] dark:bg-amber-400/[0.06] dark:hover:bg-amber-400/[0.11]'
                    : isNewestActive
                    ? 'bg-emerald-500/[0.06] dark:bg-emerald-400/[0.08]'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/45'
                }`}
              >
                {/* Mobile Stacked Play Layout: Full-width readable commentary */}
                <div className="space-y-1.5 sm:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        style={{ backgroundColor: sideColor }}
                        className="h-3.5 w-1 shrink-0 rounded-full opacity-90"
                      />
                      <span className="shrink-0 text-xs font-bold whitespace-nowrap tabular-nums text-zinc-400 dark:text-zinc-500">
                        {formatPeriodLabel(item.period)}{' '}
                        <span className="font-semibold text-zinc-600 dark:text-zinc-300">
                          {item.clock}
                        </span>
                      </span>
                      {team && (
                        <img
                          src={team.logo}
                          alt={team.nameCn}
                          loading="lazy"
                          className="h-4.5 w-4.5 shrink-0 object-contain"
                        />
                      )}
                      {hlTheme && (
                        <span
                          style={{ background: hlTheme.badgeBg }}
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap text-white"
                        >
                          <Zap className="h-2.5 w-2.5 shrink-0" />
                          {item.highlightLabel || hlTheme.defaultLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
                      {item.scoreValue > 0 && (
                        <span
                          style={{ color: sideColor }}
                          className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-extrabold dark:bg-zinc-800"
                        >
                          +{item.scoreValue}
                        </span>
                      )}
                      <span
                        className={`score-display text-right text-xs ${
                          item.scoringPlay
                            ? 'rounded-md bg-zinc-100/90 px-1.5 py-0.5 font-extrabold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                            : 'font-medium text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {item.awayScore} - {item.homeScore}
                      </span>
                    </div>
                  </div>

                  <p
                    className={`leading-snug ${
                      item.scoringPlay
                        ? 'font-bold text-zinc-900 dark:text-zinc-50'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {commentaryNode}
                  </p>
                </div>

                {/* Desktop Single-Row Broadcast Layout */}
                <div className="hidden items-center justify-between gap-3 sm:flex">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="w-16 shrink-0 text-right tabular-nums">
                      <span className="text-xs font-bold text-zinc-400 dark:text-zinc-500">
                        {formatPeriodLabel(item.period)}
                      </span>{' '}
                      <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                        {item.clock}
                      </span>
                    </div>

                    <span
                      style={{ backgroundColor: sideColor }}
                      className="h-7 w-1 shrink-0 rounded-full opacity-85"
                    />

                    {team ? (
                      <img
                        src={team.logo}
                        alt={team.nameCn}
                        loading="lazy"
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                    ) : (
                      <div className="h-6 w-6 shrink-0" />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {hlTheme && (
                          <span
                            style={{ background: hlTheme.badgeBg }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap text-white"
                          >
                            <Zap className="h-3 w-3 shrink-0" />
                            {item.highlightLabel || hlTheme.defaultLabel}
                          </span>
                        )}

                        <span
                          className={
                            item.scoringPlay
                              ? 'font-bold text-zinc-900 dark:text-zinc-50'
                              : 'text-zinc-600 dark:text-zinc-300'
                          }
                        >
                          {commentaryNode}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums">
                    {item.highlight && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-600 opacity-0 transition group-hover:opacity-100 dark:text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        特效
                      </span>
                    )}

                    {item.scoreValue > 0 && (
                      <span
                        style={{ color: sideColor }}
                        className="rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-extrabold dark:bg-zinc-800"
                      >
                        +{item.scoreValue}
                      </span>
                    )}

                    <span
                      className={`score-display min-w-[66px] text-right text-[13px] ${
                        item.scoringPlay
                          ? 'rounded-lg bg-zinc-100/90 px-2 py-0.5 font-extrabold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                          : 'font-medium text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {item.awayScore} - {item.homeScore}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
