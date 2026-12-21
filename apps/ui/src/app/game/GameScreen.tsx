import { ReactNode, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Snackbar,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Command,
  LastOutcome,
  RoomView,
  isAdminView,
} from '@concentration/contracts';
import { RoomConnection } from '../lib/useRoom';
import { AnswerForm } from './AnswerForm';
import { Board } from './Board';
import { GuessList } from './GuessList';
import { HowToPlayButton, WaitingRoomRules } from './HowToPlay';
import { MessageDialog } from './MessageDialog';
import { PlayersPanel } from './PlayersPanel';
import { TimerBar } from './TimerBar';
import { TurnBanner } from './TurnBanner';
import { Confetti } from './Confetti';
import { playChime, useSoundSetting } from '../lib/sound';

function describeOutcome(
  outcome: LastOutcome,
  name: (id: string) => string,
): string {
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

function StatusBanner({
  connection,
  view,
}: {
  connection: RoomConnection;
  view: RoomView;
}) {
  const me = view.players.find((p) => p.id === view.you.playerId);
  if (
    connection.status === 'reconnecting' ||
    connection.status === 'connecting'
  ) {
    return <Alert severity="warning">Connection lost. Reconnecting…</Alert>;
  }
  if (view.paused === 'admin')
    return <Alert severity="info">The host paused the game.</Alert>;
  if (view.paused === 'notEnoughPlayers') {
    return (
      <Alert severity="info">
        Paused: fewer than two players are connected. The host will resume when
        everyone is back.
      </Alert>
    );
  }
  if (me?.waiting)
    return (
      <Alert severity="info">You'll join at the start of the next round.</Alert>
    );
  return null;
}

/** Flags the tab title, chimes, and buzzes phones when the player's turn begins. */
function useTurnAlert(myTurn: boolean) {
  useEffect(() => {
    if (!myTurn) return;
    const title = document.title;
    document.title = '🔔 Your turn! — Family Concentration';
    navigator.vibrate?.(200);
    playChime();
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

export function GameScreen({
  connection,
  view,
  sidebar,
  showSpoilers,
}: GameScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const round = view.round;
  const name = (id: string) =>
    view.players.find((p) => p.id === id)?.nickname ?? 'Someone';
  const myTurn =
    !!round &&
    !!view.you.playerId &&
    round.activePlayerId === view.you.playerId &&
    !view.paused;

  useTurnAlert(myTurn);
  const [soundOn, toggleSound] = useSoundSetting();

  const send = async (command: Command) => {
    const result = await connection.send(command);
    if (!result.ok) setError(result.error);
    return result.ok;
  };

  const bigPrize =
    round &&
    view.awards.find((a) => a.round === round.number && a.kind === 'big');
  const spoilers =
    showSpoilers && isAdminView(view)
      ? (view.admin.roundLayout ?? undefined)
      : undefined;

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, maxWidth: 1500, mx: 'auto' }}>
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          mb: 1,
        }}
      >
        <Typography variant="h5" component="h1">
          Family Concentration <Chip label={`Room ${view.code}`} size="small" />
          {round && (
            <Chip label={`Round ${round.number}`} size="small" sx={{ ml: 1 }} />
          )}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Tooltip title={soundOn ? 'Turn chime on' : 'Turn chime off'}>
            <IconButton
              onClick={toggleSound}
              aria-label={
                soundOn ? 'Turn off the turn chime' : 'Turn on the turn chime'
              }
              aria-pressed={soundOn}
            >
              <span aria-hidden>{soundOn ? '🔔' : '🔕'}</span>
            </IconButton>
          </Tooltip>
          {round && <HowToPlayButton />}
          {view.meetingLink && (
            <Button
              variant="outlined"
              href={view.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              Join Call
            </Button>
          )}
        </Stack>
      </Stack>

      <Stack spacing={1} sx={{ mb: 1 }}>
        <StatusBanner connection={connection} view={view} />
      </Stack>

      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          justifyContent: 'center',
          alignItems: 'flex-start',
          gap: { xs: 2, md: 3 },
        }}
      >
        <Box
          sx={{
            width: {
              xs: '100%',
              // As big as the screen allows: the board is 6:5 and the header, banner and timer take about 290px.
              md: `min(calc(100vw - ${sidebar ? 470 : 380}px), max(560px, calc((100vh - 290px) * 1.2)))`,
            },
            flexShrink: 1,
            minWidth: 0,
          }}
        >
          {!round ? (
            <>
              <Alert severity="info">
                Waiting for the host to start the game…
              </Alert>
              <WaitingRoomRules />
            </>
          ) : (
            <>
              <Box aria-live="polite" sx={{ mb: 1, minHeight: 32 }}>
                {round.phase === 'finished' ? (
                  <>
                    <Alert
                      severity="success"
                      icon={<span aria-hidden>🏆</span>}
                      sx={{ fontSize: '1.1rem', fontWeight: 600 }}
                    >
                      {round.winnerId && bigPrize
                        ? `${name(round.winnerId)} solved the puzzle and won the ${bigPrize.prizeName}!`
                        : 'The round has ended.'}
                    </Alert>
                    {round.winnerId && <Confetti key={round.number} />}
                  </>
                ) : (
                  round.activePlayerId && (
                    <TurnBanner
                      mine={myTurn}
                      title={
                        myTurn
                          ? round.phase === 'solving'
                            ? 'Solve the puzzle!'
                            : 'Your turn!'
                          : `${name(round.activePlayerId)}'s turn${round.phase === 'solving' ? ': solving!' : ''}`
                      }
                      detail={
                        [
                          myTurn
                            ? round.phase === 'solving'
                              ? round.endgame
                                ? 'Every square is uncovered. Type your guess below.'
                                : 'Type your guess below. You get one try.'
                              : round.phase === 'picking'
                                ? round.firstSelection
                                  ? 'Pick a second square.'
                                  : 'Pick two squares or solve the puzzle.'
                                : undefined
                            : undefined,
                          round.lastOutcome
                            ? describeOutcome(round.lastOutcome, name)
                            : undefined,
                        ]
                          .filter(Boolean)
                          .join(' · ') || undefined
                      }
                      action={
                        myTurn && round.phase === 'picking' ? (
                          <Button
                            variant="contained"
                            color="secondary"
                            size="large"
                            sx={{
                              flexShrink: 0,
                              border: '2px solid rgba(255,255,255,0.7)',
                              '&.Mui-disabled': {
                                color: 'rgba(255,255,255,0.6)',
                                borderColor: 'rgba(255,255,255,0.35)',
                                bgcolor: 'transparent',
                              },
                            }}
                            disabled={round.firstSelection !== null}
                            onClick={() => send({ type: 'chooseSolve' })}
                          >
                            Solve the puzzle
                          </Button>
                        ) : undefined
                      }
                    />
                  )
                )}
              </Box>

              {round.timer &&
                round.timer.kind !== 'resolve' &&
                round.phase !== 'finished' && (
                  <TimerBar
                    timer={round.timer}
                    serverNow={connection.serverNow}
                  />
                )}

              {round.activeModifiers.length > 0 &&
                round.phase !== 'finished' && (
                  <Alert
                    severity="warning"
                    icon={<span aria-hidden>❓</span>}
                    sx={{ mb: 1, py: 0, alignItems: 'center' }}
                  >
                    <strong>Mystery modifier: </strong>
                    {round.activeModifiers.join(' · ')}
                  </Alert>
                )}

              {myTurn && round.phase === 'solving' && (
                <AnswerForm
                  key={round.number}
                  onSubmit={(answer) => send({ type: 'submitAnswer', answer })}
                />
              )}

              <Board
                puzzleImage={round.puzzleImage}
                squares={round.squares}
                canSelect={myTurn && round.phase === 'picking'}
                onSelect={(square) => send({ type: 'selectSquare', square })}
                spoilers={spoilers}
              />
            </>
          )}
        </Box>
        <Box
          sx={{ width: { xs: '100%', md: sidebar ? 420 : 320 }, flexShrink: 0 }}
        >
          {sidebar}
          <PlayersPanel view={view} />
          {round && <GuessList guesses={round.guesses ?? []} />}
        </Box>
      </Box>

      {round?.message && (
        <MessageDialog
          message={round.message}
          playerName={name(round.message.playerId)}
          canDismiss={myTurn || view.you.isAdmin}
          onDismiss={() =>
            send(
              myTurn
                ? { type: 'dismissMessage' }
                : { type: 'adminDismissMessage' },
            )
          }
        />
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
    </Box>
  );
}
