import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RoomView, RoundView } from '@concentration/contracts';
import { RoomConnection } from '../lib/useRoom';
import { GameScreen } from './GameScreen';

const round: RoundView = {
  number: 1,
  phase: 'picking',
  puzzleImage: '/p.png',
  squares: Array.from({ length: 25 }, (_, i) => ({
    square: i + 1,
    state: 'covered' as const,
  })),
  turnOrder: ['ann', 'bob'],
  activePlayerId: 'ann',
  firstSelection: null,
  endgame: false,
  timer: { kind: 'pick', deadline: null, remainingMs: 15_000, totalMs: 15_000 },
  message: null,
  activeModifiers: [],
  winnerId: null,
  lastOutcome: null,
  guesses: [],
};

function view(overrides: Partial<RoomView> = {}): RoomView {
  return {
    code: 'ABC123',
    version: 3,
    serverNow: 0,
    meetingLink: 'https://zoom.us/j/1',
    paused: null,
    players: [
      {
        id: 'ann',
        nickname: 'Ann',
        connected: true,
        waiting: false,
        isAdmin: false,
      },
      {
        id: 'bob',
        nickname: 'Bob',
        connected: true,
        waiting: false,
        isAdmin: false,
      },
      {
        id: 'cy',
        nickname: 'Cy',
        connected: true,
        waiting: true,
        isAdmin: false,
      },
    ],
    round,
    awards: [],
    you: { playerId: 'ann', isAdmin: false },
    ...overrides,
  };
}

function connection(overrides: Partial<RoomConnection> = {}): RoomConnection {
  return {
    view: null,
    status: 'connected',
    send: jest
      .fn()
      .mockResolvedValue({ ok: false, error: "It isn't your turn." }),
    ...overrides,
    serverNow: () => 0,
    reconnect: jest.fn(),
  };
}

