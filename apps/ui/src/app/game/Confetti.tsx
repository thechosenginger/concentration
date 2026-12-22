import { useEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { FESTIVE } from '../../theme';

const COLOURS = [FESTIVE.red, FESTIVE.green, FESTIVE.gold, '#ffffff'];
const DURATION_MS = 4500;

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * A short burst of falling confetti, skipped for people who prefer reduced
 * motion. Animated with the browser's animation API rather than CSS keyframes,
 * which the styled-components engine rejects in sx.
 */
export function Confetti({ pieces = 140 }: { pieces?: number }) {
  const [done, setDone] = useState(prefersReducedMotion);
  const container = useRef<HTMLDivElement>(null);
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1200,
        duration: DURATION_MS * (0.7 + Math.random() * 0.5),
        drift: (Math.random() - 0.5) * 30,
        spin: (Math.random() - 0.5) * 1440,
        size: 6 + Math.random() * 8,
        colour: COLOURS[i % COLOURS.length],
        round: Math.random() < 0.3,
      })),
    [pieces],
  );

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setDone(true), DURATION_MS + 1500);
    const children = Array.from(
      container.current?.children ?? [],
    ) as HTMLElement[];
    children.forEach((el, i) => {
      const bit = bits[i];
      if (!bit || typeof el.animate !== 'function') return;
      el.animate(
        [
          { transform: 'translate3d(0, -10vh, 0) rotate(0deg)', opacity: 1 },
          {
            transform: `translate3d(${bit.drift}vw, 105vh, 0) rotate(${bit.spin}deg)`,
            opacity: 0.9,
          },
        ],
        {
          duration: bit.duration,
          delay: bit.delay,
          easing: 'ease-in',
          fill: 'both',
        },
      );
    });
    return () => clearTimeout(timer);
  }, [bits, done]);

  if (done) return null;
  return (
    <Box
      ref={container}
      aria-hidden
      data-testid="confetti"
      sx={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 1400,
      }}
    >
      {bits.map((bit, i) => (
        <Box
          key={i}
          sx={{
            position: 'absolute',
            top: 0,
            left: `${bit.left}%`,
            width: bit.size,
            height: bit.round ? bit.size : bit.size * 0.5,
            borderRadius: bit.round ? '50%' : '2px',
            bgcolor: bit.colour,
            boxShadow: '0 0 1px rgba(0,0,0,0.25)',
            transform: 'translate3d(0, -10vh, 0)',
          }}
        />
      ))}
    </Box>
  );
}
