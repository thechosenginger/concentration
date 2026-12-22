import { useState } from 'react';
import { Alert, Box, Snackbar } from '@mui/material';
import { Command, isAdminView } from '@concentration/contracts';
import { AdminPanel } from '../admin/AdminPanel';
import { GameScreen } from '../game/GameScreen';
import { GameErrorBoundary } from '../game/GameErrorBoundary';
import { navigate } from '../lib/routing';
import {
  clearSession,
  consumeFragmentToken,
  loadSession,
} from '../lib/session';
import { useRoom } from '../lib/useRoom';
import { ConnectionGate } from './ConnectionGate';

export function AdminPage({ code }: { code: string }) {
  const [token] = useState(() => {
    consumeFragmentToken(code, 'admin');
    return loadSession(code, 'admin')?.token ?? null;
  });
  const connection = useRoom(code, token);
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!token) {
    return (
      <Box sx={{ maxWidth: 520, mx: 'auto', p: 2 }}>
        <Alert severity="error">
          This device doesn't have the host link for room {code}. Open the
          private host link to manage this room.
        </Alert>
      </Box>
    );
  }

  const run = async (command: Command) => {
    const result = await connection.send(command);
    if (!result.ok) setError(result.error);
    return result.ok;
  };

  const forget = () => {
    clearSession(code, 'admin');
    navigate('/');
  };

  const view = connection.view;
  return (
    <ConnectionGate connection={connection} onForget={forget}>
      {view && isAdminView(view) && (
        <GameErrorBoundary>
          <GameScreen
            connection={connection}
            view={view}
            showSpoilers={showSpoilers}
            sidebar={
              <AdminPanel
                view={view}
                adminToken={token}
                run={run}
                showSpoilers={showSpoilers}
                setShowSpoilers={setShowSpoilers}
              />
            }
          />
        </GameErrorBoundary>
      )}
      <Snackbar
        open={!!error}
        autoHideDuration={5000}
        onClose={() => setError(null)}
      >
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      </Snackbar>
    </ConnectionGate>
  );
}
