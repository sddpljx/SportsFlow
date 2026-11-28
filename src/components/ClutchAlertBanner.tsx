import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Flame, Star, X } from 'lucide-react';
import type { ClutchAlertItem } from '../hooks/useGlobalPulseAndSearch';

interface ClutchAlertBannerProps {
  alerts: ClutchAlertItem[];
  onTriggerAlert: (alert: ClutchAlertItem) => void;
}

const SPORT_TAG: Record<'nba' | 'soccer' | 'lol', string> = {
  nba: 'NBA',
  soccer: '足球',
  lol: 'LOL',
};

export function ClutchAlertBanner({
  alerts,
  onTriggerAlert,
}: ClutchAlertBannerProps) {
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => new Set());
  const [cursor, setCursor] = useState<number>(0);

  const visible = alerts.filter((a) => !dismissedKeys.has(a.key));

  useEffect(() => {
    if (visible.length <= 1) {
      setCursor(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCursor((c) => (c + 1) % visible.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [visible.length]);

  const active = visible[cursor % Math.max(1, visible.length)];

  return (
    <AnimatePresence initial={false}>
      {active && (
        <motion.div
          key={active.key}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
          className="mx-auto max-w-6xl px-3.5 pt-3 sm:px-6"
        >
          <div className="group relative flex items-center justify-between gap-2.5 overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/[0.12] via-rose-500/[0.08] to-violet-500/[0.1] px-3.5 py-2.5 shadow-sm dark:border-amber-400/35 dark:from-amber-500/[0.16] dark:via-rose-500/[0.12] dark:to-violet-500/[0.14]">
            <button
              type="button"
              onClick={() => onTriggerAlert(active)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 px-2.5 py-0.5 text-[11px] font-black whitespace-nowrap text-white shadow-2xs">
                <Flame className="h-3 w-3 fill-current" />
                <span>{SPORT_TAG[active.sport]} · {active.badgeCn}</span>
              </span>

              {active.isFavorite && (
                <span className="hidden shrink-0 items-center gap-0.5 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-700 sm:inline-flex dark:text-amber-300">
                  <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" />
                  主队
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="truncate text-xs font-extrabold text-zinc-950 group-hover:underline sm:text-[13px] dark:text-white">
                    {active.headlineCn}
                  </span>
                  <span className="hidden truncate text-xs text-zinc-600 md:inline dark:text-zinc-300">
                    — {active.subCn}
                  </span>
                </div>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              {visible.length > 1 && (
                <button
                  type="button"
                  onClick={() => setCursor((c) => (c + 1) % visible.length)}
                  className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-extrabold text-zinc-600 tabular-nums hover:bg-white dark:bg-zinc-900/75 dark:text-zinc-300"
                >
                  {(cursor % visible.length) + 1}/{visible.length}
                </button>
              )}

              <button
                type="button"
                onClick={() => onTriggerAlert(active)}
                className="inline-flex items-center gap-0.5 rounded-full bg-zinc-900 px-3 py-1 text-xs font-bold whitespace-nowrap text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
              >
                <span className="hidden sm:inline">切入直播</span>
                <span className="sm:hidden">直达</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                aria-label="忽略此关键时刻提醒"
                onClick={() =>
                  setDismissedKeys((prev) => {
                    const next = new Set(prev);
                    next.add(active.key);
                    return next;
                  })
                }
                className="rounded-full p-1 text-zinc-500 transition hover:bg-black/10 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
