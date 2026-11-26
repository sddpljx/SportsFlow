import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { addDays } from '../hooks/useNbaData';

interface DateStripProps {
  selectedDate: string;
  todayDate: string;
  onSelectDate: (date: string) => void;
}

const WEEKDAYS_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function formatDateMeta(ymd: string, todayYmd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS_CN[dt.getUTCDay()];

  let relative = weekday;
  if (ymd === todayYmd) relative = '今天';
  else if (ymd === addDays(todayYmd, -1)) relative = '昨天';
  else if (ymd === addDays(todayYmd, 1)) relative = '明天';

  return {
    monthDay: `${m}月${d}日`,
    shortMd: `${m}/${d}`,
    relative,
    weekday,
    isToday: ymd === todayYmd,
  };
}

export function DateStrip({ selectedDate, todayDate, onSelectDate }: DateStripProps) {
  // Build a 7-day window anchored cleanly around selectedDate so user can keep stepping infinitely
  const days = useMemo(() => {
    const list: string[] = [];
    for (let offset = -3; offset <= 3; offset++) {
      list.push(addDays(selectedDate, offset));
    }
    return list;
  }, [selectedDate]);

  const isAwayFromToday = selectedDate !== todayDate;

  return (
    <div className="flex items-center justify-between gap-2 py-2">
      <button
        type="button"
        onClick={() => onSelectDate(addDays(selectedDate, -1))}
        aria-label="前一天"
        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="no-scrollbar flex flex-1 items-center justify-start gap-1 overflow-x-auto px-0.5 sm:justify-center sm:gap-1.5">
        {days.map((d) => {
          const meta = formatDateMeta(d, todayDate);
          const active = d === selectedDate;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDate(d)}
              className={`relative flex min-w-[68px] flex-col items-center rounded-xl px-3 py-1.5 text-center transition-colors select-none sm:min-w-[82px] ${
                active
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="active-date-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute inset-0 rounded-xl bg-white shadow-xs ring-1 ring-zinc-200/90 dark:bg-zinc-800/95 dark:ring-zinc-700/80"
                />
              )}
              <span className="relative z-10 flex items-center gap-1 text-[11px] font-medium">
                {meta.relative}
                {meta.isToday && !active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                )}
              </span>
              <span className="relative z-10 mt-0.5 text-xs font-semibold tabular-nums">
                {meta.monthDay}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <AnimatePresence>
          {isAwayFromToday && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => onSelectDate(todayDate)}
              className="flex h-9 items-center gap-1 rounded-full bg-zinc-900 px-3 text-xs font-medium text-white shadow-xs transition hover:bg-zinc-800 active:scale-95 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <RotateCcw className="h-3 w-3" />
              <span>今</span>
            </motion.button>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, 1))}
          aria-label="后一天"
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
