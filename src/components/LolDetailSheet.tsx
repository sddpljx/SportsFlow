import { useEffect, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Activity,
  Award,
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Hexagon,
  Layers,
  PlayCircle,
  Share2,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import type {
  LolGoldDiffPoint,
  LolMatchCardData,
  LolMatchDetailResponse,
  LolPlayerGameStats,
  LolPlayerItem,
  LolPlayerSeed,
  LolRole,
  LolSingleGameSummary,
  LolTeamHubSeed,
  LolTeamSide,
} from '../types/lol';
import { RollingNumber } from './RollingNumber';
import { ExcitementBadge } from './GameCard';
import { LolRoleBadge } from './PositionBadge';
import { LolPlayerRadar } from './LolPlayerRadar';
import { LolPregamePreview } from './LolPregamePreview';

export type LolDetailTab = 'pregame' | 'lanes' | 'radar' | 'gold' | 'draft';

interface LolDetailSheetProps {
  seedMatch: LolMatchCardData | null;
  detail: LolMatchDetailResponse | null;
  loading: boolean;
  error: string | null;
  noSpoiler?: boolean;
  selectedGameNum: number | undefined;
  onSelectGameNum: (num: number) => void;
  onSelectMatchId?: (matchId: string) => void;
  onInspectTeam?: (seed: LolTeamHubSeed) => void;
  onInspectPlayer?: (seed: LolPlayerSeed) => void;
  onShareLink?: () => void;
  copiedShare?: boolean;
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

function summarizeSkillPriority(abilities?: ('Q' | 'W' | 'E' | 'R')[]): string | null {
  if (!abilities || abilities.length < 7) return null;
  const firstMaxOrder: ('Q' | 'W' | 'E')[] = [];
  const counts: Record<'Q' | 'W' | 'E', number> = { Q: 0, W: 0, E: 0 };
  for (const ab of abilities) {
    if (ab === 'R') continue;
    counts[ab] += 1;
    if (counts[ab] >= 5 && !firstMaxOrder.includes(ab)) {
      firstMaxOrder.push(ab);
    }
  }
  const remaining = (['Q', 'W', 'E'] as const)
    .filter((k) => !firstMaxOrder.includes(k))
    .sort((a, b) => counts[b] - counts[a]);
  const ranked = [...firstMaxOrder, ...remaining];
  if (ranked.length < 2) return null;
  return `主${ranked[0]}副${ranked[1]}`;
}

const DRAGON_BADGE_META: Record<
  string,
  { labelCn: string; shortCn: string; cls: string; dotCls: string }
> = {
  infernal: {
    labelCn: '炼狱火龙',
    shortCn: '火龙',
    cls: 'bg-orange-500/14 text-orange-700 ring-1 ring-orange-500/30 dark:bg-orange-400/16 dark:text-orange-300',
    dotCls: 'bg-orange-500',
  },
  mountain: {
    labelCn: '山脉土龙',
    shortCn: '土龙',
    cls: 'bg-amber-600/14 text-amber-800 ring-1 ring-amber-600/30 dark:bg-amber-500/16 dark:text-amber-300',
    dotCls: 'bg-amber-600',
  },
  ocean: {
    labelCn: '海洋水龙',
    shortCn: '水龙',
    cls: 'bg-teal-500/14 text-teal-700 ring-1 ring-teal-500/30 dark:bg-teal-400/16 dark:text-teal-300',
    dotCls: 'bg-teal-500',
  },
  cloud: {
    labelCn: '云端风龙',
    shortCn: '风龙',
    cls: 'bg-sky-500/14 text-sky-700 ring-1 ring-sky-500/30 dark:bg-sky-400/16 dark:text-sky-300',
    dotCls: 'bg-sky-400',
  },
  hextech: {
    labelCn: '海克斯亚龙',
    shortCn: '海克斯',
    cls: 'bg-indigo-500/14 text-indigo-700 ring-1 ring-indigo-500/30 dark:bg-indigo-400/16 dark:text-indigo-300',
    dotCls: 'bg-indigo-500',
  },
  chemtech: {
    labelCn: '炼金科技亚龙',
    shortCn: '炼金',
    cls: 'bg-lime-500/14 text-lime-700 ring-1 ring-lime-500/30 dark:bg-lime-400/16 dark:text-lime-300',
    dotCls: 'bg-lime-500',
  },
  elder: {
    labelCn: '远古巨龙',
    shortCn: '远古龙',
    cls: 'bg-purple-500/18 text-purple-700 ring-1 ring-purple-500/40 dark:bg-purple-400/20 dark:text-purple-200',
    dotCls: 'bg-purple-500',
  },
};

function DragonSoulPills({
  dragons,
  align = 'left',
}: {
  dragons: string[];
  align?: 'left' | 'right';
}) {
  if (!dragons || dragons.length === 0) {
    return (
      <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
        暂未控龙
      </span>
    );
  }
  const elementalCount = dragons.filter((d) => d !== 'elder').length;
  const hasSoul = elementalCount >= 4;

  return (
    <div
      className={`flex flex-wrap items-center gap-1 ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
    >
      {dragons.map((raw, idx) => {
        const key = String(raw || '').toLowerCase();
        const meta = DRAGON_BADGE_META[key] || {
          labelCn: raw || '元素亚龙',
          shortCn: '亚龙',
          cls: 'bg-zinc-200/70 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
          dotCls: 'bg-zinc-400',
        };
        return (
          <span
            key={`${key}-${idx}`}
            title={`第 ${idx + 1} 条 · ${meta.labelCn}`}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${meta.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dotCls}`} />
            <span>{meta.shortCn}</span>
          </span>
        );
      })}
      {hasSoul && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-700 ring-1 ring-amber-500/35 dark:text-amber-300">
          <Flame className="h-3 w-3 text-amber-500" />
          <span>龙魂</span>
        </span>
      )}
    </div>
  );
}

