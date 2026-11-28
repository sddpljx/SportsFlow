import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, Sparkles, Zap } from 'lucide-react';

export type ScoreFlashVariant =
  | 'auto'
  | 'ft'
  | 'two'
  | 'dunk'
  | 'three'
  | 'deep_three';

type ResolvedFlashKind = Exclude<ScoreFlashVariant, 'auto'>;

interface RollingNumberProps {
  value: number | null;
  className?: string;
  placeholder?: string;
  showDeltaBadge?: boolean;
  badgeSide?: 'left' | 'right';
  variant?: ScoreFlashVariant;
}

const THREE_SPARKS = [
  { dx: -26, dy: -18, size: 4.5, alt: false },
  { dx: -12, dy: -28, size: 3.5, alt: true },
  { dx: 8, dy: -26, size: 5, alt: false },
  { dx: 26, dy: -16, size: 4, alt: true },
  { dx: 30, dy: 4, size: 3.5, alt: false },
  { dx: 18, dy: 20, size: 4.5, alt: true },
  { dx: -8, dy: 22, size: 3.5, alt: false },
  { dx: -28, dy: 8, size: 4, alt: true },
];

function resolveFlashKind(
  delta: number,
  variant: ScoreFlashVariant
): ResolvedFlashKind {
  if (delta >= 3) {
    return variant === 'deep_three' ? 'deep_three' : 'three';
  }
  if (delta === 2) {
    return variant === 'dunk' ? 'dunk' : 'two';
  }
  return 'ft';
}