describe('GameScreen', () => {
  it('offers actions only to the active player and reports rejections', async () => {
    const conn = connection();
    const { rerender } = render(<GameScreen connection={conn} view={view()} />);
    expect(screen.getByText(/Your turn!/)).toBeInTheDocument();
    expect(
      screen.getByText('Pick two squares or solve the puzzle.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Join Call' })).toHaveAttribute(
      'href',
      'https://zoom.us/j/1',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Solve the puzzle' }));
    expect(conn.send).toHaveBeenCalledWith({ type: 'chooseSolve' });
    expect(await screen.findByText("It isn't your turn.")).toBeInTheDocument();

    rerender(
      <GameScreen
        connection={conn}
        view={view({ you: { playerId: 'bob', isAdmin: false } })}
      />,
    );
    expect(screen.getByText("Ann's turn")).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Solve the puzzle' }),
    ).toBeNull();
  });

  it('tells late arrivals they are waiting and shows pauses', () => {
    render(
      <GameScreen
        connection={connection()}
        view={view({ you: { playerId: 'cy', isAdmin: false } })}
      />,
    );
    expect(
      screen.getByText(/join at the start of the next round/),
    ).toBeInTheDocument();
  });

  it('shows every puzzle guess, newest first', () => {
    const guesses = [
      {
        playerId: 'bob',
        nickname: 'Bob',
        answer: 'Tea time',
        correct: false,
        at: 1,
      },
      {
        playerId: 'ann',
        nickname: 'Ann',
        answer: 'Teabag',
        correct: false,
        at: 2,
      },
    ];
    render(
      <GameScreen
        connection={connection()}
        view={view({ round: { ...round, guesses } })}
      />,
    );
    const items = screen
      .getAllByRole('listitem')
      .filter((li) => li.closest('[aria-label="Puzzle guesses"]'));
    expect(items.map((li) => li.textContent)).toEqual([
      '“Teabag”Ann · Not it',
      '“Tea time”Bob · Not it',
    ]);
  });

  it('shows the mystery modifier above the board for the rest of the round', () => {
    const modifier = 'For the rest of the round, speak like a pirate.';
    const { rerender } = render(
      <GameScreen
        connection={connection()}
        view={view({ round: { ...round, activeModifiers: [modifier] } })}
      />,
    );
    const banner = screen
      .getByText('Mystery modifier:')
      .closest('[role="alert"]') as HTMLElement;
    expect(banner).toHaveTextContent(modifier);
    // It comes before the board, so phones see it without scrolling.
    const board = screen.getByRole('grid', { name: 'Game board' });
    expect(
      banner.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    rerender(
      <GameScreen
        connection={connection()}
        view={view({
          round: { ...round, activeModifiers: [modifier], phase: 'finished' },
        })}
      />,
    );
    expect(screen.queryByText('Mystery modifier:')).toBeNull();
  });

  it('hides the timer bar while a pair is being shown', () => {
    const resolving = {
      ...round,
      phase: 'resolving' as const,
      timer: {
        kind: 'resolve' as const,
        deadline: null,
        remainingMs: 3_000,
        totalMs: 3_000,
      },
    };
    const { rerender } = render(
      <GameScreen
        connection={connection()}
        view={view({ round: resolving })}
      />,
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
    rerender(<GameScreen connection={connection()} view={view()} />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows a plain match when the round has no prizes left', () => {
    const message = { kind: 'prize' as const, playerId: 'ann' };
    render(
      <GameScreen
        connection={connection()}
        view={view({
          round: { ...round, phase: 'prizeMessage', timer: null, message },
        })}
      />,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('found a match!');
    expect(dialog).not.toHaveTextContent(/prize left/i);
  });

  it('celebrates a match with the character, the prize and a Continue button', () => {
    const message = {
      kind: 'prize' as const,
      playerId: 'ann',
      prizeName: 'Gift card',
      cardImage: '/c/rudolph.jpg?v=2',
    };
    const send = jest.fn().mockResolvedValue({ ok: true });
    render(
      <GameScreen
        connection={connection({ send })}
        view={view({
          round: { ...round, phase: 'prizeMessage', timer: null, message },
        })}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Match!' });
    expect(dialog).toHaveTextContent('Ann found a match!');
    expect(dialog).toHaveTextContent('Gift card');
    expect(
      screen.getByRole('img', { name: 'The matched card' }),
    ).toHaveAttribute('src', '/c/rudolph.jpg?v=2');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(send).toHaveBeenCalledWith({ type: 'dismissMessage' });
  });

  it('tells other players who they are waiting for', () => {
    const message = {
      kind: 'prize' as const,
      playerId: 'ann',
      prizeName: '$5 Cash',
    };
    render(
      <GameScreen
        connection={connection()}
        view={view({
          you: { playerId: 'bob', isAdmin: false },
          round: { ...round, phase: 'prizeMessage', timer: null, message },
        })}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Waiting for Ann to continue…',
    );
  });

  it('shows the mystery instruction in its own pop-up', () => {
    const message = {
      kind: 'mystery' as const,
      playerId: 'ann',
      instruction: 'Speak like a pirate.',
    };
    render(
      <GameScreen
        connection={connection()}
        view={view({
          round: { ...round, phase: 'mysteryMessage', timer: null, message },
        })}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Mystery square!' });
    expect(dialog).toHaveTextContent('Ann found the mystery square!');
    expect(dialog).toHaveTextContent('Speak like a pirate.');
  });

  it('celebrates the winner with confetti', () => {
    const awards = [
      {
        id: 'b',
        playerId: 'ann',
        nickname: 'Ann',
        round: 1,
        kind: 'big' as const,
        prizeName: 'Big Prize',
        awardedAt: 0,
      },
    ];
    render(
      <GameScreen
        connection={connection()}
        view={view({
          awards,
          round: { ...round, phase: 'finished', timer: null, winnerId: 'ann' },
        })}
      />,
    );
    expect(
      screen.getByText('Ann solved the puzzle and won the Big Prize!'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('confetti')).toBeInTheDocument();
  });

  it('lets each player switch the turn chime off and on', () => {
    localStorage.clear();
    render(<GameScreen connection={connection()} view={view()} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Turn off the turn chime' }),
    );
    expect(localStorage.getItem('concentration.sound')).toBe('off');
    fireEvent.click(
      screen.getByRole('button', { name: 'Turn on the turn chime' }),
    );
    expect(localStorage.getItem('concentration.sound')).toBe('on');
  });

  it('shows the rules in the waiting room', () => {
    render(
      <GameScreen connection={connection()} view={view({ round: null })} />,
    );
    expect(
      screen.getByText('Waiting for the host to start the game…'),
    ).toBeInTheDocument();
    const rules = screen.getByRole('region', { name: 'How to play' });
    expect(rules).toHaveTextContent('15 seconds to pick two squares');
    expect(rules).toHaveTextContent('30 seconds and one guess');
    expect(rules).toHaveTextContent('face-up for 3 seconds');
    expect(screen.queryByRole('button', { name: 'How to play' })).toBeNull();
  });

  it('opens the rules from the header during a round', async () => {
    render(<GameScreen connection={connection()} view={view()} />);
    expect(screen.queryByRole('region', { name: 'How to play' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    const dialog = await screen.findByRole('dialog', { name: 'How to play' });
    expect(dialog).toHaveTextContent('mystery square');
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says when nobody has guessed yet', () => {
    render(<GameScreen connection={connection()} view={view()} />);
    expect(screen.getByText('No guesses yet.')).toBeInTheDocument();
  });

  it('disables actions while paused', () => {
    render(
      <GameScreen
        connection={connection()}
        view={view({ paused: 'notEnoughPlayers' })}
      />,
    );
    expect(
      screen.getByText(/fewer than two players are connected/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Solve the puzzle' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Square 1' })).toBeDisabled();
  });
});
