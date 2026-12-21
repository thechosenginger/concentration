import { ReactNode, useEffect, useState } from 'react';
import { Alert, AlertTitle, Box, Button, Chip, Snackbar, Stack, Typography } from '@mui/material';
import { Command, LastOutcome, RoomView, isAdminView } from '@concentration/contracts';
import { RoomConnection } from '../lib/useRoom';
import { AnswerForm } from './AnswerForm';
import { Board } from './Board';
import { GuessList } from './GuessList';
import { HowToPlayButton, WaitingRoomRules } from './HowToPlay';
import { MessageDialog } from './MessageDialog';
import { PlayersPanel } from './PlayersPanel';
import { TimerBar } from './TimerBar';

function describeOutcome(outcome: LastOutcome, name: (id: string) => string): string {
  const who = name(outcome.playerId);
  switch (outcome.kind) {
    case 'mismatch':
      return `${who} didn't find a match.`;
    case 'wrongAnswer':
      return `${who} guessed "${outcome.answer}" — not quite.`;
    case 'timeout':
      return `${who} ran out of time.`;
    case 'skipped':
      return `${who}'s turn was skipped.`;
    case 'solved':
      return `${who} solved it: "${outcome.answer}"!`;
  }
}

function StatusBanner({ connection, view }: { connection: RoomConnection; view: RoomView }) {
  const me = view.players.find((p) => p.id === view.you.playerId);
  if (connection.status === 'reconnecting' || connection.status === 'connecting') {
    return <Alert severity="warning">Connection lost. Reconnecting…</Alert>;
  }
  if (view.paused === 'admin') return <Alert severity="info">The host paused the game.</Alert>;
  if (view.paused === 'notEnoughPlayers') {
    return <Alert severity="info">Paused: fewer than two players are connected. The host will resume when everyone is back.</Alert>;
  }
  if (me?.waiting) return <Alert severity="info">You'll join at the start of the next round.</Alert>;
  return null;
}

/** Flags the tab title and buzzes phones when the player's turn begins. */
function useTurnAlert(myTurn: boolean) {
  useEffect(() => {
    if (!myTurn) return;
    const title = document.title;
    document.title = '🔔 Your turn! — Family Concentration';
    navigator.vibrate?.(200);
    return () => {
      document.title = title;
    };
  }, [myTurn]);
}

interface GameScreenProps {
  connection: RoomConnection;
  view: RoomView;
  /** Extra content shown beside the board (e.g. admin tools). */
  sidebar?: ReactNode;
  showSpoilers?: boolean;
}

export function GameScreen({ connection, view, sidebar, showSpoilers }: GameScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const round = view.round;
  const name = (id: string) => view.players.find((p) => p.id === id)?.nickname ?? 'Someone';
  const myTurn = !!round && !!view.you.playerId && round.activePlayerId === view.you.playerId && !view.paused;

  useTurnAlert(myTurn);

  const send = async (command: Command) => {
    const result = await connection.send(command);
    if (!result.ok) setError(result.error);
    return result.ok;
  };

  const bigPrize = round && view.awards.find((a) => a.round === round.number && a.kind === 'big');
  const spoilers = showSpoilers && isAdminView(view) ? view.admin.roundLayout ?? undefined : undefined;

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, maxWidth: 1400, mx: 'auto' }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="h5" component="h1">
          Family Concentration{' '}
          <Chip label={`Room ${view.code}`} size="small" />
          {round && <Chip label={`Round ${round.number}`} size="small" sx={{ ml: 1 }} />}
        </Typography>
        <Stack direction="row" spacing={1}>
          {round && <HowToPlayButton />}
          {view.meetingLink && (
            <Button variant="outlined" href={view.meetingLink} target="_blank" rel="noopener noreferrer">
              Join Call
            </Button>
          )}
        </Stack>
      </Stack>

      <Stack spacing={1} sx={{ mb: 1 }}>
        <StatusBanner connection={connection} view={view} />
      </Stack>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: sidebar ? '1fr 420px' : '1fr 300px' } }}>
        <Box>
          {!round ? (
            <>
              <Alert severity="info">Waiting for the host to start the game…</Alert>
              <WaitingRoomRules />
            </>
          ) : (
            <>
              <Box aria-live="polite" sx={{ mb: 1, minHeight: 32 }}>
                {round.phase === 'finished' ? (
                  <Alert severity="success">
                    {round.winnerId && bigPrize
                      ? `${name(round.winnerId)} solved the puzzle and won ${bigPrize.prizeName}!`
                      : 'The round has ended.'}
                  </Alert>
                ) : (
                  <Typography variant="h6" component="p">
                    {myTurn
                      ? round.phase === 'solving'
                        ? round.endgame ? 'Every square is uncovered — solve the puzzle!' : 'Solve the puzzle!'
                        : round.phase === 'picking'
                          ? round.firstSelection ? 'Pick a second square.' : 'Your turn! Pick two squares or solve.'
                          : 'Your turn.'
                      : round.activePlayerId
                        ? `${name(round.activePlayerId)}'s turn${round.phase === 'solving' ? ' — solving!' : ''}`
                        : ''}
                  </Typography>
                )}
                {round.lastOutcome && round.phase !== 'finished' && (
                  <Typography variant="body2" color="text.secondary">
                    {describeOutcome(round.lastOutcome, name)}
                  </Typography>
                )}
              </Box>

              {round.timer && round.timer.kind !== 'resolve' && round.phase !== 'finished' && (
                <TimerBar timer={round.timer} serverNow={connection.serverNow} />
              )}

              {round.activeModifiers.length > 0 && round.phase !== 'finished' && (
                <Alert severity="warning" icon={<span aria-hidden>❓</span>} sx={{ mb: 1 }}>
                  <AlertTitle>Mystery modifier in effect</AlertTitle>
                  {round.activeModifiers.length === 1 ? (
                    <Typography sx={{ fontWeight: 600 }}>{round.activeModifiers[0]}</Typography>
                  ) : (
                    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                      {round.activeModifiers.map((m, i) => (
                        <Typography component="li" key={i} sx={{ fontWeight: 600 }}>{m}</Typography>
                      ))}
                    </Box>
                  )}
                </Alert>
              )}

              {myTurn && round.phase === 'picking' && (
                <Button
                  variant="contained"
                  color="secondary"
                  sx={{ mb: 1 }}
                  disabled={round.firstSelection !== null}
                  onClick={() => send({ type: 'chooseSolve' })}
                >
                  Solve the puzzle
                </Button>
              )}
              {myTurn && round.phase === 'solving' && (
                <AnswerForm key={round.number} onSubmit={(answer) => send({ type: 'submitAnswer', answer })} />
              )}

              <Board
                puzzleImage={round.puzzleImage}
                squares={round.squares}
                canSelect={myTurn && round.phase === 'picking'}
                onSelect={(square) => send({ type: 'selectSquare', square })}
                spoilers={spoilers}
              />

              <GuessList guesses={round.guesses ?? []} />
            </>
          )}
        </Box>
        <Box>
          {sidebar}
          <PlayersPanel view={view} />
        </Box>
      </Box>

      {round?.message && (
        <MessageDialog
          message={round.message}
          playerName={name(round.message.playerId)}
          canDismiss={myTurn || view.you.isAdmin}
          onDismiss={() => send(myTurn ? { type: 'dismissMessage' } : { type: 'adminDismissMessage' })}
        />
      )}

      <Snackbar open={!!error} autoHideDuration={5000} onClose={() => setError(null)}>
        <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>
      </Snackbar>
    </Box>
  );
}
