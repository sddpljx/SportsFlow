import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, Shield, Swords, X } from 'lucide-react';
import type {
  LolGoldDiffPoint,
  LolMatchCardData,
  LolMatchDetailResponse,
  LolPlayerGameStats,
} from '../types/lol';
import { RollingNumber } from './RollingNumber';

interface LolDetailSheetProps {
  seedMatch: LolMatchCardData | null;
  detail: LolMatchDetailResponse | null;
  loading: boolean;
  error: string | null;
  selectedGameNum: number | undefined;
  onSelectGameNum: (num: number) => void;
  onClose: () => void;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isMobile;
}

function formatGoldK(g: number): string {
  return `${(g / 1000).toFixed(1)}k`;
}

function ItemRow({
  items,
  align = 'left',
}: {
  items: { id: number; iconUrl: string }[];
  align?: 'left' | 'right';
}) {
  const slots = Array.from({ length: 6 }).map((_, idx) => items[idx] ?? null);
  return (
    <div
      className={`flex items-center gap-1 ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
    >
      {slots.map((it, idx) =>
        it ? (
          <img
            key={`${it.id}-${idx}`}
            src={it.iconUrl}
            alt=""
            loading="lazy"
            className="h-5 w-5 rounded-md border border-zinc-200/60 bg-zinc-900 object-cover sm:h-6 sm:w-6 dark:border-zinc-700"
          />
        ) : (
          <div
            key={`empty-${idx}`}
            className="h-5 w-5 rounded-md bg-zinc-100 sm:h-6 sm:w-6 dark:bg-zinc-800/80"
          />
        )
      )}
    </div>
  );
}

function GoldDiffChart({
  series,
  blueCode,
  redCode,
}: {
  series: LolGoldDiffPoint[];
  blueCode: string;
  redCode: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length < 2) return null;

  const width = 600;
  const height = 150;
  const padY = 18;
  const maxAbs = Math.max(
    3000,
    ...series.map((p) => Math.abs(p.goldDiff))
  );

  const coords = series.map((pt, i) => {
    const x = (i / (series.length - 1)) * width;
    // Midline = height/2; positive (Blue lead) goes UP, negative (Red lead) goes DOWN
    const norm = pt.goldDiff / maxAbs;
    const y = height / 2 - norm * (height / 2 - padY);
    return { x, y, ...pt };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const active =
    hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];
  const blueAhead = active.goldDiff >= 0;

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-zinc-700 dark:text-zinc-200">
          团队经济差走势
        </span>
        <span
          className={`font-bold tabular-nums ${
            blueAhead
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {active.minuteLabel} ·{' '}
          {blueAhead
            ? `${blueCode} 领先 +${formatGoldK(active.goldDiff)}`
            : `${redCode} 领先 +${formatGoldK(Math.abs(active.goldDiff))}`}
        </span>
      </div>

      <div className="pointer-events-none flex justify-between text-[10px] font-medium text-sky-600/80 dark:text-sky-400/80">
        <span>蓝色方 {blueCode} 优势</span>
        <span>+{formatGoldK(maxAbs)}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full touch-none overflow-visible"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setHoverIdx(Math.round(ratio * (coords.length - 1)));
        }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="currentColor"
          strokeDasharray="4 4"
          className="text-zinc-300 dark:text-zinc-700"
        />

        <motion.path
          d={pathD}
          fill="none"
          stroke={blueAhead ? '#0ea5e9' : '#f43f5e'}
          strokeWidth={2.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        />

        <circle
          cx={active.x}
          cy={active.y}
          r={4.5}
          fill={blueAhead ? '#0ea5e9' : '#f43f5e'}
          className="stroke-white stroke-2 dark:stroke-zinc-900"
        />
      </svg>

      <div className="pointer-events-none flex justify-between text-[10px] font-medium text-rose-600/80 dark:text-rose-400/80">
        <span>红色方 {redCode} 优势</span>
        <span>
          {coords[0].minuteLabel} → {coords[coords.length - 1].minuteLabel}
        </span>
      </div>
    </div>
  );
}

function LaneMatchupRow({
  blueP,
  redP,
}: {
  blueP: LolPlayerGameStats;
  redP: LolPlayerGameStats;
}) {
  const diff = blueP.totalGold - redP.totalGold;
  const diffAbs = Math.abs(diff);
  const diffText = diffAbs < 100 ? '均势' : `+${(diffAbs / 1000).toFixed(1)}k`;

  return (
    <div className="rounded-2xl border border-zinc-200/75 bg-white p-3 transition-colors hover:border-zinc-300/80 sm:p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
      {/* Desktop & Mobile Unified Clean 2-Side Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_76px_1fr] md:items-center">
        {/* Blue Player */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative shrink-0">
              <img
                src={blueP.championAvatar}
                alt={blueP.championNameCn}
                className="h-10 w-10 rounded-xl object-cover ring-2 ring-sky-500/40"
              />
              <span className="absolute -bottom-1 -right-1 rounded-md bg-zinc-900 px-1 text-[9px] font-bold text-white tabular-nums">
                {blueP.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold text-zinc-900 sm:text-sm dark:text-white">
                  {blueP.displayName}
                </span>
                <span className="truncate text-[11px] text-zinc-400">
                  {blueP.championNameCn}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] tabular-nums">
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {blueP.kills}/{blueP.deaths}/{blueP.assists}
                </span>
                <span className="text-zinc-400">{blueP.creepScore}刀</span>
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  {formatGoldK(blueP.totalGold)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <ItemRow items={blueP.items} align="right" />
            {blueP.damageShare > 0 && (
              <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 tabular-nums">
                <span>伤害 {blueP.damageShare.toFixed(0)}%</span>
                <div className="h-1 w-14 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div
                    style={{ width: `${Math.min(100, blueP.damageShare * 2.2)}%` }}
                    className="h-full bg-sky-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center Role & Gold Lead Pill */}
        <div className="flex items-center justify-between border-y border-dashed border-zinc-100 py-1 md:flex-col md:justify-center md:border-y-0 md:py-0 dark:border-zinc-800">
          <span className="text-[11px] font-bold text-zinc-400 dark:text-zinc-500">
            {blueP.roleCn}对位
          </span>
          <span
            className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
              diff > 150
                ? 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300'
                : diff < -150
                ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
                : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
            }`}
          >
            {diff > 150 ? `蓝 ${diffText}` : diff < -150 ? `红 ${diffText}` : '均势'}
          </span>
        </div>

        {/* Red Player */}
        <div className="flex items-center justify-between gap-2.5 md:flex-row-reverse">
          <div className="flex min-w-0 items-center gap-2.5 md:flex-row-reverse md:text-right">
            <div className="relative shrink-0">
              <img
                src={redP.championAvatar}
                alt={redP.championNameCn}
                className="h-10 w-10 rounded-xl object-cover ring-2 ring-rose-500/40"
              />
              <span className="absolute -bottom-1 -left-1 rounded-md bg-zinc-900 px-1 text-[9px] font-bold text-white tabular-nums">
                {redP.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 md:justify-end">
                <span className="truncate text-xs font-bold text-zinc-900 sm:text-sm dark:text-white">
                  {redP.displayName}
                </span>
                <span className="truncate text-[11px] text-zinc-400">
                  {redP.championNameCn}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] tabular-nums md:justify-end">
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {redP.kills}/{redP.deaths}/{redP.assists}
                </span>
                <span className="text-zinc-400">{redP.creepScore}刀</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {formatGoldK(redP.totalGold)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 md:items-start">
            <ItemRow items={redP.items} align="left" />
            {redP.damageShare > 0 && (
              <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 tabular-nums">
                <div className="h-1 w-14 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div
                    style={{ width: `${Math.min(100, redP.damageShare * 2.2)}%` }}
                    className="ml-auto h-full bg-rose-500"
                  />
                </div>
                <span>伤害 {redP.damageShare.toFixed(0)}%</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LolDetailSheet({
  seedMatch,
  detail,
  loading,
  error,
  selectedGameNum,
  onSelectGameNum,
  onClose,
}: LolDetailSheetProps) {
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<'lanes' | 'gold'>('lanes');

  const match = detail?.match ?? seedMatch;
  const activeGame = detail?.activeGame ?? null;
  const currentGameNum = selectedGameNum ?? detail?.activeGameNumber ?? 1;

  useEffect(() => {
    if (seedMatch?.id) {
      setTab('lanes');
    }
  }, [seedMatch?.id]);

  useEffect(() => {
    if (!seedMatch) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [seedMatch, onClose]);

  return (
    <AnimatePresence>
      {match && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.94, y: 16 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            drag={isMobile ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 110 || info.velocity.y > 550)) {
                onClose();
              }
            }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-h-[88vh] md:max-w-4xl md:rounded-3xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {isMobile && (
              <div className="flex justify-center pt-2.5 pb-1">
                <div className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>
            )}

            {/* Series Header */}
            <div className="relative border-b border-zinc-100 px-5 pt-3 pb-4 md:px-6 md:pt-5 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭详情"
                className="absolute right-4 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center justify-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {match.leagueName}
                </span>
                {match.blockName && (
                  <>
                    <span>·</span>
                    <span>{match.blockName}</span>
                  </>
                )}
                <span>·</span>
                <span>BO{match.bestOf}</span>
              </div>

              <div className="mt-3 grid grid-cols-3 items-center gap-2">
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 p-2 ring-1 ring-black/10 md:h-14 md:w-14 dark:bg-zinc-800 dark:ring-white/10">
                    {match.teamA.logo && (
                      <img
                        src={match.teamA.logo}
                        alt={match.teamA.code}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <span className="mt-1.5 text-sm font-bold text-zinc-900 dark:text-white">
                    {match.teamA.code}
                  </span>
                  <span className="max-w-[120px] truncate text-[11px] text-zinc-400">
                    {match.teamA.name}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center gap-3">
                    <RollingNumber
                      value={match.teamA.gameWins}
                      className="text-3xl font-extrabold tracking-tight md:text-4xl"
                    />
                    <span className="text-lg font-light text-zinc-300 dark:text-zinc-600">:</span>
                    <RollingNumber
                      value={match.teamB.gameWins}
                      className="text-3xl font-extrabold tracking-tight md:text-4xl"
                    />
                  </div>
                  <span
                    className={`mt-1 text-xs font-medium tabular-nums ${
                      match.state === 'inProgress'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {match.statusText}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 p-2 ring-1 ring-black/10 md:h-14 md:w-14 dark:bg-zinc-800 dark:ring-white/10">
                    {match.teamB.logo && (
                      <img
                        src={match.teamB.logo}
                        alt={match.teamB.code}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <span className="mt-1.5 text-sm font-bold text-zinc-900 dark:text-white">
                    {match.teamB.code}
                  </span>
                  <span className="max-w-[120px] truncate text-[11px] text-zinc-400">
                    {match.teamB.name}
                  </span>
                </div>
              </div>

              {/* Game Number Switcher + Sub-View Tabs */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                  {(detail?.gamesNav ?? []).map((g) => {
                    const playable = g.state === 'completed' || g.state === 'inProgress';
                    const active = currentGameNum === g.number;
                    return (
                      <button
                        key={g.gameId}
                        type="button"
                        disabled={!playable}
                        onClick={() => onSelectGameNum(g.number)}
                        className={`relative rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'text-zinc-900 dark:text-white'
                            : playable
                            ? 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                            : 'cursor-not-allowed text-zinc-300 dark:text-zinc-600'
                        }`}
                      >
                        {active && (
                          <motion.div
                            layoutId="lol-game-num-tab"
                            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                            className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-zinc-700"
                          />
                        )}
                        <span className="relative z-10">第 {g.number} 局</span>
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                  {[
                    { id: 'lanes' as const, label: '分路对位 & 出装', icon: Swords },
                    { id: 'gold' as const, label: '经济走势 & 资源', icon: Activity },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'text-zinc-900 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {active && (
                          <motion.div
                            layoutId="lol-detail-view-tab"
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
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6">
              {loading && !activeGame ? (
                <div className="space-y-3 py-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70"
                    />
                  ))}
                </div>
              ) : error && !activeGame ? (
                <div className="py-12 text-center text-sm text-rose-500">{error}</div>
              ) : !activeGame ? (
                <div className="py-12 text-center text-sm text-zinc-400">
                  该小局尚未开始或暂无官方实时帧数据
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Blue vs Red Game Header Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-zinc-100/80 px-4 py-2.5 text-xs tabular-nums dark:bg-zinc-800/70">
                    <div className="flex items-center gap-3">
                      <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-bold text-sky-700 dark:text-sky-300">
                        蓝色方 · {activeGame.blueTeam.code}
                      </span>
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        {activeGame.blueTeam.totalKills} 杀 ·{' '}
                        {formatGoldK(activeGame.blueTeam.totalGold)}
                      </span>
                    </div>

                    <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      游戏时长 {activeGame.durationText}
                      {activeGame.patchVersion ? ` · v${activeGame.patchVersion}` : ''}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        {formatGoldK(activeGame.redTeam.totalGold)} ·{' '}
                        {activeGame.redTeam.totalKills} 杀
                      </span>
                      <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">
                        红色方 · {activeGame.redTeam.code}
                      </span>
                    </div>
                  </div>

                  {tab === 'lanes' ? (
                    <div className="space-y-2.5">
                      {activeGame.blueTeam.players.map((bp, idx) => {
                        const rp = activeGame.redTeam.players[idx];
                        if (!rp) return null;
                        return <LaneMatchupRow key={bp.participantId} blueP={bp} redP={rp} />;
                      })}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <GoldDiffChart
                        series={activeGame.goldSeries}
                        blueCode={activeGame.blueTeam.code}
                        redCode={activeGame.redTeam.code}
                      />

                      <div className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
                          <span className="text-sky-600 dark:text-sky-400">
                            {activeGame.blueTeam.code}（蓝）
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Shield className="h-3.5 w-3.5" />
                            峡谷资源控制
                          </span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {activeGame.redTeam.code}（红）
                          </span>
                        </div>

                        {[
                          {
                            label: '团队总经济',
                            bDisp: formatGoldK(activeGame.blueTeam.totalGold),
                            rDisp: formatGoldK(activeGame.redTeam.totalGold),
                            bVal: activeGame.blueTeam.totalGold,
                            rVal: activeGame.redTeam.totalGold,
                          },
                          {
                            label: '总击杀数',
                            bDisp: String(activeGame.blueTeam.totalKills),
                            rDisp: String(activeGame.redTeam.totalKills),
                            bVal: activeGame.blueTeam.totalKills,
                            rVal: activeGame.redTeam.totalKills,
                          },
                          {
                            label: '摧毁防御塔',
                            bDisp: String(activeGame.blueTeam.towers),
                            rDisp: String(activeGame.redTeam.towers),
                            bVal: activeGame.blueTeam.towers,
                            rVal: activeGame.redTeam.towers,
                          },
                          {
                            label: '控制元素亚龙',
                            bDisp: String(activeGame.blueTeam.dragons.length),
                            rDisp: String(activeGame.redTeam.dragons.length),
                            bVal: activeGame.blueTeam.dragons.length,
                            rVal: activeGame.redTeam.dragons.length,
                          },
                          {
                            label: '击败纳什男爵',
                            bDisp: String(activeGame.blueTeam.barons),
                            rDisp: String(activeGame.redTeam.barons),
                            bVal: activeGame.blueTeam.barons,
                            rVal: activeGame.redTeam.barons,
                          },
                          {
                            label: '摧毁召唤师水晶',
                            bDisp: String(activeGame.blueTeam.inhibitors),
                            rDisp: String(activeGame.redTeam.inhibitors),
                            bVal: activeGame.blueTeam.inhibitors,
                            rVal: activeGame.redTeam.inhibitors,
                          },
                        ].map((row) => {
                          const total = row.bVal + row.rVal || 1;
                          const bPct =
                            row.bVal === 0 && row.rVal === 0
                              ? 50
                              : Math.round((row.bVal / total) * 100);
                          return (
                            <div key={row.label} className="space-y-1">
                              <div className="flex justify-between text-xs tabular-nums">
                                <span className="font-bold text-zinc-900 dark:text-white">
                                  {row.bDisp}
                                </span>
                                <span className="text-[11px] text-zinc-400">{row.label}</span>
                                <span className="font-bold text-zinc-900 dark:text-white">
                                  {row.rDisp}
                                </span>
                              </div>
                              <div className="flex h-1.5 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                <div
                                  style={{ width: `${bPct}%` }}
                                  className="h-full rounded-l-full bg-sky-500"
                                />
                                <div
                                  style={{ width: `${100 - bPct}%` }}
                                  className="h-full rounded-r-full bg-rose-500"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
