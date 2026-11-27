import { useState } from 'react';
import type { LolRole } from '../types/lol';

/**
 * Maps raw ESPN NBA position abbreviations to localized basketball archetypes
 * and harmonious color tokens (Guards = Sky, Wings/Forwards = Indigo, Bigs = Amber).
 */
interface NbaPosMeta {
  code: string;
  labelCn: string;
  group: 'guard' | 'wing' | 'big' | 'neutral';
}

function resolveNbaPosMeta(raw?: string): NbaPosMeta | null {
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  if (!clean) return null;

  switch (clean) {
    case 'PG':
      return { code: 'PG', labelCn: '控卫', group: 'guard' };
    case 'SG':
      return { code: 'SG', labelCn: '分卫', group: 'guard' };
    case 'G':
      return { code: 'G', labelCn: '后卫', group: 'guard' };
    case 'SF':
      return { code: 'SF', labelCn: '小前', group: 'wing' };
    case 'PF':
      return { code: 'PF', labelCn: '大前', group: 'wing' };
    case 'F':
      return { code: 'F', labelCn: '前锋', group: 'wing' };
    case 'G-F':
    case 'GF':
    case 'F-G':
      return { code: 'G/F', labelCn: '锋卫', group: 'wing' };
    case 'C':
      return { code: 'C', labelCn: '中锋', group: 'big' };
    case 'F-C':
    case 'FC':
    case 'C-F':
      return { code: 'F/C', labelCn: '锋中', group: 'big' };
    default:
      return { code: clean, labelCn: clean, group: 'neutral' };
  }
}

const NBA_POS_GROUP_STYLES: Record<NbaPosMeta['group'], string> = {
  guard:
    'bg-sky-500/12 text-sky-700 ring-1 ring-inset ring-sky-500/25 dark:bg-sky-400/15 dark:text-sky-300 dark:ring-sky-400/30',
  wing:
    'bg-indigo-500/12 text-indigo-700 ring-1 ring-inset ring-indigo-500/25 dark:bg-indigo-400/15 dark:text-indigo-300 dark:ring-indigo-400/30',
  big:
    'bg-amber-500/14 text-amber-800 ring-1 ring-inset ring-amber-500/28 dark:bg-amber-400/16 dark:text-amber-300 dark:ring-amber-400/30',
  neutral:
    'bg-zinc-500/10 text-zinc-700 ring-1 ring-inset ring-zinc-500/20 dark:bg-zinc-400/15 dark:text-zinc-300 dark:ring-zinc-400/25',
};

export function NbaPositionBadge({
  position,
  size = 'sm',
  showCode = true,
  className = '',
}: {
  position?: string;
  size?: 'xs' | 'sm' | 'md';
  showCode?: boolean;
  className?: string;
}) {
  const meta = resolveNbaPosMeta(position);
  if (!meta) return null;

  const sizeCls =
    size === 'md'
      ? 'px-2.5 py-0.5 text-xs gap-1 rounded-lg'
      : size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px] gap-0.5 rounded-md'
      : 'px-2 py-0.5 text-[11.5px] gap-1 rounded-md';

  const showDual = showCode && meta.labelCn !== meta.code;

  return (
    <span
      className={`inline-flex shrink-0 items-center font-bold leading-tight tracking-tight whitespace-nowrap ${sizeCls} ${NBA_POS_GROUP_STYLES[meta.group]} ${className}`}
    >
      <span>{meta.labelCn}</span>
      {showDual && (
        <span className="font-semibold opacity-75 tabular-nums">{meta.code}</span>
      )}
    </span>
  );
}

