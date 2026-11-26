import { motion } from 'motion/react';
import type { LolRegionFilter } from '../types/lol';

interface LolRegionStripProps {
  region: LolRegionFilter;
  ddVersion?: string;
  onSelectRegion: (r: LolRegionFilter) => void;
}

const REGIONS: { id: LolRegionFilter; label: string; sub: string }[] = [
  { id: 'all', label: '精选全局', sub: 'LPL · LCK · 国际赛' },
  { id: 'lpl', label: 'LPL', sub: '中国大陆赛区' },
  { id: 'lck', label: 'LCK', sub: '韩国赛区' },
  { id: 'intl', label: '国际赛事', sub: '全球总决赛 · 德杯' },
];

export function LolRegionStrip({
  region,
  ddVersion,
  onSelectRegion,
}: LolRegionStripProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto px-0.5">
        {REGIONS.map((item) => {
          const active = region === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectRegion(item.id)}
              className={`relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-1.5 text-left transition-colors select-none ${
                active
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="lol-region-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute inset-0 rounded-xl bg-white shadow-xs ring-1 ring-zinc-200/90 dark:bg-zinc-800/95 dark:ring-zinc-700/80"
                />
              )}
              <span className="relative z-10 text-xs font-bold tracking-tight">
                {item.label}
              </span>
              <span className="relative z-10 hidden text-[11px] text-zinc-400 sm:inline dark:text-zinc-500">
                {item.sub}
              </span>
            </button>
          );
        })}
      </div>

      {ddVersion && (
        <span className="hidden shrink-0 rounded-full bg-zinc-200/60 px-2.5 py-1 text-[11px] font-medium text-zinc-500 tabular-nums md:inline-flex dark:bg-zinc-800/80 dark:text-zinc-400">
          DDragon v{ddVersion}
        </span>
      )}
    </div>
  );
}
