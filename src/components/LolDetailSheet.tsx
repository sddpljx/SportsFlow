import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Activity, Shield, Swords, X } from 'lucide-react';
import type {
  LolGoldDiffPoint,
  LolMatchCardData,
  LolMatchDetailResponse,
  LolPlayerGameStats,
} from '../types/lol';
import { RollingNumber } from './RollingNumber';
import { LolRoleBadge } from './PositionBadge';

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
            className="h-6 w-6 rounded-lg border border-zinc-200/60 bg-zinc-900 object-cover sm:h-7 sm:w-7 dark:border-zinc-700"
          />
        ) : (
          <div
            key={`empty-${idx}`}
            className="h-6 w-6 rounded-lg bg-zinc-100 sm:h-7 sm:w-7 dark:bg-zinc-800/80"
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
  const height = 156;
  const padY = 18;
  const maxAbs = Math.max(
    3000,
    ...series.map((p) => Math.abs(p.goldDiff))
  );

  const coords = series.map((pt, i) => {
    const x = (i / (series.length - 1)) * width;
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
    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4.5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-2.5 flex items-center justify-between text-[13px]">
        <span className="font-bold text-zinc-800 dark:text-zinc-100">
          团队经济差走势
        </span>
        <span
          className={`font-extrabold tabular-nums ${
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

      <div className="pointer-events-none flex justify-between text-xs font-semibold text-sky-600/85 dark:text-sky-400/85">
        <span>↑ 蓝色方 {blueCode} 优势</span>
        <span className="tabular-nums">+{formatGoldK(maxAbs)}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-38 w-full touch-none overflow-visible"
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
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        />

        <circle
          cx={active.x}
          cy={active.y}
          r={5}
          fill={blueAhead ? '#0ea5e9' : '#f43f5e'}
          className="stroke-white stroke-2 dark:stroke-zinc-900"
        />
      </svg>

      <div className="pointer-events-none flex justify-between text-xs font-semibold text-rose-600/85 dark:text-rose-400/85">
        <span>↓ 红色方 {redCode} 优势</span>
        <span className="tabular-nums">
          {coords[0].minuteLabel} → {coords[coords.length - 1].minuteLabel}
        </span>
      </div>
    </div>
  );
}

function ChampionPortrait({
  src,
  nameCn,
  ringCls,
}: {
  src: string;
  nameCn: string;
  ringCls: string;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <div
      className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-zinc-900 ring-2 sm:h-12 sm:w-12 ${ringCls}`}
    >
      {src && !broken ? (
        <img
          src={src}
          alt={nameCn}
          loading="lazy"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-xs font-extrabold text-zinc-200 select-none">
          {(nameCn || '英').slice(0, 1)}
        </span>
      )}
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
  const totalLaneGold = Math.max(1, blueP.totalGold + redP.totalGold);
  const blueShare = Math.round((blueP.totalGold / totalLaneGold) * 100);

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-3 transition-colors hover:border-zinc-300/90 sm:p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_120px_1fr] md:items-center md:gap-3.5">
        {/* Blue Player */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="relative shrink-0">
              <ChampionPortrait
                src={blueP.championAvatar}
                nameCn={blueP.championNameCn}
                ringCls="ring-sky-500/45"
              />
              <span className="absolute -right-1 -bottom-1 rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums ring-1 ring-white/20">
                Lv.{blueP.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-extrabold text-zinc-900 sm:text-[15px] dark:text-white">
                  {blueP.displayName}
                </span>
                <span className="truncate rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {blueP.championNameCn}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2.5 text-xs tabular-nums sm:text-[13px]">
                <span className="font-black text-zinc-900 dark:text-zinc-100">
                  {blueP.kills} / {blueP.deaths} / {blueP.assists}
                </span>
                <span className="font-medium text-zinc-500 dark:text-zinc-400">
                  {blueP.creepScore} 刀
                </span>
                <span className="font-extrabold text-sky-600 dark:text-sky-400">
                  {formatGoldK(blueP.totalGold)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <ItemRow items={blueP.items} align="right" />
            {(blueP.damageShare > 0 || blueP.killParticipation > 0) && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                {blueP.killParticipation > 0 && (
                  <span>参团 {blueP.killParticipation.toFixed(0)}%</span>
                )}
                {blueP.damageShare > 0 && (
                  <>
                    <span>伤害 {blueP.damageShare.toFixed(0)}%</span>
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        style={{ width: `${Math.min(100, blueP.damageShare * 2.2)}%` }}
                        className="h-full rounded-full bg-sky-500"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center Role Emblem & Gold Duel Pill */}
        <div className="flex items-center justify-between gap-2 border-y border-dashed border-zinc-100 py-1.5 md:flex-col md:justify-center md:gap-1.5 md:border-y-0 md:py-0 dark:border-zinc-800">
          <LolRoleBadge role={blueP.role} roleCn={blueP.roleCn} />

          <div className="flex items-center gap-2 md:w-full md:flex-col md:gap-1">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums whitespace-nowrap ${
                diff > 150
                  ? 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/16 dark:text-sky-300'
                  : diff < -150
                  ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/16 dark:text-rose-300'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              {diff > 150 ? `蓝 ${diffText}` : diff < -150 ? `红 ${diffText}` : '对位均势'}
            </span>
            <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100 md:flex dark:bg-zinc-800">
              <div style={{ width: `${blueShare}%` }} className="h-full bg-sky-500" />
              <div
                style={{ width: `${100 - blueShare}%` }}
                className="h-full bg-rose-500"
              />
            </div>
          </div>
        </div>

        {/* Red Player */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 md:flex-row-reverse">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3 md:flex-row-reverse md:text-right">
            <div className="relative shrink-0">
              <ChampionPortrait
                src={redP.championAvatar}
                nameCn={redP.championNameCn}
                ringCls="ring-rose-500/45"
              />
              <span className="absolute -bottom-1 -left-1 rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums ring-1 ring-white/20">
                Lv.{redP.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                <span className="truncate text-sm font-extrabold text-zinc-900 sm:text-[15px] dark:text-white">
                  {redP.displayName}
                </span>
                <span className="truncate rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {redP.championNameCn}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2.5 text-xs tabular-nums sm:text-[13px] md:justify-end">
                <span className="font-black text-zinc-900 dark:text-zinc-100">
                  {redP.kills} / {redP.deaths} / {redP.assists}
                </span>
                <span className="font-medium text-zinc-500 dark:text-zinc-400">
                  {redP.creepScore} 刀
                </span>
                <span className="font-extrabold text-rose-600 dark:text-rose-400">
                  {formatGoldK(redP.totalGold)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 md:items-start">
            <ItemRow items={redP.items} align="left" />
            {(redP.damageShare > 0 || redP.killParticipation > 0) && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                {redP.damageShare > 0 && (
                  <>
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        style={{ width: `${Math.min(100, redP.damageShare * 2.2)}%` }}
                        className="ml-auto h-full rounded-full bg-rose-500"
                      />
                    </div>
                    <span>伤害 {redP.damageShare.toFixed(0)}%</span>
                  </>
                )}
                {redP.killParticipation > 0 && (
                  <span>参团 {redP.killParticipation.toFixed(0)}%</span>
                )}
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
  const dragControls = useDragControls();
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
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.div
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 16 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 110 || info.velocity.y > 550)) {
                onClose();
              }
            }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl md:max-h-[90vh] md:max-w-4xl md:rounded-3xl lg:max-w-[980px] dark:border-zinc-800 dark:bg-zinc-900"
          >
            {isMobile && (
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-0.5 active:cursor-grabbing"
              >
                <div className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>
            )}

            {/* Series Header */}
            <div
              onPointerDown={(e) => {
                if (isMobile && !(e.target as HTMLElement).closest('button')) {
                  dragControls.start(e);
                }
              }}
              className="relative shrink-0 overflow-x-clip border-b border-zinc-100 px-3.5 pt-2 pb-3.5 sm:px-5 md:px-6 md:pt-5 md:pb-4 dark:border-zinc-800"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-[0.06] dark:opacity-[0.11]"
                style={{
                  background:
                    'linear-gradient(90deg, #0ea5e9 0%, transparent 50%, #f43f5e 100%)',
                }}
              />

              <button
                type="button"
                onClick={onClose}
                aria-label="关闭详情"
                className="absolute top-2 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 sm:top-3.5 sm:right-4 sm:h-9 sm:w-9 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative flex items-center justify-center gap-1.5 px-9 text-xs font-semibold whitespace-nowrap text-zinc-500 sm:gap-2 sm:px-10 dark:text-zinc-400">
                <span className="shrink-0 rounded-lg bg-zinc-900 px-2 py-0.5 font-extrabold text-white sm:px-2.5 dark:bg-zinc-800 dark:text-zinc-100">
                  {match.leagueName}
                </span>
                {match.blockName && (
                  <>
                    <span>·</span>
                    <span className="max-w-[120px] truncate sm:max-w-none">{match.blockName}</span>
                  </>
                )}
                <span>·</span>
                <span className="shrink-0 font-bold">BO{match.bestOf}</span>
              </div>

              <div className="relative mt-2.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:mt-3.5 sm:grid-cols-3">
                <div className="flex min-w-0 flex-col items-center text-center">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 p-2 ring-1 ring-black/10 sm:h-14 sm:w-14 sm:p-2.5 md:h-16 md:w-16 dark:bg-zinc-800 dark:ring-white/10">
                    {match.teamA.logo && (
                      <img
                        src={match.teamA.logo}
                        alt={match.teamA.code}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <span className="mt-1.5 text-sm font-extrabold text-zinc-900 sm:mt-2 sm:text-base dark:text-white">
                    {match.teamA.code}
                  </span>
                  <span className="max-w-full truncate text-[11px] font-medium text-zinc-500 sm:max-w-[140px] sm:text-xs dark:text-zinc-400">
                    {match.teamA.name}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-1">
                  <div className="flex items-center gap-2.5 sm:gap-4">
                    <RollingNumber
                      value={match.teamA.gameWins}
                      className="text-3xl font-black sm:text-5xl"
                    />
                    <span className="text-xl font-light text-zinc-300 sm:text-2xl dark:text-zinc-600">
                      :
                    </span>
                    <RollingNumber
                      value={match.teamB.gameWins}
                      className="text-3xl font-black sm:text-5xl"
                    />
                  </div>
                  <span
                    className={`mt-1 text-[11px] font-bold whitespace-nowrap tabular-nums sm:mt-1.5 sm:text-xs ${
                      match.state === 'inProgress'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {match.statusText}
                  </span>
                </div>

                <div className="flex min-w-0 flex-col items-center text-center">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 p-2 ring-1 ring-black/10 sm:h-14 sm:w-14 sm:p-2.5 md:h-16 md:w-16 dark:bg-zinc-800 dark:ring-white/10">
                    {match.teamB.logo && (
                      <img
                        src={match.teamB.logo}
                        alt={match.teamB.code}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <span className="mt-1.5 text-sm font-extrabold text-zinc-900 sm:mt-2 sm:text-base dark:text-white">
                    {match.teamB.code}
                  </span>
                  <span className="max-w-full truncate text-[11px] font-medium text-zinc-500 sm:max-w-[140px] sm:text-xs dark:text-zinc-400">
                    {match.teamB.name}
                  </span>
                </div>
              </div>

              {/* Game Number Switcher + Sub-View Tabs */}
              <div className="relative mt-3 flex flex-col gap-2 sm:mt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5">
                {(detail?.gamesNav?.length ?? 0) > 0 && (
                  <div className="no-scrollbar flex w-full items-center gap-1 overflow-x-auto rounded-2xl bg-zinc-100 p-1 sm:w-auto dark:bg-zinc-800">
                    {(detail?.gamesNav ?? []).map((g) => {
                      const playable = g.state === 'completed' || g.state === 'inProgress';
                      const active = currentGameNum === g.number;
                      return (
                        <button
                          key={g.gameId}
                          type="button"
                          disabled={!playable}
                          onClick={() => onSelectGameNum(g.number)}
                          className={`relative flex-1 rounded-xl px-2.5 py-1 text-center text-xs font-bold whitespace-nowrap transition-colors sm:flex-none sm:px-3.5 sm:py-1.5 sm:text-[13px] ${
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
                              className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                            />
                          )}
                          <span className="relative z-10">第 {g.number} 局</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid w-full grid-cols-2 rounded-2xl bg-zinc-100 p-1 sm:inline-flex sm:w-auto dark:bg-zinc-800">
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
                        className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-1.5 sm:text-[13px] ${
                          active
                            ? 'text-zinc-900 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {active && (
                          <motion.div
                            layoutId="lol-detail-view-tab"
                            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                            className="absolute inset-0 rounded-xl bg-white shadow-2xs dark:bg-zinc-700"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 md:p-6">
              {loading && !activeGame ? (
                <div className="space-y-3 py-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70"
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
                <div className="space-y-3.5 sm:space-y-4">
                  {/* Blue vs Red Game Header Strip */}
                  <div className="space-y-2 rounded-2xl bg-zinc-100/85 px-3.5 py-2.5 text-xs tabular-nums sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5 sm:space-y-0 sm:px-4 sm:py-3 sm:text-[13px] dark:bg-zinc-800/75">
                    <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-3">
                      <span className="rounded-lg bg-sky-500/15 px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-sky-700 sm:px-2.5 sm:py-1 dark:text-sky-300">
                        蓝色方 · {activeGame.blueTeam.code}
                      </span>
                      <span className="font-extrabold whitespace-nowrap text-zinc-800 dark:text-zinc-100">
                        {activeGame.blueTeam.totalKills} 击杀 ·{' '}
                        {formatGoldK(activeGame.blueTeam.totalGold)}
                      </span>
                    </div>

                    <div className="border-y border-zinc-200/70 py-1 text-center text-[11px] font-bold text-zinc-500 sm:border-y-0 sm:py-0 sm:text-xs dark:border-zinc-700/70 dark:text-zinc-400">
                      游戏时长 {activeGame.durationText}
                      {activeGame.patchVersion ? ` · 版本 v${activeGame.patchVersion}` : ''}
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:justify-end sm:gap-3">
                      <span className="font-extrabold whitespace-nowrap text-zinc-800 dark:text-zinc-100">
                        {formatGoldK(activeGame.redTeam.totalGold)} ·{' '}
                        {activeGame.redTeam.totalKills} 击杀
                      </span>
                      <span className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-rose-700 sm:px-2.5 sm:py-1 dark:text-rose-300">
                        红色方 · {activeGame.redTeam.code}
                      </span>
                    </div>
                  </div>

                  {tab === 'lanes' ? (
                    <div className="space-y-3">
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

                      <div className="space-y-3.5 rounded-2xl border border-zinc-200/80 bg-white p-4.5 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5 text-xs font-extrabold whitespace-nowrap text-zinc-500 sm:text-[13px] dark:border-zinc-800">
                          <span className="text-sky-600 dark:text-sky-400">
                            {activeGame.blueTeam.code}（蓝方）
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-zinc-500 sm:gap-1.5 dark:text-zinc-400">
                            <Shield className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                            资源控制对比
                          </span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {activeGame.redTeam.code}（红方）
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
                            <div key={row.label} className="space-y-1.5">
                              <div className="flex justify-between text-[13px] tabular-nums sm:text-sm">
                                <span className="font-extrabold text-zinc-900 dark:text-white">
                                  {row.bDisp}
                                </span>
                                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                                  {row.label}
                                </span>
                                <span className="font-extrabold text-zinc-900 dark:text-white">
                                  {row.rDisp}
                                </span>
                              </div>
                              <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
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