function ItemRow({
  items,
  align = 'left',
}: {
  items: LolPlayerItem[];
  align?: 'left' | 'right';
}) {
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const slots = Array.from({ length: 6 }).map((_, idx) => items[idx] ?? null);

  return (
    <div
      className={`relative flex items-center gap-1 ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
      onMouseLeave={() => setActiveSlot(null)}
    >
      {slots.map((it, idx) =>
        it ? (
          <div
            key={`${it.id}-${idx}`}
            className="relative"
            onMouseEnter={() => setActiveSlot(idx)}
            onClick={(e) => {
              e.stopPropagation();
              setActiveSlot((prev) => (prev === idx ? null : idx));
            }}
          >
            <img
              src={it.iconUrl}
              alt={it.nameCn || ''}
              title={
                it.nameCn
                  ? `${it.nameCn}${it.totalGold ? ` (${it.totalGold}G)` : ''}${
                      it.descCn ? ` · ${it.descCn}` : ''
                    }`
                  : undefined
              }
              loading="lazy"
              className="h-6 w-6 cursor-help rounded-lg border border-zinc-200/60 bg-zinc-900 object-cover transition hover:scale-105 hover:ring-2 hover:ring-amber-400/60 sm:h-7 sm:w-7 dark:border-zinc-700"
            />
            {activeSlot === idx && it.nameCn && (
              <div
                className={`pointer-events-none absolute bottom-full z-30 mb-1.5 w-max max-w-[200px] rounded-xl border border-zinc-700/80 bg-zinc-900/96 px-2.5 py-1.5 text-left text-[11px] text-zinc-100 shadow-xl backdrop-blur-md ${
                  align === 'right' ? 'right-0' : 'left-0'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-extrabold text-white">
                  <span className="truncate">{it.nameCn}</span>
                  {it.totalGold ? (
                    <span className="shrink-0 text-amber-400 tabular-nums">
                      {it.totalGold}G
                    </span>
                  ) : null}
                </div>
                {it.descCn && (
                  <div className="mt-0.5 line-clamp-2 leading-snug text-zinc-300">
                    {it.descCn}
                  </div>
                )}
              </div>
            )}
          </div>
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
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length < 2) return null;

  const width = 600;
  const height = 168;
  const padY = 20;
  const midY = height / 2;
  const maxAbs = Math.max(3000, ...series.map((p) => Math.abs(p.goldDiff)));

  const coords = series.map((pt, i) => {
    const x = (i / (series.length - 1)) * width;
    const norm = pt.goldDiff / maxAbs;
    const y = midY - norm * (midY - padY);
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${midY} L 0 ${midY} Z`;

  const active =
    hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];
  const blueAhead = active.goldDiff >= 0;
  const swingNodes = coords
    .map((c, idx) => ({ ...c, idx }))
    .filter((c) => Boolean(c.eventNote));

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4.5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <div className="flex items-center gap-2">
          <span className="font-bold text-zinc-800 dark:text-zinc-100">
            团队经济差高精度曲线
          </span>
          <span className="rounded-md bg-zinc-200/75 px-1.5 py-0.5 text-[11px] font-semibold text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
            {series.length} 采样帧
          </span>
        </div>

        <div className="flex items-center gap-2">
          {active.eventNote && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                active.eventSide === 'red'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
              }`}
            >
              {active.eventNote}
            </span>
          )}
          <span
            className={`font-extrabold tabular-nums ${
              blueAhead
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {active.minuteLabel} ·{' '}
            {blueAhead
              ? `${blueCode} +${formatGoldK(active.goldDiff)}`
              : `${redCode} +${formatGoldK(Math.abs(active.goldDiff))}`}
          </span>
        </div>
      </div>

      <div className="pointer-events-none flex justify-between text-xs font-semibold text-sky-600/85 dark:text-sky-400/85">
        <span>↑ 蓝色方 {blueCode} 经济领先</span>
        <span className="tabular-nums">+{formatGoldK(maxAbs)}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-42 w-full touch-none overflow-visible"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setHoverIdx(Math.round(ratio * (coords.length - 1)));
        }}
        onTouchMove={(e) => {
          if (!e.touches[0]) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(
            0,
            Math.min(1, (e.touches[0].clientX - rect.left) / rect.width)
          );
          setHoverIdx(Math.round(ratio * (coords.length - 1)));
        }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <clipPath id={`${gradId}-top`}>
            <rect x={0} y={0} width={width} height={midY} />
          </clipPath>
          <clipPath id={`${gradId}-bot`}>
            <rect x={0} y={midY} width={width} height={midY} />
          </clipPath>
          <linearGradient id={`${gradId}-blue`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id={`${gradId}-red`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.02} />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.28} />
          </linearGradient>
        </defs>

        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="currentColor"
          strokeDasharray="4 4"
          className="text-zinc-300 dark:text-zinc-700"
        />

        <path
          d={areaPath}
          fill={`url(#${gradId}-blue)`}
          clipPath={`url(#${gradId}-top)`}
        />
        <path
          d={areaPath}
          fill={`url(#${gradId}-red)`}
          clipPath={`url(#${gradId}-bot)`}
        />

        <motion.path
          d={linePath}
          fill="none"
          stroke={blueAhead ? '#0ea5e9' : '#f43f5e'}
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        />

        {hoverIdx !== null && (
          <line
            x1={active.x}
            y1={8}
            x2={active.x}
            y2={height - 8}
            stroke="currentColor"
            strokeWidth={1}
            className="text-zinc-400/60 dark:text-zinc-500/60"
          />
        )}

        {swingNodes.map((node) => (
          <g
            key={`swing-${node.idx}`}
            className="cursor-pointer"
            onClick={() => setHoverIdx(node.idx)}
          >
            <circle
              cx={node.x}
              cy={node.y}
              r={6.5}
              fill={node.eventSide === 'red' ? '#f43f5e' : '#0ea5e9'}
              fillOpacity={0.22}
            />
            <circle
              cx={node.x}
              cy={node.y}
              r={3.5}
              fill={node.eventSide === 'red' ? '#f43f5e' : '#0ea5e9'}
              className="stroke-white stroke-1 dark:stroke-zinc-900"
            />
          </g>
        ))}

        <circle
          cx={active.x}
          cy={active.y}
          r={5.2}
          fill={blueAhead ? '#0ea5e9' : '#f43f5e'}
          className="stroke-white stroke-2 dark:stroke-zinc-900"
        />
      </svg>

      <div className="pointer-events-none flex justify-between text-xs font-semibold text-rose-600/85 dark:text-rose-400/85">
        <span>↓ 红色方 {redCode} 经济领先</span>
        <span className="tabular-nums">
          {coords[0].minuteLabel} → {coords[coords.length - 1].minuteLabel}
        </span>
      </div>

      {swingNodes.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-400">
            <Sparkles className="h-3 w-3 text-amber-500" />
            关键节点：
          </span>
          {swingNodes.map((sn) => (
            <button
              key={`chip-${sn.idx}`}
              type="button"
              onMouseEnter={() => setHoverIdx(sn.idx)}
              onClick={() => setHoverIdx(sn.idx)}
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition tabular-nums ${
                hoverIdx === sn.idx
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : sn.eventSide === 'red'
                  ? 'bg-rose-500/12 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300'
                  : 'bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 dark:text-sky-300'
              }`}
            >
              {sn.minuteLabel} {sn.eventNote}
            </button>
          ))}
        </div>
      )}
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
      className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-zinc-900 ring-2 sm:h-11 sm:w-11 ${ringCls}`}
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

function PlayerDeepBuildCard({
  p,
  sideColorCls,
}: {
  p: LolPlayerGameStats;
  sideColorCls: string;
}) {
  const skillSummary = summarizeSkillPriority(p.abilities);
  const skillCls: Record<'Q' | 'W' | 'E' | 'R', string> = {
    Q: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    W: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    E: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    R: 'bg-rose-500 text-white font-black shadow-2xs',
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-zinc-200/75 bg-zinc-50/90 p-3 dark:border-zinc-800 dark:bg-zinc-800/45">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-extrabold ${sideColorCls}`}>
            {p.displayName} · {p.championNameCn}
          </span>
          {skillSummary && (
            <span className="rounded-md bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-extrabold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
              {skillSummary}
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
          眼位 {p.wardsPlaced}插 / {p.wardsDestroyed}排
        </span>
      </div>

      {/* Runes Strip */}
      {p.runes && (
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            title={
              p.runes.keystoneDescCn
                ? `${p.runes.keystoneNameCn}：${p.runes.keystoneDescCn}`
                : p.runes.keystoneNameCn
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2 py-1 text-[11px] font-bold text-amber-300 dark:bg-zinc-950"
          >
            {p.runes.keystoneIcon && (
              <img
                src={p.runes.keystoneIcon}
                alt={p.runes.keystoneNameCn}
                className="h-4 w-4 object-contain"
              />
            )}
            <span>{p.runes.keystoneNameCn}</span>
          </div>

          {p.runes.subStyleNameCn && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-200/75 px-2 py-1 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {p.runes.subStyleIcon && (
                <img
                  src={p.runes.subStyleIcon}
                  alt={p.runes.subStyleNameCn}
                  className="h-3.5 w-3.5 object-contain"
                />
              )}
              <span>副系·{p.runes.subStyleNameCn}</span>
            </span>
          )}

          <div className="flex items-center gap-1">
            {p.runes.perks.slice(1, 6).map((rk) => (
              <img
                key={rk.id}
                src={rk.iconUrl}
                alt={rk.nameCn}
                title={rk.descCn ? `${rk.nameCn}：${rk.descCn}` : rk.nameCn}
                className="h-5 w-5 cursor-help rounded-full bg-zinc-900 p-0.5 ring-1 ring-zinc-300/60 dark:ring-zinc-700"
              />
            ))}
          </div>
        </div>
      )}

      {/* 1-18 Skill Leveling Order */}
      {p.abilities && p.abilities.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] font-semibold text-zinc-400">
            1–{p.abilities.length} 级技能加点路径
          </div>
          <div className="grid grid-cols-9 gap-1 sm:grid-cols-18">
            {p.abilities.map((ab, i) => (
              <div
                key={i}
                title={`Lv.${i + 1} 点 ${ab}`}
                className={`flex h-5 items-center justify-center rounded-md text-[10px] font-bold tabular-nums ${skillCls[ab]}`}
              >
                {ab}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Combat Stats */}
      {p.combatStats && (
        <div className="grid grid-cols-4 gap-1.5 border-t border-zinc-200/65 pt-2 text-center text-[11px] tabular-nums dark:border-zinc-700/65">
          <div>
            <span className="text-zinc-400">攻击/法强 </span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200">
              {p.combatStats.attackDamage}/{p.combatStats.abilityPower}
            </span>
          </div>
          <div>
            <span className="text-zinc-400">护甲/魔抗 </span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200">
              {p.combatStats.armor}/{p.combatStats.magicResistance}
            </span>
          </div>
          <div>
            <span className="text-zinc-400">分均经济 </span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200">
              {p.gpm}/m
            </span>
          </div>
          <div>
            <span className="text-zinc-400">分均补刀 </span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200">
              {p.cspm.toFixed(1)}/m
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function LaneMatchupRow({
  blueP,
  redP,
  blueTeam,
  redTeam,
  onJumpRadar,
  onInspectPlayer,
}: {
  blueP: LolPlayerGameStats;
  redP: LolPlayerGameStats;
  blueTeam: { code: string; name: string; logo: string };
  redTeam: { code: string; name: string; logo: string };
  onJumpRadar: (role: LolRole) => void;
  onInspectPlayer?: (seed: LolPlayerSeed) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const diff = blueP.totalGold - redP.totalGold;
  const diffAbs = Math.abs(diff);
  const diffText = diffAbs < 100 ? '均势' : `+${(diffAbs / 1000).toFixed(1)}k`;
  const totalLaneGold = Math.max(1, blueP.totalGold + redP.totalGold);
  const blueShare = Math.round((blueP.totalGold / totalLaneGold) * 100);

  const gd15 = blueP.goldDiffAt15;
  const has15 = typeof gd15 === 'number';
  const hasDeepBuild = Boolean(
    blueP.runes || redP.runes || blueP.abilities?.length || redP.abilities?.length
  );

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white px-3 py-2.5 transition-colors hover:border-zinc-300/90 sm:px-3.5 sm:py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_134px_1fr] md:items-center md:gap-3.5">
        {/* Blue Player */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="relative shrink-0">
              <ChampionPortrait
                src={blueP.championAvatar}
                nameCn={blueP.championNameCn}
                ringCls="ring-sky-500/45"
              />
              {blueP.runes?.keystoneIcon && (
                <img
                  src={blueP.runes.keystoneIcon}
                  alt={blueP.runes.keystoneNameCn}
                  title={`基石符文：${blueP.runes.keystoneNameCn}`}
                  className="absolute -top-1 -left-1 h-5 w-5 rounded-full bg-zinc-950 p-0.5 ring-1 ring-white/25"
                />
              )}
              <span className="absolute -right-1 -bottom-1 rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums ring-1 ring-white/20">
                Lv.{blueP.level}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onInspectPlayer?.({
                      playerId: blueP.esportsPlayerId,
                      displayName: blueP.displayName,
                      teamCode: blueTeam.code,
                      teamName: blueTeam.name,
                      teamLogo: blueTeam.logo,
                      role: blueP.role,
                      roleCn: blueP.roleCn,
                      headshot: blueP.playerHeadshot,
                    })
                  }
                  className="truncate text-sm font-extrabold text-zinc-900 hover:text-sky-600 hover:underline sm:text-[15px] dark:text-white dark:hover:text-sky-400"
                >
                  {blueP.displayName}
                </button>
                <span className="truncate rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {blueP.championNameCn}
                </span>
                <span className="rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-extrabold text-sky-700 tabular-nums dark:text-sky-300">
                  {blueP.rating.toFixed(1)}
                </span>
                {blueP.isMvp && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/18 px-1.5 py-0.5 text-[10px] font-black text-amber-700 ring-1 ring-amber-500/35 dark:text-amber-300">
                    <Award className="h-2.5 w-2.5" />
                    MVP
                  </span>
                )}
                {blueP.isSvp && !blueP.isMvp && (
                  <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-black text-violet-700 ring-1 ring-violet-500/30 dark:text-violet-300">
                    SVP
                  </span>
                )}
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

        {/* Center Role Emblem, Final + @15min Gold Duel & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-dashed border-zinc-100 py-1.5 md:flex-col md:justify-center md:gap-1.5 md:border-y-0 md:py-0 dark:border-zinc-800">
          <LolRoleBadge role={blueP.role} roleCn={blueP.roleCn} compact />

          <div className="flex items-center gap-1.5 md:w-full md:flex-col md:gap-1">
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

            {has15 && (
              <span
                title={`15分钟对位补刀差：${
                  (blueP.csDiffAt15 ?? 0) >= 0
                    ? `蓝 +${blueP.csDiffAt15 ?? 0}刀`
                    : `红 +${Math.abs(blueP.csDiffAt15 ?? 0)}刀`
                }`}
                className="text-[10.5px] font-bold text-zinc-400 tabular-nums whitespace-nowrap dark:text-zinc-500"
              >
                15&apos;{' '}
                {Math.abs(gd15!) < 100
                  ? '均势'
                  : gd15! > 0
                  ? `蓝+${gd15}G`
                  : `红+${Math.abs(gd15!)}G`}
              </span>
            )}

            <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100 md:flex dark:bg-zinc-800">
              <div style={{ width: `${blueShare}%` }} className="h-full bg-sky-500" />
              <div
                style={{ width: `${100 - blueShare}%` }}
                className="h-full bg-rose-500"
              />
            </div>

            <div className="flex items-center gap-1 pt-0.5">
              <button
                type="button"
                onClick={() => onJumpRadar(blueP.role)}
                title="查看该分路选手六边形对位图"
                className="inline-flex items-center gap-0.5 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10.5px] font-bold text-zinc-600 transition hover:bg-zinc-900 hover:text-white dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-100 dark:hover:text-zinc-950"
              >
                <Hexagon className="h-2.5 w-2.5" />
                <span>六维</span>
              </button>
              {hasDeepBuild && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold transition ${
                    expanded
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  <span>符文</span>
                  <ChevronDown
                    className={`h-2.5 w-2.5 transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              )}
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
              {redP.runes?.keystoneIcon && (
                <img
                  src={redP.runes.keystoneIcon}
                  alt={redP.runes.keystoneNameCn}
                  title={`基石符文：${redP.runes.keystoneNameCn}`}
                  className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-zinc-950 p-0.5 ring-1 ring-white/25"
                />
              )}
              <span className="absolute -bottom-1 -left-1 rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums ring-1 ring-white/20">
                Lv.{redP.level}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                {redP.isMvp && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/18 px-1.5 py-0.5 text-[10px] font-black text-amber-700 ring-1 ring-amber-500/35 dark:text-amber-300">
                    <Award className="h-2.5 w-2.5" />
                    MVP
                  </span>
                )}
                {redP.isSvp && !redP.isMvp && (
                  <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-black text-violet-700 ring-1 ring-violet-500/30 dark:text-violet-300">
                    SVP
                  </span>
                )}
                <span className="rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-extrabold text-rose-600 tabular-nums dark:text-rose-300">
                  {redP.rating.toFixed(1)}
                </span>
                <span className="truncate rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {redP.championNameCn}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onInspectPlayer?.({
                      playerId: redP.esportsPlayerId,
                      displayName: redP.displayName,
                      teamCode: redTeam.code,
                      teamName: redTeam.name,
                      teamLogo: redTeam.logo,
                      role: redP.role,
                      roleCn: redP.roleCn,
                      headshot: redP.playerHeadshot,
                    })
                  }
                  className="truncate text-sm font-extrabold text-zinc-900 hover:text-rose-600 hover:underline sm:text-[15px] dark:text-white dark:hover:text-rose-400"
                >
                  {redP.displayName}
                </button>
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

      {/* Expandable Runes + 1-18 Skill Order + Combat Stats Drawer */}
      <AnimatePresence initial={false}>
        {expanded && hasDeepBuild && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-zinc-100 pt-3 md:grid-cols-2 dark:border-zinc-800">
              <PlayerDeepBuildCard
                p={blueP}
                sideColorCls="text-sky-600 dark:text-sky-400"
              />
              <PlayerDeepBuildCard
                p={redP}
                sideColorCls="text-rose-600 dark:text-rose-400"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SeriesFearlessDraftView({
  seriesGames,
  teamA,
  teamB,
  currentGameNum,
  isSpoilerLocked,
  onSelectGameNum,
  onRevealAll,
}: {
  seriesGames: LolSingleGameSummary[];
  teamA: LolTeamSide;
  teamB: LolTeamSide;
  currentGameNum: number;
  isSpoilerLocked: boolean;
  onSelectGameNum: (num: number) => void;
  onRevealAll: () => void;
}) {
  const visibleGames = useMemo(() => {
    const sorted = [...seriesGames].sort((a, b) => a.gameNumber - b.gameNumber);
    if (isSpoilerLocked) {
      return sorted.filter((g) => g.gameNumber <= currentGameNum);
    }
    return sorted;
  }, [seriesGames, isSpoilerLocked, currentGameNum]);

  if (visibleGames.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-zinc-400">
        暂无系列赛英雄选用记录
      </div>
    );
  }

  const collectConsumedPool = (team: LolTeamSide) => {
    const items: Array<{
      gameNumber: number;
      championId: string;
      championNameCn: string;
      championAvatar: string;
      playerName: string;
      roleCn: string;
      won: boolean;
      completed: boolean;
    }> = [];

    for (const g of visibleGames) {
      const isBlue =
        g.blueTeam.id === team.id ||
        g.blueTeam.code.toUpperCase() === team.code.toUpperCase();
      const isRed =
        g.redTeam.id === team.id ||
        g.redTeam.code.toUpperCase() === team.code.toUpperCase();
      if (!isBlue && !isRed) continue;
      const side: 'blue' | 'red' = isBlue ? 'blue' : 'red';
      const roster = isBlue ? g.blueTeam.players : g.redTeam.players;
      for (const p of roster) {
        items.push({
          gameNumber: g.gameNumber,
          championId: p.championId,
          championNameCn: p.championNameCn,
          championAvatar: p.championAvatar,
          playerName: p.displayName,
          roleCn: p.roleCn,
          won: g.winnerSide === side,
          completed: g.state === 'completed',
        });
      }
    }
    return items;
  };

  const poolA = collectConsumedPool(teamA);
  const poolB = collectConsumedPool(teamB);

  return (
    <div className="space-y-4">
      {isSpoilerLocked && seriesGames.length > visibleGames.length && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-500/25 bg-violet-500/[0.06] px-3.5 py-2.5 text-xs text-violet-700 dark:text-violet-300">
          <span>
            防剧透已锁定：当前仅展示前 {currentGameNum} 局已选用英雄池，避免剧透后续局数
          </span>
          <button
            type="button"
            onClick={onRevealAll}
            className="font-extrabold underline hover:opacity-80"
          >
            揭晓全系列赛 BP
          </button>
        </div>
      )}

      {/* Fearless Consumed Champion Pools */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[
          { team: teamA, pool: poolA, accent: 'ring-sky-500/40' },
          { team: teamB, pool: poolB, accent: 'ring-rose-500/40' },
        ].map(({ team, pool, accent }) => (
          <div
            key={team.code}
            className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {team.logo && (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 p-1">
                    <img
                      src={team.logo}
                      alt={team.code}
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
                <span className="text-sm font-extrabold text-zinc-900 dark:text-white">
                  {team.code} 已消耗英雄池
                </span>
              </div>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-bold text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
                共 {pool.length} 英雄
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {pool.map((item, idx) => (
                <div
                  key={`${item.championId}-${idx}`}
                  title={`第${item.gameNumber}局 · ${item.roleCn} ${item.playerName} (${item.championNameCn})`}
                  className="flex flex-col items-center text-center"
                >
                  <div className="relative">
                    <img
                      src={item.championAvatar}
                      alt={item.championNameCn}
                      loading="lazy"
                      className={`h-10 w-10 rounded-xl bg-zinc-900 object-cover ring-2 ${
                        item.completed
                          ? item.won
                            ? 'ring-emerald-500/65'
                            : 'opacity-75 ring-zinc-300 dark:ring-zinc-700'
                          : accent
                      }`}
                    />
                    <span className="absolute -top-1 -left-1 rounded-sm bg-zinc-900/90 px-1 text-[9px] font-extrabold text-white tabular-nums">
                      G{item.gameNumber}
                    </span>
                  </div>
                  <span className="mt-1 max-w-full truncate text-[10.5px] font-bold text-zinc-700 dark:text-zinc-300">
                    {item.championNameCn}
                  </span>
                  <span className="max-w-full truncate text-[9.5px] text-zinc-400">
                    {item.playerName}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Per-Game Draft & Side Selection Cards */}
      <div className="space-y-2.5">
        <div className="px-1 text-xs font-extrabold text-zinc-600 dark:text-zinc-300">
          逐局阵容选边与 MVP 复盘（点击可切换至对应小局）
        </div>

        {visibleGames.map((g) => {
          const allPlayers = [...g.blueTeam.players, ...g.redTeam.players];
          const mvpPlayer = allPlayers.find((p) => p.isMvp);
          const isCurrent = g.gameNumber === currentGameNum;

          return (
            <div
              key={g.gameId}
              onClick={() => onSelectGameNum(g.gameNumber)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectGameNum(g.gameNumber);
                }
              }}
              className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                isCurrent
                  ? 'border-zinc-900/40 bg-zinc-50/90 shadow-xs dark:border-zinc-500/50 dark:bg-zinc-800/60'
                  : 'border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900'
              }`}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-zinc-900 px-2 py-0.5 font-extrabold text-white tabular-nums dark:bg-zinc-100 dark:text-zinc-950">
                    第 {g.gameNumber} 局
                  </span>
                  <span className="font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
                    {g.durationText}
                  </span>
                  {g.state === 'completed' && g.winnerSide && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        g.winnerSide === 'blue'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      }`}
                    >
                      {g.winnerSide === 'blue' ? g.blueTeam.code : g.redTeam.code} 获胜
                    </span>
                  )}
                </div>

                {mvpPlayer && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                    <Award className="h-3 w-3" />
                    <span>
                      MVP {mvpPlayer.displayName} ({mvpPlayer.championNameCn}{' '}
                      {mvpPlayer.rating.toFixed(1)})
                    </span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="flex items-center justify-between gap-2 sm:justify-start">
                  <span className="w-12 shrink-0 text-xs font-extrabold text-sky-600 dark:text-sky-400">
                    蓝·{g.blueTeam.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {g.blueTeam.players.map((p) => (
                      <img
                        key={p.participantId}
                        src={p.championAvatar}
                        alt={p.championNameCn}
                        title={`${p.roleCn} ${p.displayName} · ${p.championNameCn} (${p.kills}/${p.deaths}/${p.assists})`}
                        className="h-8 w-8 rounded-lg bg-zinc-900 object-cover ring-1 ring-sky-500/40"
                      />
                    ))}
                  </div>
                </div>

                <div className="text-center text-xs font-black text-zinc-400 tabular-nums">
                  {g.blueTeam.totalKills} : {g.redTeam.totalKills}
                </div>

                <div className="flex items-center justify-between gap-2 sm:flex-row-reverse sm:justify-start">
                  <span className="w-12 shrink-0 text-right text-xs font-extrabold text-rose-600 dark:text-rose-400">
                    红·{g.redTeam.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {g.redTeam.players.map((p) => (
                      <img
                        key={p.participantId}
                        src={p.championAvatar}
                        alt={p.championNameCn}
                        title={`${p.roleCn} ${p.displayName} · ${p.championNameCn} (${p.kills}/${p.deaths}/${p.assists})`}
                        className="h-8 w-8 rounded-lg bg-zinc-900 object-cover ring-1 ring-rose-500/40"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LolDetailSheet({
  seedMatch,
  detail,
  loading,
  error,
  noSpoiler = false,
  selectedGameNum,
  onSelectGameNum,
  onSelectMatchId,
  onInspectTeam,
  onInspectPlayer,
  onShareLink,
  copiedShare = false,
  onClose,
}: LolDetailSheetProps) {
  const isMobile = useIsMobile();
  const dragControls = useDragControls();
  const [tab, setTab] = useState<LolDetailTab>(() =>
    seedMatch?.state === 'unstarted' ? 'pregame' : 'lanes'
  );
  const [radarFocusRole, setRadarFocusRole] = useState<LolRole | null>(null);
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);

  const match = detail?.match ?? seedMatch;
  const activeGame = detail?.activeGame ?? null;
  const seriesGames = detail?.seriesGames ?? (activeGame ? [activeGame] : []);
  const currentGameNum = selectedGameNum ?? detail?.activeGameNumber ?? 1;
  const isSpoilerLocked = Boolean(
    noSpoiler &&
      !spoilerRevealed &&
      match &&
      (match.state === 'completed' || match.state === 'inProgress')
  );

  useEffect(() => {
    if (seedMatch?.id) {
      setTab(seedMatch.state === 'unstarted' ? 'pregame' : 'lanes');
      setRadarFocusRole(null);
      setSpoilerRevealed(false);
    }
  }, [seedMatch?.id, seedMatch?.state === 'unstarted']);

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

  const currentNavItem = detail?.gamesNav?.find((g) => g.number === currentGameNum);
  const totalSlots = Math.max(match?.bestOf || 3, detail?.gamesNav?.length || 0);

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

            {/* Compact Broadcast Series Header */}
            <div
              onPointerDown={(e) => {
                if (isMobile && !(e.target as HTMLElement).closest('button')) {
                  dragControls.start(e);
                }
              }}
              className="relative shrink-0 overflow-x-clip border-b border-zinc-100 px-3.5 pt-2 pb-2.5 sm:px-5 md:px-5 md:pt-3 md:pb-2.5 dark:border-zinc-800"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.055] dark:opacity-[0.11]"
                style={{
                  background:
                    'linear-gradient(90deg, #0ea5e9 0%, transparent 50%, #f43f5e 100%)',
                }}
              />

              {/* Mobile Top Meta + Actions Row */}
              <div className="relative flex items-center justify-between gap-2 md:hidden">
                <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  <span className="shrink-0 rounded-md bg-zinc-900 px-1.5 py-0.5 font-extrabold text-white dark:bg-zinc-800 dark:text-zinc-100">
                    {match.leagueName}
                  </span>
                  <span className="shrink-0 font-bold">BO{match.bestOf}</span>
                  <span>·</span>
                  <span
                    className={`truncate font-bold tabular-nums ${
                      isSpoilerLocked
                        ? 'text-violet-600 dark:text-violet-300'
                        : match.state === 'inProgress'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {isSpoilerLocked ? '防剧透中' : match.statusText}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {onShareLink && (
                    <button
                      type="button"
                      onClick={onShareLink}
                      title="复制本场对局链接"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                    >
                      {copiedShare ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Share2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}

                  {noSpoiler && (match.state === 'completed' || match.state === 'inProgress') && (
                    <button
                      type="button"
                      onClick={() => setSpoilerRevealed((v) => !v)}
                      className={`inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold transition ${
                        isSpoilerLocked
                          ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {isSpoilerLocked ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="关闭详情"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Single-Line Broadcast Scoreboard Bar (Desktop 3-col: Meta | Matchup | Actions) */}
              <div className="relative mt-1.5 md:mt-0 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-3">
                {/* Desktop Left: League + Stage + BO + Status */}
                <div className="hidden min-w-0 items-center gap-1.5 text-xs font-semibold text-zinc-500 md:flex dark:text-zinc-400">
                  <span className="shrink-0 rounded-lg bg-zinc-900 px-2 py-0.5 font-extrabold text-white dark:bg-zinc-800 dark:text-zinc-100">
                    {match.leagueName}
                  </span>
                  {match.blockName && (
                    <span className="max-w-[96px] truncate lg:max-w-[140px]">
                      {match.blockName}
                    </span>
                  )}
                  <span className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    BO{match.bestOf}
                  </span>
                  {match.excitement && (
                    <ExcitementBadge excitement={match.excitement} compact />
                  )}
                  <span
                    className={`shrink-0 text-[11px] font-bold tabular-nums ${
                      isSpoilerLocked
                        ? 'text-violet-600 dark:text-violet-300'
                        : match.state === 'inProgress'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {isSpoilerLocked ? '局数已藏' : match.statusText}
                  </span>
                </div>

                {/* Center Horizontal Matchup: [Team A + Logo]  1 : 3  [Logo + Team B] */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 sm:gap-4 md:flex md:justify-center">
                  {/* Team A */}
                  <button
                    type="button"
                    disabled={!onInspectTeam || match.teamA.code === 'TBD'}
                    onClick={() =>
                      onInspectTeam?.({
                        code: match.teamA.code,
                        id: match.teamA.id,
                        name: match.teamA.name,
                        logo: match.teamA.logo,
                      })
                    }
                    className="group flex min-w-0 items-center justify-end gap-2.5 text-right disabled:cursor-default"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold leading-tight text-zinc-900 group-hover:underline sm:text-base dark:text-white">
                        {match.teamA.code}
                      </div>
                      <div className="hidden max-w-[115px] truncate text-[11px] font-medium text-zinc-400 sm:block dark:text-zinc-500">
                        {match.teamA.name}
                      </div>
                    </div>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 p-1.5 ring-1 ring-black/10 transition group-hover:scale-105 sm:h-10 sm:w-10 dark:bg-zinc-800 dark:ring-white/10">
                      {match.teamA.logo && (
                        <img
                          src={match.teamA.logo}
                          alt={match.teamA.code}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                  </button>

                  {/* Score */}
                  <div className="flex items-center justify-center px-1">
                    {isSpoilerLocked ? (
                      <div className="flex items-center gap-1.5 rounded-xl bg-violet-500/10 px-3 py-1 text-lg font-black tracking-widest text-violet-600 select-none sm:text-xl dark:bg-violet-400/15 dark:text-violet-300">
                        <span>••</span>
                        <span className="text-sm font-light opacity-60">:</span>
                        <span>••</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 sm:gap-2.5">
                        <RollingNumber
                          value={match.teamA.gameWins}
                          className="text-2xl font-black leading-none sm:text-3xl"
                        />
                        <span className="text-base font-light text-zinc-300 sm:text-lg dark:text-zinc-600">
                          :
                        </span>
                        <RollingNumber
                          badgeSide="right"
                          value={match.teamB.gameWins}
                          className="text-2xl font-black leading-none sm:text-3xl"
                        />
                      </div>
                    )}
                  </div>

                  {/* Team B */}
                  <button
                    type="button"
                    disabled={!onInspectTeam || match.teamB.code === 'TBD'}
                    onClick={() =>
                      onInspectTeam?.({
                        code: match.teamB.code,
                        id: match.teamB.id,
                        name: match.teamB.name,
                        logo: match.teamB.logo,
                      })
                    }
                    className="group flex min-w-0 items-center justify-start gap-2.5 text-left disabled:cursor-default"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 p-1.5 ring-1 ring-black/10 transition group-hover:scale-105 sm:h-10 sm:w-10 dark:bg-zinc-800 dark:ring-white/10">
                      {match.teamB.logo && (
                        <img
                          src={match.teamB.logo}
                          alt={match.teamB.code}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold leading-tight text-zinc-900 group-hover:underline sm:text-base dark:text-white">
                        {match.teamB.code}
                      </div>
                      <div className="hidden max-w-[115px] truncate text-[11px] font-medium text-zinc-400 sm:block dark:text-zinc-500">
                        {match.teamB.name}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Desktop Right Actions */}
                <div className="hidden items-center justify-end gap-1.5 md:flex">
                  {onShareLink && (
                    <button
                      type="button"
                      onClick={onShareLink}
                      title="复制本场对局链接"
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-zinc-100 px-2.5 text-xs font-bold text-zinc-600 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                    >
                      {copiedShare ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5" />
                          <span>分享</span>
                        </>
                      )}
                    </button>
                  )}

                  {noSpoiler && (match.state === 'completed' || match.state === 'inProgress') && (
                    <button
                      type="button"
                      onClick={() => setSpoilerRevealed((v) => !v)}
                      className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition ${
                        isSpoilerLocked
                          ? 'bg-violet-500/15 text-violet-700 hover:bg-violet-500/25 dark:text-violet-300'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {isSpoilerLocked ? (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span className="hidden lg:inline">揭晓比分</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span className="hidden lg:inline">隐藏比分</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="关闭详情"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Compact Game Number Switcher + Sub-View Tabs */}
              <div className="relative mt-2 flex flex-col gap-1.5 sm:mt-2.5 lg:flex-row lg:items-center lg:justify-between">
                {match.state !== 'unstarted' && totalSlots > 0 && (
                  <div className="no-scrollbar flex w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-zinc-100 p-0.5 lg:w-auto dark:bg-zinc-800">
                    {Array.from({ length: totalSlots }).map((_, idx) => {
                      const num = idx + 1;
                      const nav = detail?.gamesNav?.find((g) => g.number === num);
                      const realPlayable =
                        nav?.state === 'completed' || nav?.state === 'inProgress';
                      const clickable = isSpoilerLocked ? true : Boolean(realPlayable);
                      const active = currentGameNum === num && tab !== 'pregame';
                      return (
                        <button
                          key={`g-tab-${num}`}
                          type="button"
                          disabled={!clickable}
                          onClick={() => {
                            onSelectGameNum(num);
                            if (tab === 'pregame') setTab('lanes');
                          }}
                          className={`relative flex-1 rounded-lg px-2.5 py-1 text-center text-xs font-bold whitespace-nowrap transition-colors lg:flex-none lg:px-3 ${
                            active
                              ? 'text-zinc-900 dark:text-white'
                              : clickable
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
                          <span className="relative z-10">第 {num} 局</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {match.state === 'unstarted' ? (
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-xs font-extrabold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>赛前五路对位前瞻 · 六维雷达与英雄池碰撞</span>
                  </div>
                ) : (
                  <div className="no-scrollbar flex w-full items-center overflow-x-auto rounded-xl bg-zinc-100 p-0.5 lg:inline-flex lg:w-auto dark:bg-zinc-800">
                    {[
                      { id: 'lanes' as const, label: '分路对位', icon: Swords },
                      { id: 'radar' as const, label: '选手六维', icon: Hexagon },
                      { id: 'gold' as const, label: '经济龙魂', icon: Activity },
                      { id: 'draft' as const, label: '全局 BP', icon: Layers },
                      { id: 'pregame' as const, label: '前瞻/交手', icon: Sparkles },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`relative flex shrink-0 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3 lg:flex-none ${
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
                          <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                          <span className="relative z-10">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-3 md:px-5 md:py-3.5">
              {match.state === 'unstarted' || tab === 'pregame' ? (
                loading && !detail?.pregame ? (
                  <div className="space-y-3 py-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-24 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/70"
                      />
                    ))}
                  </div>
                ) : (
                  <LolPregamePreview
                    match={match}
                    pregame={detail?.pregame}
                    onInspectPlayer={onInspectPlayer}
                    onInspectTeam={onInspectTeam}
                    onSelectMatchId={onSelectMatchId}
                  />
                )
              ) : loading && !activeGame && currentNavItem?.state !== 'unneeded' ? (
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
              ) : currentNavItem?.state === 'unneeded' ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-violet-300/60 bg-violet-500/[0.04] px-6 py-12 text-center dark:border-violet-500/25 dark:bg-violet-400/[0.05]">
                  <EyeOff className="h-7 w-7 text-violet-500" />
                  <p className="mt-2.5 text-sm font-bold text-zinc-800 dark:text-zinc-100">
                    本场 BO{match.bestOf} 未进行至第 {currentGameNum} 局
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    系列赛已在前序对局决出胜负（防剧透模式默认不置灰决胜局标签）
                  </p>
                  <div className="mt-4 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectGameNum(1)}
                      className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-zinc-950"
                    >
                      返回第 1 局
                    </button>
                    {isSpoilerLocked && (
                      <button
                        type="button"
                        onClick={() => setSpoilerRevealed(true)}
                        className="rounded-full border border-violet-400/40 px-4 py-1.5 text-xs font-bold text-violet-700 dark:text-violet-300"
                      >
                        揭晓系列赛总比分
                      </button>
                    )}
                  </div>
                </div>
              ) : !activeGame ? (
                <div className="py-12 text-center text-sm text-zinc-400">
                  该小局尚未开始或暂无官方实时帧数据
                </div>
              ) : (
                <div className="space-y-2.5 sm:space-y-3">
                  {/* Blue vs Red Game Header Strip + VOD Timestamp Jump + Dragon Sequence */}
                  <div className="space-y-1.5 rounded-2xl bg-zinc-100/85 px-3 py-2 text-xs tabular-nums sm:px-3.5 dark:bg-zinc-800/75">
                    <div className="space-y-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5 sm:space-y-0 sm:text-[13px]">
                      <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-3">
                        <span className="rounded-lg bg-sky-500/15 px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-sky-700 sm:px-2.5 sm:py-1 dark:text-sky-300">
                          蓝色方 · {activeGame.blueTeam.code}
                        </span>
                        <span className="font-extrabold whitespace-nowrap text-zinc-800 dark:text-zinc-100">
                          {activeGame.blueTeam.totalKills} 击杀 ·{' '}
                          {formatGoldK(activeGame.blueTeam.totalGold)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2 border-y border-zinc-200/70 py-1 text-center text-[11px] font-bold text-zinc-500 sm:border-y-0 sm:py-0 sm:text-xs dark:border-zinc-700/70 dark:text-zinc-400">
                        <span>
                          时长 {activeGame.durationText}
                          {activeGame.patchVersion ? ` · v${activeGame.patchVersion}` : ''}
                        </span>

                        {activeGame.vod && (
                          <div className="inline-flex items-center gap-1.5">
                            {activeGame.vod.provider !== 'Bilibili' && (
                              <a
                                href={activeGame.vod.url}
                                target="_blank"
                                rel="noreferrer"
                                title="跳转至本小局官方录像开场时间点"
                                className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-extrabold text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-950"
                              >
                                <PlayCircle className="h-3 w-3" />
                                <span>空降录像</span>
                              </a>
                            )}
                            <a
                              href={activeGame.vod.bilibiliSearchUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 rounded-full border border-zinc-300/80 bg-white px-2 py-0.5 text-[11px] font-bold text-zinc-700 transition hover:border-pink-400 hover:text-pink-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-pink-400"
                            >
                              <span>B站录像</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </div>
                        )}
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

                    {/* Elemental Dragon Souls Strip */}
                    {(activeGame.blueTeam.dragons.length > 0 ||
                      activeGame.redTeam.dragons.length > 0) && (
                      <div className="flex flex-col gap-1 border-t border-zinc-200/65 pt-1.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-700/65">
                        <DragonSoulPills
                          dragons={activeGame.blueTeam.dragons}
                          align="left"
                        />
                        <span className="hidden text-[11px] font-semibold text-zinc-400 sm:inline">
                          元素亚龙控制序列
                        </span>
                        <DragonSoulPills
                          dragons={activeGame.redTeam.dragons}
                          align="right"
                        />
                      </div>
                    )}
                  </div>

                  {tab === 'lanes' ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1 px-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                        <span>点击选手名看近期状态 · 点击「符文」展开基石与 1–18 级加点</span>
                        <span>悬停装备或符文查看中文属性</span>
                      </div>
                      {activeGame.blueTeam.players.map((bp, idx) => {
                        const rp = activeGame.redTeam.players[idx];
                        if (!rp) return null;
                        return (
                          <LaneMatchupRow
                            key={bp.participantId}
                            blueP={bp}
                            redP={rp}
                            blueTeam={activeGame.blueTeam}
                            redTeam={activeGame.redTeam}
                            onJumpRadar={(role) => {
                              setRadarFocusRole(role);
                              setTab('radar');
                            }}
                            onInspectPlayer={onInspectPlayer}
                          />
                        );
                      })}
                    </div>
                  ) : tab === 'radar' ? (
                    <LolPlayerRadar
                      activeGame={activeGame}
                      seriesGames={seriesGames}
                      teamA={match.teamA}
                      teamB={match.teamB}
                      isSpoilerLocked={isSpoilerLocked}
                      focusRole={radarFocusRole}
                      onInspectPlayer={onInspectPlayer}
                    />
                  ) : tab === 'draft' ? (
                    <SeriesFearlessDraftView
                      seriesGames={seriesGames}
                      teamA={match.teamA}
                      teamB={match.teamB}
                      currentGameNum={currentGameNum}
                      isSpoilerLocked={isSpoilerLocked}
                      onSelectGameNum={(num) => {
                        onSelectGameNum(num);
                        setTab('lanes');
                      }}
                      onRevealAll={() => setSpoilerRevealed(true)}
                    />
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
                            峡谷战略资源控制对比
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