export function JerseyBadge({
  jersey,
  size = 'sm',
  className = '',
}: {
  jersey?: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  if (!jersey) return null;
  const sizeCls =
    size === 'md'
      ? 'px-2 py-0.5 text-xs rounded-lg'
      : 'px-1.5 py-0.5 text-[11.5px] rounded-md';

  return (
    <span
      className={`inline-flex shrink-0 items-center bg-zinc-100 font-bold leading-tight text-zinc-600 tabular-nums ring-1 ring-inset ring-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700/80 ${sizeCls} ${className}`}
    >
      #{jersey}
    </span>
  );
}

/**
 * Crisp Player Portrait with graceful fallback to team-tinted initial.
 */
export function PlayerHeadshot({
  src,
  nameCn,
  teamColor = '#52525b',
  sizeClass = 'h-9 w-9',
  roundedClass = 'rounded-full',
  ring = true,
  className = '',
}: {
  src?: string;
  nameCn: string;
  teamColor?: string;
  sizeClass?: string;
  roundedClass?: string;
  ring?: boolean;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const initial = (nameCn || '球').trim().slice(0, 1);

  return (
    <div
      style={ring ? { borderColor: `${teamColor}40` } : undefined}
      className={`relative shrink-0 overflow-hidden bg-zinc-100 dark:bg-zinc-800 ${roundedClass} ${
        ring ? 'border-[1.5px]' : ''
      } ${sizeClass} ${className}`}
    >
      {src && !broken ? (
        <img
          src={src}
          alt={nameCn}
          loading="lazy"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div
          style={{ backgroundColor: `${teamColor}1c`, color: teamColor }}
          className="flex h-full w-full items-center justify-center text-xs font-extrabold select-none"
        >
          {initial}
        </div>
      )}
    </div>
  );
}

/**
 * Geometric MOBA Lane Icon + Bilingual Role Pill for LoL 5v5 Matchups.
 */
const LOL_ROLE_META: Record<
  LolRole,
  { code: string; labelCn: string; cls: string }
> = {
  top: {
    code: 'TOP',
    labelCn: '上单',
    cls: 'bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/30',
  },
  jungle: {
    code: 'JNG',
    labelCn: '打野',
    cls: 'bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/30',
  },
  mid: {
    code: 'MID',
    labelCn: '中单',
    cls: 'bg-violet-500/12 text-violet-700 ring-violet-500/25 dark:bg-violet-400/15 dark:text-violet-300 dark:ring-violet-400/30',
  },
  bottom: {
    code: 'BOT',
    labelCn: '下路',
    cls: 'bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:bg-sky-400/15 dark:text-sky-300 dark:ring-sky-400/30',
  },
  support: {
    code: 'SUP',
    labelCn: '辅助',
    cls: 'bg-teal-500/12 text-teal-700 ring-teal-500/25 dark:bg-teal-400/15 dark:text-teal-300 dark:ring-teal-400/30',
  },
};

function LaneMiniIcon({ role }: { role: LolRole }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="12"
        height="12"
        rx="2"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.3"
      />
      {role === 'top' && (
        <path
          d="M2.5 12.5V2.5H12.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {role === 'jungle' && (
        <path
          d="M8 3.2L11.4 8.2L8 12.8L4.6 8.2L8 3.2Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
      {role === 'mid' && (
        <path
          d="M3 13L13 3"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      )}
      {role === 'bottom' && (
        <path
          d="M3.5 13.5H13.5V3.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {role === 'support' && (
        <path
          d="M8 3.5V12.5M3.5 8H12.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function LolRoleBadge({
  role,
  roleCn,
  compact = false,
}: {
  role: LolRole;
  roleCn?: string;
  compact?: boolean;
}) {
  const meta = LOL_ROLE_META[role] ?? {
    code: 'PRO',
    labelCn: roleCn || '选手',
    cls: 'bg-zinc-500/12 text-zinc-700 ring-zinc-500/25 dark:text-zinc-300',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold ring-1 ring-inset whitespace-nowrap ${meta.cls}`}
    >
      <LaneMiniIcon role={role} />
      <span>{roleCn || meta.labelCn}</span>
      {!compact && <span className="text-[11px] opacity-75">{meta.code}</span>}
    </span>
  );
}
