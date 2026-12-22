import { ReactNode, useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { FESTIVE } from '../../theme';

interface TurnBannerProps {
  /** True when it is the viewer's turn. */
  mine: boolean;
  title: string;
  detail?: string;
  /** A button shown at the right, such as Solve the puzzle. */
  action?: ReactNode;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** A bold banner saying whose turn it is, hard to miss during a video call. */
export function TurnBanner({ mine, title, detail, action }: TurnBannerProps) {
  const ref = useRef<HTMLDivElement>(null);

  // A small "pop" when the turn becomes yours. Uses the browser's animation API
  // rather than CSS keyframes, which the styled-components engine rejects in sx.
  useEffect(() => {
    const el = ref.current;
    if (
      !mine ||
      !el ||
      typeof el.animate !== 'function' ||
      prefersReducedMotion()
    )
      return;
    el.animate(
      [
        { transform: 'scale(0.96)' },
        { transform: 'scale(1.02)' },
        { transform: 'scale(1)' },
      ],
      { duration: 400, easing: 'ease-out' },
    );
  }, [mine, title]);

  return (
    <Box
      ref={ref}
      sx={{
        borderRadius: 3,
        px: 2,
        py: 1.25,
        mb: 1,
        bgcolor: mine ? FESTIVE.green : FESTIVE.cream,
        color: mine ? 'common.white' : 'text.primary',
        border: `2px solid ${FESTIVE.gold}`,
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: { xs: 1, sm: 2 },
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h5" component="p" sx={{ fontWeight: 800 }}>
          {mine ? '🎄 ' : ''}
          {title}
        </Typography>
        {detail && (
          <Typography variant="body2" sx={{ opacity: mine ? 0.9 : 0.75 }}>
            {detail}
          </Typography>
        )}
      </Box>
      {action && (
        <Box
          sx={{
            width: { xs: '100%', sm: 'auto' },
            '& > *': { width: { xs: '100%', sm: 'auto' } },
          }}
        >
          {action}
        </Box>
      )}
    </Box>
  );
}
