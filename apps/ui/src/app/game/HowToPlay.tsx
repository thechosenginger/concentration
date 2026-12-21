import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { PICK_MS, RESOLVE_PAIR_MS, SOLVE_MS } from '@concentration/contracts';

const seconds = (ms: number) => `${Math.round(ms / 1000)} seconds`;

/** The game's rules, written from the same timer settings the server uses. */
export const RULES: string[] = [
  'The board has 25 numbered squares: 12 matching pairs and one mystery square. A picture puzzle (a rebus) is hidden underneath.',
  `On your turn you have ${seconds(PICK_MS)} to pick two squares or choose Solve. Once you pick a square, you must pick a second one before you can solve.`,
  `Find a match and both squares disappear, uncovering part of the puzzle. You win a prize and get another ${seconds(PICK_MS)} to pick again or solve.`,
  `No match? Both cards stay face-up for ${seconds(RESOLVE_PAIR_MS)}, then flip back and the next player goes. Running out of time also ends your turn.`,
  'The mystery square shows a silly instruction that everyone follows for the rest of the round. It doesn\u2019t count as one of your picks, and your timer pauses while it\u2019s on screen.',
  `To solve, you get ${seconds(SOLVE_MS)} and one guess. Capitals, spaces and punctuation don\u2019t matter, but spelling does. A wrong guess ends your turn, but you keep your prizes. Every guess is listed for everyone to see.`,
  'The first correct answer wins the big prize and ends the round. Once every square is uncovered, players take turns guessing, starting with whoever uncovered the last square.',
  'Prizes count for the current round. Everyone starts the next round with none. If you join mid-round, you play after everyone already in the turn order.',
];

export function RulesList() {
  return (
    <Box component="ol" sx={{ m: 0, pl: 3, '& li': { mb: 1 } }}>
      {RULES.map((rule) => (
        <Typography component="li" key={rule}>{rule}</Typography>
      ))}
    </Box>
  );
}

/** Rules shown in the waiting room before the first round. */
export function WaitingRoomRules() {
  return (
    <Box component="section" aria-labelledby="how-to-play-heading" sx={{ mt: 2 }}>
      <Typography id="how-to-play-heading" variant="h6" component="h2" gutterBottom>
        How to play
      </Typography>
      <RulesList />
    </Box>
  );
}

/** A header button that opens the rules during a game. */
export function HowToPlayButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>How to play</Button>
      <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby="how-to-play-title" scroll="paper">
        <DialogTitle id="how-to-play-title">How to play</DialogTitle>
        <DialogContent dividers>
          <RulesList />
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setOpen(false)} autoFocus>Got it</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
