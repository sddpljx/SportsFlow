import { motion } from 'motion/react';
import type { SoccerLeagueFilter, SoccerLeagueKey } from '../types/soccer';

export const SOCCER_LEAGUE_ITEMS: {
  id: SoccerLeagueFilter;
  label: string;
  sub: string;
  dotColor: string;
}[] = [
  { id: 'all', label: '精选全局', sub: '欧冠 · 五大联赛', dotColor: '#10b981' },
  { id: 'ucl', label: '欧冠', sub: 'UCL', dotColor: '#3b82f6' },
  { id: 'epl', label: '英超', sub: 'Premier League', dotColor: '#7c3aed' },
  { id: 'laliga', label: '西甲', sub: 'LALIGA', dotColor: '#ef4444' },
  { id: 'seriea', label: '意甲', sub: 'Serie A', dotColor: '#0284c7' },
  { id: 'bundesliga', label: '德甲', sub: 'Bundesliga', dotColor: '#dc2626' },
  { id: 'ligue1', label: '法甲', sub: 'Ligue 1', dotColor: '#2563eb' },
];

export const SOCCER_COMPETITION_PILL_CLS: Record<SoccerLeagueKey | 'other', string> = {
  ucl: 'bg-blue-600/12 text-blue-700 ring-1 ring-blue-500/25 dark:bg-blue-400/18 dark:text-blue-300 dark:ring-blue-400/30',
  epl: 'bg-violet-600/12 text-violet-700 ring-1 ring-violet-500/25 dark:bg-violet-400/18 dark:text-violet-300 dark:ring-violet-400/30',
  laliga: 'bg-rose-600/12 text-rose-700 ring-1 ring-rose-500/25 dark:bg-rose-400/18 dark:text-rose-300 dark:ring-rose-400/30',
  seriea: 'bg-sky-600/12 text-sky-700 ring-1 ring-sky-500/25 dark:bg-sky-400/18 dark:text-sky-300 dark:ring-sky-400/30',
  bundesliga: 'bg-red-600/12 text-red-700 ring-1 ring-red-500/25 dark:bg-red-400/18 dark:text-red-300 dark:ring-red-400/30',
  ligue1: 'bg-indigo-600/12 text-indigo-700 ring-1 ring-indigo-500/25 dark:bg-indigo-400/18 dark:text-indigo-300 dark:ring-indigo-400/30',
  other: 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

interface SoccerLeagueStripProps {
  league: SoccerLeagueFilter;
  onSelectLeague: (lg: SoccerLeagueFilter) => void;
}

export function SoccerLeagueStrip({
  league,
  onSelectLeague,
}: SoccerLeagueStripProps) {
  return (
    <div className="flex items-center justify-between gap-2 pt-1.5 pb-1 sm:pt-2">
      <div className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto px-0.5 sm:gap-1.5">
        {SOCCER_LEAGUE_ITEMS.map((item) => {
          const active = league === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectLeague(item.id)}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left whitespace-nowrap transition-colors select-none sm:rounded-2xl sm:px-3.5 sm:py-1.5 ${
                active
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="soccer-league-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute inset-0 rounded-xl bg-white shadow-xs ring-1 ring-zinc-200/95 sm:rounded-2xl dark:bg-zinc-800/95 dark:ring-zinc-700/80"
                />
              )}
              <span
                style={{ backgroundColor: item.dotColor }}
                className={`relative z-10 h-2 w-2 shrink-0 rounded-full ${
                  active ? 'opacity-100' : 'opacity-65'
                }`}
              />
              <span className="relative z-10 text-xs font-extrabold tracking-tight sm:text-[13px]">
                {item.label}
              </span>
              {item.id === 'all' && (
                <span className="relative z-10 hidden text-[11px] font-medium text-zinc-400 lg:inline dark:text-zinc-500">
                  {item.sub}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
