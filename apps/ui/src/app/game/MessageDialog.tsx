import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { MessageView } from '@concentration/contracts';

interface MessageDialogProps {
  message: MessageView;
  playerName: string;
  canDismiss: boolean;
  onDismiss: () => void;
}

export function MessageDialog({ message, playerName, canDismiss, onDismiss }: MessageDialogProps) {
  const isPrize = message.kind === 'prize';
  return (
    <Dialog open aria-labelledby="game-message-title">
      <DialogTitle id="game-message-title">
        {isPrize ? `🎉 ${playerName} found a match!` : `❓ ${playerName} found the mystery square!`}
      </DialogTitle>
      <DialogContent>
        {isPrize ? (
          <>
            {message.prizeName && (
              <Typography variant="h5" component="p" gutterBottom>{message.prizeName}</Typography>
            )}
            {message.description && <Typography>{message.description}</Typography>}
          </>
        ) : (
          <>
            <Typography variant="h6" component="p">{message.instruction}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              The turn timer is paused and resumes after you continue.
            </Typography>
          </>
        )}
        {!canDismiss && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Waiting for {playerName} to continue…
          </Typography>
        )}
      </DialogContent>
      {canDismiss && (
        <DialogActions>
          <Button variant="contained" onClick={onDismiss} autoFocus>Continue</Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
