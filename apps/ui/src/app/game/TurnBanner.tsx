import { ReactNode } from 'react';
import { Box, Typography, keyframes } from '@mui/material';
import { FESTIVE } from '../../theme';

const pop = keyframes`
  0% { transform: scale(0.96); }
  60% { transform: scale(1.02); }
  100% { transform: scale(1); }
`;

interface TurnBannerProps {
  /** True when it is the viewer's turn. */
  mine: boolean;
  title: string;
  detail?: string;
  /** A button shown at the right, such as Solve the puzzle. */
  action?: ReactNode;
}

/** A bold banner saying whose turn it is, hard to miss during a video call. */
export function TurnBanner({ mine, title, detail, action }: TurnBannerProps) {
  return (
    <Box
      key={`${mine}-${title}`}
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
        animation: mine ? `${pop} 400ms ease-out` : undefined,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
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
