import { ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { RoomConnection } from '../lib/useRoom';

/** Handles connection states that block the game screen. */
export function ConnectionGate({
  connection,
  onForget,
  children,
}: {
  connection: RoomConnection;
  onForget: () => void;
  children: ReactNode;
}) {
  const { status, view } = connection;
  const box = (content: ReactNode) => <Box sx={{ maxWidth: 520, mx: 'auto', p: 2 }}>{content}</Box>;
  if (status === 'replaced') {
    return box(
      <Alert severity="warning" action={<Button onClick={connection.reconnect}>Use this tab</Button>}>
        This game is open in another tab or device.
      </Alert>,
    );
  }
  if (status === 'removed') {
    return box(<Alert severity="error" action={<Button onClick={onForget}>OK</Button>}>The host removed you from this room.</Alert>);
  }
  if (status === 'unauthorized') {
    return box(
      <Alert severity="error" action={<Button onClick={onForget}>Start over</Button>}>
        This room or your saved session is no longer valid. Ask the host for a new link if you were already playing.
      </Alert>,
    );
  }
  if (!view) return box(<CircularProgress aria-label="Connecting" />);
  return children;
}
