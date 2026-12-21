import { useEffect, useMemo, useState } from 'react';
import { Box, keyframes, useMediaQuery } from '@mui/material';
import { FESTIVE } from '../../theme';

const fall = keyframes`
  0% { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 1; }
  100% { transform: translate3d(var(--drift), 105vh, 0) rotate(var(--spin)); opacity: 0.9; }
`;

const COLOURS = [FESTIVE.red, FESTIVE.green, FESTIVE.gold, '#ffffff'];
const DURATION_MS = 4500;

/** A short burst of falling confetti. Skipped for people who prefer reduced motion. */
export function Confetti({ pieces = 140 }: { pieces?: number }) {
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), DURATION_MS + 1500);
    return () => clearTimeout(timer);
  }, []);
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1200,
        duration: DURATION_MS * (0.7 + Math.random() * 0.5),
        drift: `${(Math.random() - 0.5) * 30}vw`,
        spin: `${(Math.random() - 0.5) * 1440}deg`,
        size: 6 + Math.random() * 8,
        colour: COLOURS[i % COLOURS.length],
        round: Math.random() < 0.3,
      })),
    [pieces],
  );
  if (reduceMotion || done) return null;
  return (
    <Box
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
            '--drift': bit.drift,
            '--spin': bit.spin,
            animation: `${fall} ${bit.duration}ms ${bit.delay}ms ease-in forwards`,
            transform: 'translate3d(0, -10vh, 0)',
          }}
        />
      ))}
    </Box>
  );
}
