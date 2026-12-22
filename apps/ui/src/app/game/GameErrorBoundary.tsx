import { Component, ErrorInfo, ReactNode } from 'react';
import { Alert, Box, Button } from '@mui/material';

/**
 * If the game screen fails to draw, show a reload button instead of a blank
 * page. The room connection lives above this boundary, so the player stays
 * connected (and the game doesn't pause) while they reload.
 */
export class GameErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Game screen error', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <Box sx={{ p: 3, maxWidth: 520, mx: 'auto' }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => window.location.reload()}>
              Reload
            </Button>
          }
        >
          Something went wrong showing the game. You're still in the room.
          Reload to continue.
        </Alert>
      </Box>
    );
  }
}
