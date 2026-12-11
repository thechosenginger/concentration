import { Box, LinearProgress, Typography } from '@mui/material';
import { TimerView } from '@concentration/contracts';
import { useNow } from '../lib/useNow';

const LABELS: Record<TimerView['kind'], string> = {
  pick: 'Pick or solve',
  solve: 'Solve',
  resolve: 'Checking pair',
  message: 'Auto-dismiss',
};

export function TimerBar({ timer, serverNow }: { timer: TimerView; serverNow: () => number }) {
  const running = timer.deadline !== null;
  const now = useNow(serverNow, running);
  const remainingMs = running ? Math.max(0, (timer.deadline as number) - now) : timer.remainingMs;
  const seconds = Math.ceil(remainingMs / 1000);
  return (
    <Box sx={{ my: 1 }}>
      <Typography variant="body2" sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{LABELS[timer.kind]}{running ? '' : ' (paused)'}</span>
        <strong aria-label={`${seconds} seconds left`}>{seconds}s</strong>
      </Typography>
      <LinearProgress
        variant="determinate"
        value={Math.min(100, (remainingMs / timer.totalMs) * 100)}
        color={seconds <= 5 ? 'secondary' : 'primary'}
        sx={{ height: 8, borderRadius: 4 }}
      />
    </Box>
  );
}
