import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface RollingNumberProps {
  value: number | null;
  className?: string;
  placeholder?: string;
  showDeltaBadge?: boolean;
}

export function RollingNumber({
  value,
  className = '',
  placeholder = '—',
  showDeltaBadge = true,
}: RollingNumberProps) {
  const prevRef = useRef<number | null>(value);
  const [delta, setDelta] = useState<number>(0);
  const [flash, setFlash] = useState<boolean>(false);

  useEffect(() => {
    if (
      value !== null &&
      prevRef.current !== null &&
      value !== prevRef.current
    ) {
      const diff = value - prevRef.current;
      setDelta(diff);
      setFlash(true);
      const timer = window.setTimeout(() => setFlash(false), 1100);
      prevRef.current = value;
      return () => window.clearTimeout(timer);
    }
    prevRef.current = value;
  }, [value]);

  if (value === null || Number.isNaN(value)) {
    return (
      <span className={`score-display tabular-nums text-zinc-300 dark:text-zinc-700 ${className}`}>
        {placeholder}
      </span>
    );
  }

  const digits = String(value).split('');
  const direction = delta >= 0 ? 1 : -1;

  return (
    <span className={`score-display relative inline-flex items-center tabular-nums ${className}`}>
      <AnimatePresence>
        {showDeltaBadge && flash && delta > 0 && (
          <motion.span
            key={`badge-${value}`}
            initial={{ opacity: 0, y: 6, scale: 0.75 }}
            animate={{ opacity: 1, y: -14, scale: 1 }}
            exit={{ opacity: 0, y: -22, scale: 0.85 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            className="pointer-events-none absolute -left-8 top-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-extrabold text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300"
          >
            +{delta}
          </motion.span>
        )}
      </AnimatePresence>

      <span
        className={`inline-flex overflow-hidden rounded-lg px-0.5 transition-colors duration-500 ${
          flash
            ? 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300'
            : ''
        }`}
      >
        {digits.map((digit, index) => {
          // Key from the right (ones, tens, hundreds) so only changed digits roll!
          const placeFromRight = digits.length - 1 - index;
          return (
            <span
              key={placeFromRight}
              className="relative inline-flex justify-center overflow-hidden"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={`${placeFromRight}-${digit}`}
                  initial={{ y: direction * 20, opacity: 0, filter: 'blur(2px)' }}
                  animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                  exit={{ y: direction * -20, opacity: 0, filter: 'blur(2px)' }}
                  transition={{
                    type: 'spring',
                    stiffness: 480,
                    damping: 34,
                    mass: 0.7,
                  }}
                  className="inline-block"
                >
                  {digit}
                </motion.span>
              </AnimatePresence>
            </span>
          );
        })}
      </span>
    </span>
  );
}
