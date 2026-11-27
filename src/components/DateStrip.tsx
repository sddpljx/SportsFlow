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
    <div className="flex items-center justify-between gap-1.5 py-1.5 sm:gap-2.5 sm:py-2.5">
      {/* Primary "Upcoming" Stream Pill (Default Mode) */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={() => onSelectDate(null)}
          className={`relative flex flex-row items-center gap-1 rounded-xl px-2.5 py-1.5 text-center transition-colors select-none sm:flex-col sm:gap-0 sm:rounded-2xl sm:px-4 ${
            isUpcoming
              ? 'text-white dark:text-zinc-950'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
          }`}
        >
          {isUpcoming ? (
            <motion.div
              layoutId="active-date-pill"
              transition={{ type: 'spring', stiffness: 520, damping: 38 }}
              className="absolute inset-0 rounded-xl bg-zinc-900 shadow-xs sm:rounded-2xl dark:bg-zinc-100"
            />
          ) : (
            <div className="absolute inset-0 rounded-xl border border-zinc-200/80 bg-white/75 sm:rounded-2xl dark:border-zinc-800 dark:bg-zinc-900/75" />
          )}
          <span
            className={`relative z-10 flex items-center gap-1 text-[11px] font-bold whitespace-nowrap ${
              isUpcoming
                ? 'text-amber-300 dark:text-amber-600'
                : 'text-amber-500'
            }`}
          >
            <Flame className="h-3 w-3 shrink-0 fill-current" />
            <span className="hidden sm:inline">近期焦点</span>
          </span>
          <span className="relative z-10 text-xs font-extrabold whitespace-nowrap sm:mt-0.5 sm:text-[13px]">
            即将进行
          </span>
        </button>

        <div className="h-5 w-px bg-zinc-200/80 sm:h-7 dark:bg-zinc-800" />
      </div>

      {/* Retained Date Filter Strip */}
      <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={() =>
            onSelectDate(addDays(selectedDate ?? todayDate, -1))
          }
          aria-label="前一天"
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="no-scrollbar flex flex-1 items-center justify-start gap-1 overflow-x-auto px-0.5 sm:justify-center sm:gap-1.5">
          {days.map((d) => {
            const meta = formatBeijingDateMeta(d, todayDate);
            const active = d === selectedDate;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDate(d)}
                className={`relative flex min-w-[54px] shrink-0 flex-col items-center rounded-xl px-2 py-1 text-center transition-colors select-none sm:min-w-[84px] sm:rounded-2xl sm:px-3 sm:py-1.5 ${
                  active
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="active-date-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-xs ring-1 ring-zinc-200/95 sm:rounded-2xl dark:bg-zinc-800/95 dark:ring-zinc-700/80"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap sm:text-xs">
                  {meta.relative}
                  {meta.isToday && !active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </span>
                <span className="relative z-10 text-xs font-bold whitespace-nowrap tabular-nums sm:mt-0.5 sm:text-[13px]">
                  <span className="sm:hidden">{meta.shortMd}</span>
                  <span className="hidden sm:inline">{meta.monthDay}</span>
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
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-zinc-300 hover:text-zinc-900 active:scale-95 sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
          className={`flex h-8 w-8 items-center justify-center gap-1.5 rounded-full border text-xs font-semibold whitespace-nowrap shadow-2xs transition active:scale-95 sm:h-9 sm:w-auto sm:px-3 ${
            selectedDate !== null && !days.includes(selectedDate)
              ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
              : 'border-zinc-200/80 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white'
          }`}
        >
          <Calendar className="h-3.5 w-3.5 shrink-0" />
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
