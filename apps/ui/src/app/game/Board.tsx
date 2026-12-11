import { Box, ButtonBase, Typography } from '@mui/material';
import { CARD_BACK_IMAGE, SquareView } from '@concentration/contracts';

const COLUMNS = 5;

interface BoardProps {
  puzzleImage: string;
  squares: SquareView[];
  canSelect: boolean;
  onSelect: (square: number) => void;
  /** Optional admin-only labels shown on covered squares. */
  spoilers?: (string | null)[];
}

function sectionPosition(index: number) {
  const row = Math.floor(index / COLUMNS);
  const col = index % COLUMNS;
  return `${col * 25}% ${row * 25}%`;
}

/**
 * Five-by-five board over the rebus puzzle. Revealed squares show their slice
 * of the puzzle image, so sections stay aligned as squares disappear.
 */
export function Board({
  puzzleImage,
  squares,
  canSelect,
  onSelect,
  spoilers,
}: BoardProps) {
  return (
    <Box
      role="grid"
      aria-label="Game board"
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${COLUMNS}, 1fr)`,
        width: 'min(100%, 75vh * 1.2)',
        aspectRatio: '6 / 5',
        mx: 'auto',
        borderRadius: 2,
        overflow: 'hidden',
        boxShadow: 3,
        bgcolor: 'grey.200',
      }}
    >
      {squares.map((square, index) => {
        const revealed = square.state === 'revealed';
        const faceUp = square.state === 'faceUp';
        const selectable = canSelect && square.state === 'covered';
        const label = revealed
          ? `Square ${square.square}, uncovered`
          : faceUp
            ? `Square ${square.square}, card face up`
            : `Square ${square.square}${selectable ? ', select' : ''}`;
        return (
          <Box
            role="gridcell"
            key={square.square}
            sx={{ position: 'relative' }}
          >
            {revealed && (
              <Box
                aria-hidden
                sx={{
                  position: 'absolute',
                  inset: 0,
                  backgroundImage: `url(${puzzleImage})`,
                  backgroundSize: `${COLUMNS * 100}% ${COLUMNS * 100}%`,
                  backgroundPosition: sectionPosition(index),
                }}
              />
            )}
            {!revealed && (
              <ButtonBase
                aria-label={label}
                disabled={!selectable}
                onClick={() => onSelect(square.square)}
                sx={{
                  position: 'absolute',
                  inset: '2px',
                  borderRadius: 1,
                  backgroundColor: faceUp ? 'common.white' : 'primary.main',
                  backgroundImage: `url(${faceUp ? square.cardImage : CARD_BACK_IMAGE})`,
                  backgroundSize: faceUp ? 'contain' : 'cover',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                  transition: 'transform 0.2s',
                  cursor: selectable ? 'pointer' : 'default',
                  '&:hover': selectable
                    ? { transform: 'scale(1.04)' }
                    : undefined,
                  '&.Mui-focusVisible': {
                    outline: '3px solid',
                    outlineColor: 'secondary.main',
                  },
                }}
              >
                <Typography
                  component="span"
                  sx={{
                    position: 'absolute',
                    top: 4,
                    left: 6,
                    fontWeight: 700,
                    fontSize: 'clamp(0.8rem, 2.5vw, 1.4rem)',
                    color: 'common.white',
                    textShadow: '0 0 4px rgba(0,0,0,0.9)',
                  }}
                >
                  {square.square}
                </Typography>
                {spoilers && !faceUp && (
                  <Typography
                    component="span"
                    sx={{
                      position: 'absolute',
                      bottom: 2,
                      right: 4,
                      fontSize: '0.65rem',
                      color: 'common.white',
                      textShadow: '0 0 3px #000',
                    }}
                  >
                    {spoilers[index] ?? 'mystery'}
                  </Typography>
                )}
              </ButtonBase>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
