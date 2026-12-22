import { FormEvent, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { NICKNAME_MAX_LENGTH } from '@concentration/contracts';
import { GameScreen } from '../game/GameScreen';
import { GameErrorBoundary } from '../game/GameErrorBoundary';
import { joinRoom } from '../lib/api';
import {
  clearSession,
  consumeFragmentToken,
  loadSession,
  saveSession,
} from '../lib/session';
import { useRoom } from '../lib/useRoom';
import { ConnectionGate } from './ConnectionGate';

function JoinForm({
  code,
  onJoined,
}: {
  code: string;
  onJoined: (token: string) => void;
}) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const joined = await joinRoom(code, nickname);
      saveSession(joined.roomCode, 'player', {
        token: joined.playerToken,
        playerId: joined.playerId,
      });
      onJoined(joined.playerToken);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 480, mx: 'auto', p: 2 }}>
      <Paper
        component="form"
        onSubmit={submit}
        sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        <Typography variant="h5" component="h1">
          Join room {code}
        </Typography>
        <Typography color="text.secondary">
          Enter one nickname for everyone playing on this device.
        </Typography>
        <TextField
          label="Nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          autoFocus
          slotProps={{ htmlInput: { maxLength: NICKNAME_MAX_LENGTH } }}
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Button
          type="submit"
          variant="contained"
          disabled={!nickname.trim() || busy}
        >
          Join
        </Button>
      </Paper>
    </Box>
  );
}

export function RoomPage({ code }: { code: string }) {
  const [token, setToken] = useState<string | null>(() => {
    consumeFragmentToken(code, 'player');
    return loadSession(code, 'player')?.token ?? null;
  });
  const connection = useRoom(code, token);

  if (!token) return <JoinForm code={code} onJoined={setToken} />;

  const forget = () => {
    clearSession(code, 'player');
    setToken(null);
  };

  return (
    <ConnectionGate connection={connection} onForget={forget}>
      {connection.view && (
        <GameErrorBoundary>
          <GameScreen connection={connection} view={connection.view} />
        </GameErrorBoundary>
      )}
    </ConnectionGate>
  );
}
