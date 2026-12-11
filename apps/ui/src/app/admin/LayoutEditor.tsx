import { useState } from 'react';
import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material';
import { findCard } from '@concentration/contracts';
import { AdminProps } from './AdminContext';

/** Swap pairs by selecting two squares. The mystery square stays in place. */
export function LayoutEditor({ view, run, disabled }: AdminProps & { disabled: boolean }) {
  const [selected, setSelected] = useState<number | null>(null);
  const layout = view.admin.layout;

  const choose = async (index: number) => {
    if (layout[index] === null) return;
    if (selected === null) return setSelected(index);
    if (selected === index) return setSelected(null);
    const next = [...layout];
    [next[selected], next[index]] = [next[index], next[selected]];
    setSelected(null);
    await run({ type: 'configure', config: { layout: next } });
  };

  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="subtitle1" component="h3">Board arrangement (next round)</Typography>
        <Button size="small" disabled={disabled} onClick={() => run({ type: 'shuffleLayout' })}>Shuffle</Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Select two squares to swap them. The mystery square (?) stays in place; Shuffle picks a new spot.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.5, maxWidth: 360 }}>
        {layout.map((cardId, index) => (
          <ButtonBase
            key={index}
            disabled={disabled || cardId === null}
            aria-label={`Square ${index + 1}: ${cardId ?? 'mystery'}`}
            aria-pressed={selected === index}
            onClick={() => void choose(index)}
            sx={{
              aspectRatio: '1',
              border: 2,
              borderColor: selected === index ? 'secondary.main' : 'grey.300',
              borderRadius: 1,
              bgcolor: cardId ? 'common.white' : 'grey.400',
              backgroundImage: cardId ? `url(${findCard(cardId)?.image})` : undefined,
              backgroundSize: 'contain',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'center',
              fontWeight: 700,
            }}
          >
            {cardId === null ? '?' : <Box component="span" sx={{ alignSelf: 'flex-start', mr: 'auto', ml: 0.5, fontSize: 12 }}>{index + 1}</Box>}
          </ButtonBase>
        ))}
      </Box>
    </Box>
  );
}
