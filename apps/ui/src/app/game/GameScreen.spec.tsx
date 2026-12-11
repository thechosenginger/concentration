import { fireEvent, render, screen } from '@testing-library/react';
import { RoomView, RoundView } from '@concentration/contracts';
import { RoomConnection } from '../lib/useRoom';
import { GameScreen } from './GameScreen';

const round: RoundView = {
  number: 1,
  phase: 'picking',
  puzzleImage: '/p.png',
  squares: Array.from({ length: 25 }, (_, i) => ({ square: i + 1, state: 'covered' as const })),
  turnOrder: ['ann', 'bob'],
  activePlayerId: 'ann',
  firstSelection: null,
  endgame: false,
  timer: { kind: 'pick', deadline: null, remainingMs: 15_000, totalMs: 15_000 },
  message: null,
  activeModifiers: [],
  winnerId: null,
  lastOutcome: null,
};

function view(overrides: Partial<RoomView> = {}): RoomView {
  return {
    code: 'ABC123',
    version: 3,
    serverNow: 0,
    meetingLink: 'https://zoom.us/j/1',
    paused: null,
    players: [
      { id: 'ann', nickname: 'Ann', connected: true, waiting: false, isAdmin: false },
      { id: 'bob', nickname: 'Bob', connected: true, waiting: false, isAdmin: false },
      { id: 'cy', nickname: 'Cy', connected: true, waiting: true, isAdmin: false },
    ],
    round,
    awards: [],
    you: { playerId: 'ann', isAdmin: false },
    ...overrides,
  };
}

function connection(): RoomConnection {
  return {
    view: null,
    status: 'connected',
    send: jest.fn().mockResolvedValue({ ok: false, error: "It isn't your turn." }),
    serverNow: () => 0,
    reconnect: jest.fn(),
  };
}

describe('GameScreen', () => {
  it('offers actions only to the active player and reports rejections', async () => {
    const conn = connection();
    const { rerender } = render(<GameScreen connection={conn} view={view()} />);
    expect(screen.getByText('Your turn! Pick two squares or solve.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Join Call' })).toHaveAttribute('href', 'https://zoom.us/j/1');

    fireEvent.click(screen.getByRole('button', { name: 'Solve the puzzle' }));
    expect(conn.send).toHaveBeenCalledWith({ type: 'chooseSolve' });
    expect(await screen.findByText("It isn't your turn.")).toBeInTheDocument();

    rerender(<GameScreen connection={conn} view={view({ you: { playerId: 'bob', isAdmin: false } })} />);
    expect(screen.getByText("Ann's turn")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Solve the puzzle' })).toBeNull();
  });

  it('tells late arrivals they are waiting and shows pauses', () => {
    render(<GameScreen connection={connection()} view={view({ you: { playerId: 'cy', isAdmin: false } })} />);
    expect(screen.getByText(/join at the start of the next round/)).toBeInTheDocument();
  });

  it('disables actions while paused', () => {
    render(<GameScreen connection={connection()} view={view({ paused: 'notEnoughPlayers' })} />);
    expect(screen.getByText(/fewer than two players are connected/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Solve the puzzle' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Square 1' })).toBeDisabled();
  });
});
