import { Box, List, ListItem, ListItemText, Typography } from '@mui/material';
import { GuessView } from '@concentration/contracts';

/** Every solving attempt this round, newest first, so players don't repeat a wrong guess. */
export function GuessList({ guesses }: { guesses: GuessView[] }) {
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="h6" component="h2">Puzzle guesses</Typography>
      {guesses.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No guesses yet.</Typography>
      ) : (
        <List dense aria-label="Puzzle guesses">
          {[...guesses].reverse().map((guess) => (
            <ListItem key={`${guess.at}-${guess.playerId}`} disableGutters>
              <ListItemText
                primary={`“${guess.answer}”`}
                secondary={`${guess.nickname} · ${guess.correct ? 'Correct!' : 'Not it'}`}
                slotProps={{
                  primary: { sx: guess.correct ? { fontWeight: 600 } : { textDecoration: 'line-through' } },
                }}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}
