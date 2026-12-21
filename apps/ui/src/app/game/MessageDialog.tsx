import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  Stack,
  Typography,
} from '@mui/material';
import { MessageView } from '@concentration/contracts';

// The board's palette (see tools/tiles/draw_tiles.py).
const RED = '#a82026';
const GREEN = '#1c623c';
const GOLD = '#d4af5a';
const CREAM = '#faf5e8';

interface MessageDialogProps {
  message: MessageView;
  playerName: string;
  canDismiss: boolean;
  onDismiss: () => void;
}

/** The pop-up for a match (with its prize) or the mystery square. */
export function MessageDialog({
  message,
  playerName,
  canDismiss,
  onDismiss,
}: MessageDialogProps) {
  const isPrize = message.kind === 'prize';
  const colour = isPrize ? GREEN : RED;

  return (
    <Dialog
      open
      aria-labelledby="game-message-title"
      aria-describedby="game-message-body"
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: {
            borderRadius: 4,
            overflow: 'hidden',
            border: `3px solid ${GOLD}`,
          },
        },
      }}
    >
      <Box
        sx={{
          bgcolor: colour,
          color: 'common.white',
          textAlign: 'center',
          px: 3,
          pt: 2.5,
          pb: 2,
        }}
      >
        <Typography aria-hidden sx={{ fontSize: 44, lineHeight: 1 }}>
          {isPrize ? '🎉' : '❓'}
        </Typography>
        <Typography
          id="game-message-title"
          variant="h4"
          component="h2"
          sx={{ fontWeight: 800, mt: 1 }}
        >
          {isPrize ? 'Match!' : 'Mystery square!'}
        </Typography>
        <Typography sx={{ opacity: 0.9, mt: 0.5 }}>
          {isPrize
            ? `${playerName} found a match!`
            : `${playerName} found the mystery square!`}
        </Typography>
      </Box>

      <Stack
        id="game-message-body"
        spacing={2}
        sx={{ px: 3, py: 3, alignItems: 'center', textAlign: 'center' }}
      >
        {message.kind === 'prize' ? (
          <>
            {message.cardImage && (
              <Box
                component="img"
                src={message.cardImage}
                alt="The matched card"
                sx={{ width: 132, height: 132, borderRadius: 2, boxShadow: 3 }}
              />
            )}
            {message.prizeName && (
              <Box
                sx={{
                  width: '100%',
                  bgcolor: CREAM,
                  border: `2px solid ${GOLD}`,
                  borderRadius: 3,
                  px: 2,
                  py: 1.5,
                }}
              >
                <Typography
                  variant="overline"
                  sx={{ color: 'text.secondary', letterSpacing: 2 }}
                >
                  🎁 Prize
                </Typography>
                <Typography
                  variant="h5"
                  component="p"
                  sx={{ fontWeight: 800, color: RED }}
                >
                  {message.prizeName}
                </Typography>
                {message.description && (
                  <Typography sx={{ mt: 0.5 }}>
                    {message.description}
                  </Typography>
                )}
              </Box>
            )}
          </>
        ) : (
          <>
            <Box
              sx={{
                width: '100%',
                bgcolor: CREAM,
                border: `2px solid ${GOLD}`,
                borderRadius: 3,
                px: 2,
                py: 2,
              }}
            >
              <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
                {message.instruction}
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary">
              Everyone follows this for the rest of the round. The turn timer is
              paused.
            </Typography>
          </>
        )}

        {canDismiss ? (
          <Button
            variant="contained"
            size="large"
            fullWidth
            onClick={onDismiss}
            autoFocus
            sx={{
              bgcolor: colour,
              py: 1.25,
              fontWeight: 700,
              borderRadius: 2,
              '&:hover': { bgcolor: colour, filter: 'brightness(1.1)' },
            }}
          >
            Continue
          </Button>
        ) : (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', color: 'text.secondary' }}
          >
            <CircularProgress size={16} color="inherit" />
            <Typography variant="body2">
              Waiting for {playerName} to continue…
            </Typography>
          </Stack>
        )}
      </Stack>
    </Dialog>
  );
}
