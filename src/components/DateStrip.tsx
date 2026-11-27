import { useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
} from 'lucide-react';
import { addDays } from '../hooks/useNbaData';

interface DateStripProps {
  /** null means default "Upcoming Games Stream" mode */
  selectedDate: string | null;
  todayDate: string;
  onSelectDate: (date: string | null) => void;
}

const WEEKDAYS_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function formatBeijingDateMeta(ymd: string, todayYmd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS_CN[dt.getUTCDay()];

  let relative = weekday;
  if (ymd === todayYmd) relative = '今天';
  else if (ymd === addDays(todayYmd, -1)) relative = '昨天';
  else if (ymd === addDays(todayYmd, 1)) relative = '明天';
  else if (ymd === addDays(todayYmd, 2)) relative = '后天';

  return {
    monthDay: `${m}月${d}日`,
    shortMd: `${m}/${d}`,
    relative,
    weekday,
    isToday: ymd === todayYmd,
  };
}

export function DateStrip({
  selectedDate,
  todayDate,
  onSelectDate,
}: DateStripProps) {
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const isUpcoming = selectedDate === null;

  // When in upcoming mode, show [-1 .. +4] around today (Yesterday + Today + Next 4 days)
  // When filtering a specific date, center [-2 .. +3] around selectedDate so user can step infinitely
  const days = useMemo(() => {
    const list: string[] = [];
    if (selectedDate === null) {
      for (let offset = -1; offset <= 4; offset++) {
        list.push(addDays(todayDate, offset));
      }
    } else {
      for (let offset = -2; offset <= 3; offset++) {
        list.push(addDays(selectedDate, offset));
      }
    }
    return list;
  }, [selectedDate, todayDate]);

  return (
    <div className="flex items-center justify-between gap-2 py-2">
      {/* Primary "Upcoming" Stream Pill (Default Mode) */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectDate(null)}
          className={`relative flex flex-col items-center rounded-xl px-3 py-1.5 text-center transition-colors select-none sm:px-3.5 ${
            isUpcoming
              ? 'text-white dark:text-zinc-950'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
          }`}
        >
          {isUpcoming ? (
            <motion.div
              layoutId="active-date-pill"
              transition={{ type: 'spring', stiffness: 520, damping: 38 }}
              className="absolute inset-0 rounded-xl bg-zinc-900 shadow-xs dark:bg-zinc-100"
            />
          ) : (
            <div className="absolute inset-0 rounded-xl border border-zinc-200/80 bg-white/70 dark:border-zinc-800 dark:bg-zinc-900/70" />
          )}
          <span
            className={`relative z-10 flex items-center gap-1 text-[10px] font-semibold ${
              isUpcoming
                ? 'text-amber-300 dark:text-amber-600'
                : 'text-amber-500'
            }`}
          >
            <Flame className="h-2.5 w-2.5 fill-current" />
            <span>近期焦点</span>
          </span>
          <span className="relative z-10 mt-0.5 text-xs font-bold whitespace-nowrap">
            即将进行
          </span>
        </button>

        <div className="h-6 w-px bg-zinc-200/80 dark:bg-zinc-800" />
      </div>

      {/* Retained Date Filter Strip */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            onSelectDate(addDays(selectedDate ?? todayDate, -1))
          }
          aria-label="前一天"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="no-scrollbar flex flex-1 items-center justify-start gap-1 overflow-x-auto px-0.5 sm:justify-center">
          {days.map((d) => {
            const meta = formatBeijingDateMeta(d, todayDate);
            const active = d === selectedDate;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDate(d)}
                className={`relative flex min-w-[64px] shrink-0 flex-col items-center rounded-xl px-2.5 py-1.5 text-center transition-colors select-none sm:min-w-[76px] ${
                  active
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="active-date-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-xs ring-1 ring-zinc-200/95 dark:bg-zinc-800/95 dark:ring-zinc-700/80"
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

        <button
          type="button"
          onClick={() =>
            onSelectDate(addDays(selectedDate ?? todayDate, 1))
          }
          aria-label="后一天"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Native Calendar Picker Jump Button */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => {
            const el = dateInputRef.current;
            if (!el) return;
            if (typeof el.showPicker === 'function') {
              try {
                el.showPicker();
                return;
              } catch {
                // Fallback to focus/click
              }
            }
            el.click();
          }}
          title="按日历选择任意日期"
          aria-label="按日历选择日期"
          className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-medium shadow-2xs transition active:scale-95 ${
            selectedDate !== null && !days.includes(selectedDate)
              ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
              : 'border-zinc-200/80 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span className="hidden md:inline">选日期</span>
        </button>
        <input
          ref={dateInputRef}
          type="date"
          value={selectedDate ?? todayDate}
          onChange={(e) => {
            if (e.target.value) {
              onSelectDate(e.target.value);
            }
          }}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
