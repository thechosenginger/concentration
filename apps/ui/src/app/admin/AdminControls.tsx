import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { MIN_PLAYERS } from '@concentration/contracts';
import { adminPath, roomPath } from '../lib/routing';
import { AdminProps } from './AdminContext';

function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <TextField label={label} value={value} size="small" fullWidth slotProps={{ htmlInput: { readOnly: true } }} />
      <Button onClick={() => void navigator.clipboard?.writeText(value)}>Copy</Button>
    </Stack>
  );
}

export function AdminControls({
  view,
  adminToken,
  run,
  showSpoilers,
  setShowSpoilers,
}: AdminProps & { showSpoilers: boolean; setShowSpoilers: (value: boolean) => void }) {
  const { round, admin } = view;
  const active = !!round && round.phase !== 'finished';
  const connected = view.players.filter((p) => p.connected).length;
  const puzzle = active && round
    ? admin.puzzles.find((p) => p.image === round.puzzleImage)
    : admin.puzzles.find((p) => p.id === admin.puzzleId);
  const name = (id: string) => view.players.find((p) => p.id === id)?.nickname ?? 'Unknown';
  const origin = window.location.origin;

  return (
    <Stack spacing={2}>
      <CopyField label="Player invite link" value={`${origin}${roomPath(view.code)}`} />
      <CopyField label="Host link (keep private)" value={`${origin}${adminPath(view.code)}#token=${adminToken}`} />

      {!active && admin.configErrors.map((e) => <Alert key={e} severity="warning">{e}</Alert>)}

      {!active ? (
        <Box>
          <Button
            variant="contained"
            size="large"
            disabled={admin.configErrors.length > 0 || connected < MIN_PLAYERS}
            onClick={() => run({ type: 'startRound' })}
          >
            {round ? 'Start next round' : 'Start round'}
          </Button>
          {connected < MIN_PLAYERS && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              At least {MIN_PLAYERS} connected players are needed.
            </Typography>
          )}
        </Box>
      ) : (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {view.paused ? (
            <Button variant="contained" onClick={() => run({ type: 'resume' })}>Resume</Button>
          ) : (
            <Button variant="outlined" onClick={() => run({ type: 'pause' })}>Pause</Button>
          )}
          <Button variant="outlined" onClick={() => run({ type: 'skipTurn' })}>Skip turn</Button>
          {round?.message && (
            <Button variant="outlined" onClick={() => run({ type: 'adminDismissMessage' })}>Dismiss message</Button>
          )}
          <Button color="error" onClick={() => window.confirm('End this round with no winner?') && run({ type: 'endRound' })}>
            End round
          </Button>
        </Stack>
      )}

      {admin.lastWrongAnswer && (
        <Alert
          severity="info"
          action={
            <Button onClick={() => run({ type: 'acceptLastAnswer' })}>Accept</Button>
          }
        >
          Last answer: “{admin.lastWrongAnswer.answer}” from {name(admin.lastWrongAnswer.playerId)}
        </Alert>
      )}

      {puzzle && (
        <Typography variant="body2">
          <strong>{active ? 'Current' : 'Next'} puzzle:</strong> {puzzle.title} — accepted: {puzzle.answers.join(', ')}
        </Typography>
      )}

      <FormControlLabel
        control={<Switch checked={showSpoilers} onChange={(e) => setShowSpoilers(e.target.checked)} />}
        label="Show hidden cards on the board"
      />
    </Stack>
  );
}
