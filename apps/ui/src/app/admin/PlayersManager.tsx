import { FormEvent, useState } from 'react';
import { Alert, Box, Button, Chip, List, ListItem, ListItemText, Stack, TextField, Typography } from '@mui/material';
import { NICKNAME_MAX_LENGTH } from '@concentration/contracts';
import { reassignPlayer } from '../lib/api';
import { roomPath } from '../lib/routing';
import { AdminProps } from './AdminContext';

export function PlayersManager({ view, run, adminToken }: AdminProps) {
  const [nickname, setNickname] = useState('');
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = view.players.find((p) => p.isAdmin);

  const join = async (event: FormEvent) => {
    event.preventDefault();
    if (await run({ type: 'joinAsPlayer', nickname })) setNickname('');
  };

  const reassign = async (playerId: string, name: string) => {
    setError(null);
    try {
      const result = await reassignPlayer(view.code, playerId, adminToken);
      setLink({ name, url: `${window.location.origin}${roomPath(view.code)}#token=${result.playerToken}` });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Stack spacing={2}>
      {me ? (
        <Alert severity="info" action={<Button onClick={() => run({ type: 'leaveAsPlayer' })}>Stop playing</Button>}>
          You are playing as {me.nickname}.
        </Alert>
      ) : (
        <Box component="form" onSubmit={join} sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            label="Play as (optional)"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            slotProps={{ htmlInput: { maxLength: NICKNAME_MAX_LENGTH } }}
          />
          <Button type="submit" disabled={!nickname.trim()}>Join game</Button>
        </Box>
      )}

      {link && (
        <Alert severity="success" onClose={() => setLink(null)}>
          Send this link to {link.name}. Their old link no longer works.
          <TextField size="small" fullWidth value={link.url} sx={{ mt: 1 }} slotProps={{ htmlInput: { readOnly: true } }} />
          <Button size="small" onClick={() => void navigator.clipboard?.writeText(link.url)}>Copy</Button>
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      <List dense>
        {view.players.length === 0 && <Typography color="text.secondary">No players yet.</Typography>}
        {view.players.map((player) => (
          <ListItem
            key={player.id}
            secondaryAction={
              !player.isAdmin && (
                <Stack direction="row" spacing={1}>
                  <Button size="small" onClick={() => reassign(player.id, player.nickname)}>New link</Button>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => window.confirm(`Remove ${player.nickname}?`) && run({ type: 'removePlayer', playerId: player.id })}
                  >
                    Remove
                  </Button>
                </Stack>
              )
            }
          >
            <ListItemText
              primary={player.nickname}
              secondary={
                <Box component="span" sx={{ display: 'flex', gap: 0.5 }}>
                  <Chip size="small" label={player.connected ? 'Online' : 'Offline'} color={player.connected ? 'success' : 'default'} />
                  {player.waiting && <Chip size="small" label="Next round" />}
                </Box>
              }
              slotProps={{ secondary: { component: 'span' } }}
            />
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}