export function RollingNumber({
  value,
  className = '',
  placeholder = '—',
  showDeltaBadge = true,
  badgeSide = 'left',
  variant = 'auto',
}: RollingNumberProps) {
  const prevRef = useRef<number | null>(value);
  const [delta, setDelta] = useState<number>(0);
  const [flash, setFlash] = useState<boolean>(false);
  const [burstNonce, setBurstNonce] = useState<number>(0);

  useEffect(() => {
    if (
      value !== null &&
      prevRef.current !== null &&
      value !== prevRef.current
    ) {
      const diff = value - prevRef.current;
      setDelta(diff);
      setFlash(true);
      setBurstNonce((n) => n + 1);
      const holdMs = diff >= 3 ? 1650 : diff === 2 ? 1250 : 1000;
      const timer = window.setTimeout(() => setFlash(false), holdMs);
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
  const kind = resolveFlashKind(delta, variant);
  const isThree = flash && delta >= 3;
  const isDeepThree = isThree && kind === 'deep_three';
  const isDunk = flash && delta === 2 && kind === 'dunk';

  const digitWrapFlashCls = !flash
    ? ''
    : isDeepThree
    ? 'bg-gradient-to-r from-violet-500/20 via-fuchsia-500/18 to-amber-500/18 text-fuchsia-600 ring-1 ring-fuchsia-400/40 dark:text-fuchsia-300'
    : isThree
    ? 'bg-gradient-to-r from-amber-500/22 via-orange-500/18 to-rose-500/16 text-amber-600 ring-1 ring-amber-400/45 dark:text-amber-300'
    : isDunk
    ? 'bg-orange-500/16 text-orange-600 ring-1 ring-orange-400/35 dark:bg-orange-400/20 dark:text-orange-300'
    : kind === 'two'
    ? 'bg-emerald-500/14 text-emerald-600 dark:bg-emerald-400/18 dark:text-emerald-300'
    : 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/16 dark:text-sky-300';

  const sidePosCls =
    badgeSide === 'right' ? 'left-[calc(100%+2px)]' : 'right-[calc(100%+2px)]';

  const badgeCls = isDeepThree
    ? `${sidePosCls} -top-1 -skew-x-8 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-500 px-2 py-0.5 text-white shadow-md shadow-fuchsia-500/35`
    : isThree
    ? `${sidePosCls} -top-1 -skew-x-8 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-2 py-0.5 text-white shadow-md shadow-orange-500/35`
    : isDunk
    ? `${sidePosCls} -top-0.5 -skew-x-6 bg-gradient-to-r from-orange-500 to-rose-500 px-2 py-0.5 text-white shadow-sm shadow-orange-500/30`
    : kind === 'two'
    ? `${sidePosCls} top-0 bg-emerald-500/16 px-2 py-0.5 text-emerald-600 ring-1 ring-inset ring-emerald-500/30 dark:bg-emerald-400/20 dark:text-emerald-300`
    : `${sidePosCls} top-0 bg-sky-500/14 px-1.5 py-0.5 text-sky-600 ring-1 ring-inset ring-sky-500/28 dark:bg-sky-400/18 dark:text-sky-300`;

  const tiltSign = badgeSide === 'right' ? 1 : -1;

  return (
    <span className={`score-display relative inline-flex items-center tabular-nums ${className}`}>
      {/* 3-Pointer Shockwave Ring & Radial Micro-Sparks */}
      <AnimatePresence>
        {showDeltaBadge && isThree && (
          <span
            key={`splash-${burstNonce}`}
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            <motion.span
              initial={{ scale: 0.35, opacity: 0.9 }}
              animate={{ scale: 2.15, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: 'easeOut' }}
              className={`block h-9 w-9 rounded-full border-2 ${
                isDeepThree ? 'border-fuchsia-400' : 'border-amber-400'
              }`}
            />
            {THREE_SPARKS.map((sp, i) => (
              <motion.span
                key={i}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{
                  x: sp.dx,
                  y: sp.dy,
                  scale: [0, 1.25, 0],
                  opacity: [1, 0.9, 0],
                }}
                transition={{
                  duration: 0.68,
                  delay: (i % 3) * 0.03,
                  ease: 'easeOut',
                }}
                style={{ width: sp.size, height: sp.size }}
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  isDeepThree
                    ? sp.alt
                      ? 'bg-fuchsia-400 shadow-[0_0_6px_#e879f9]'
                      : 'bg-amber-300 shadow-[0_0_6px_#fcd34d]'
                    : sp.alt
                    ? 'bg-orange-400 shadow-[0_0_6px_#fb923c]'
                    : 'bg-amber-300 shadow-[0_0_6px_#fcd34d]'
                }`}
              />
            ))}
          </span>
        )}
      </AnimatePresence>

      {/* Tiered Floating Delta Badge (+1 Sky / +2 Emerald or Dunk / +3 Radiant Splash) */}
      <AnimatePresence>
        {showDeltaBadge && flash && delta > 0 && (
          <motion.span
            key={`badge-${burstNonce}-${value}`}
            initial={
              isThree
                ? { opacity: 0, y: 6, scale: 0.4, rotate: 10 * tiltSign }
                : isDunk
                ? { opacity: 0, y: -18, scale: 0.6 }
                : { opacity: 0, y: 6, scale: 0.75 }
            }
            animate={
              isThree
                ? {
                    opacity: 1,
                    y: -15,
                    scale: [0.4, 1.24, 1],
                    rotate: [10 * tiltSign, -3 * tiltSign, 0],
                  }
                : isDunk
                ? { opacity: 1, y: [-18, -11, -13], scale: [0.6, 1.18, 1] }
                : { opacity: 1, y: -13, scale: 1 }
            }
            exit={{ opacity: 0, y: -22, scale: 0.85 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className={`pointer-events-none absolute z-10 inline-flex items-center gap-0.5 rounded-full text-xs font-black whitespace-nowrap ${badgeCls}`}
          >
            {isDeepThree ? (
              <Sparkles className="h-3 w-3 shrink-0" />
            ) : isThree ? (
              <Flame className="h-3 w-3 shrink-0 fill-current" />
            ) : isDunk ? (
              <Zap className="h-3 w-3 shrink-0 fill-current" />
            ) : null}
            <span>+{delta}</span>
          </motion.span>
        )}
      </AnimatePresence>

      <motion.span
        key={isThree || isDunk ? `pop-${burstNonce}` : 'steady'}
        animate={
          isThree
            ? { scale: [1, 1.15, 1] }
            : isDunk
            ? { y: [0, 3, -1.5, 0], scale: [1, 1.08, 1] }
            : undefined
        }
        transition={{ duration: 0.42, ease: 'easeOut' }}
        className={`inline-flex overflow-hidden rounded-lg px-1 py-0.5 transition-colors duration-500 ${digitWrapFlashCls}`}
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
                    stiffness: isThree ? 540 : 480,
                    damping: isThree ? 28 : 34,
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
      </motion.span>
    </span>
  );
}
