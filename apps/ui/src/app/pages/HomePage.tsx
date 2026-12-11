import { FormEvent, useState } from 'react';
import { Alert, Box, Button, Divider, Paper, TextField, Typography } from '@mui/material';
import { ROOM_CODE_LENGTH } from '@concentration/contracts';
import { createRoom } from '../lib/api';
import { adminPath, navigate, roomPath } from '../lib/routing';
import { saveSession } from '../lib/session';

export function HomePage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const join = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (trimmed) navigate(roomPath(trimmed));
  };

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const room = await createRoom();
      saveSession(room.roomCode, 'admin', { token: room.adminToken });
      navigate(adminPath(room.roomCode));
    } catch (e) {
      setError((e as Error).message);
      setCreating(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 480, mx: 'auto', p: 2 }}>
      <Typography variant="h3" component="h1" align="center" gutterBottom>
        Family Concentration
      </Typography>
      <Paper sx={{ p: 3 }}>
        <Box component="form" onSubmit={join} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="h6" component="h2">Join a game</Typography>
          <TextField
            label="Room code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            slotProps={{ htmlInput: { maxLength: ROOM_CODE_LENGTH, autoCapitalize: 'characters' } }}
          />
          <Button type="submit" variant="contained" disabled={!code.trim()}>Join</Button>
        </Box>
        <Divider sx={{ my: 3 }} />
        <Typography variant="h6" component="h2" gutterBottom>Hosting?</Typography>
        <Button variant="outlined" fullWidth onClick={create} disabled={creating}>
          Create a room
        </Button>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </Paper>
    </Box>
  );
}
