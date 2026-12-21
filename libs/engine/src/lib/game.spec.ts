import {
  CARD_CATALOG,
  MESSAGE_AUTO_DISMISS_MS,
  PICK_MS,
  RESOLVE_PAIR_MS,
  SOLVE_MS,
  normalizeAnswer,
} from '@concentration/contracts';
import { DEFAULT_PRIZES, findPuzzle } from './catalog';
import {
  addPlayer,
  applyAdminCommand,
  applyPlayerCommand,
  applyTimeout,
  createGame,
  nextDeadline,
  recoverAfterRestart,
  setConnected,
} from './game';
import { validateLayout } from './layout';
import { projectView } from './projection';
import { Actor, EngineContext, EngineResult, GameState } from './types';

const ADMIN: Actor = { playerId: null, isAdmin: true };

function makeCtx(): EngineContext & { advance: (ms: number) => void } {
  let id = 0;
  let seed = 42;
  const ctx = {
    now: 1_000_000,
    random: () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    },
    newId: () => `id-${++id}`,
    advance: (ms: number) => {
      ctx.now += ms;
    },
  };
  return ctx;
}

function ok(result: EngineResult): GameState {
  if (!result.ok) throw new Error(`Expected success: ${result.error}`);
  return result.state;
}

function error(result: EngineResult): string {
  if (result.ok) throw new Error('Expected failure');
  return result.error;
}

function setup(playerCount = 3) {
  const ctx = makeCtx();
  let state = createGame('ROOM01', ctx);
  const ids: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    const result = addPlayer(state, `Player ${i + 1}`, ctx);
    state = ok(result);
    ids.push(result.playerId as string);
    state = ok(setConnected(state, ids[i], true, ctx));
  }
  state = ok(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx));
  return { ctx, state, ids };
}

const actor = (playerId: string | null): Actor => ({ playerId, isAdmin: false });
const active = (state: GameState) => state.round?.activePlayerId as string;

function play(state: GameState, ctx: EngineContext, command: Parameters<typeof applyPlayerCommand>[2]) {
  return applyPlayerCommand(state, actor(active(state)), command, ctx);
}

/** 1-based square numbers for a matching pair, a non-matching pair, and the mystery. */
function squares(state: GameState) {
  const cards = state.round?.squares ?? [];
  const covered = cards
    .map((s, i) => ({ ...s, n: i + 1 }))
    .filter((s) => !s.revealed && s.cardId);
  const first = covered[0];
  const match = covered.find((s) => s.n !== first.n && s.cardId === first.cardId);
  const mismatch = covered.find((s) => s.cardId !== first.cardId);
  const mystery = cards.findIndex((s) => s.cardId === null) + 1;
  return { first: first.n, match: match?.n, mismatch: mismatch?.n, mystery };
}

function timeout(state: GameState, ctx: ReturnType<typeof makeCtx>, ms: number) {
  ctx.advance(ms);
  return applyTimeout(state, ctx).state;
}

function matchPair(state: GameState, ctx: ReturnType<typeof makeCtx>) {
  const { first, match } = squares(state);
  state = ok(play(state, ctx, { type: 'selectSquare', square: first }));
  state = ok(play(state, ctx, { type: 'selectSquare', square: match as number }));
  return timeout(state, ctx, RESOLVE_PAIR_MS);
}

describe('round setup', () => {
  it('requires two connected players and a valid configuration', () => {
    const ctx = makeCtx();
    let state = createGame('ROOM01', ctx);
    const added = addPlayer(state, 'Solo', ctx);
    state = ok(setConnected(ok(added), added.playerId as string, true, ctx));
    expect(error(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx))).toMatch(/two connected/);

    expect(error(applyAdminCommand(state, ADMIN, { type: 'configure', config: { modifiers: [] } }, ctx))).toMatch(/modifier/);
    const badLayout = structuredClone(state);
    badLayout.config.layout = badLayout.config.layout.slice(1);
    expect(error(applyAdminCommand(badLayout, ADMIN, { type: 'startRound' }, ctx))).toMatch(/25 squares/);
  });

  it('rejects duplicate nicknames and adds late arrivals to the end of the current turn order', () => {
    const { ctx, state } = setup(2);
    expect(error(addPlayer(state, '  player 1 ', ctx))).toMatch(/taken/);

    const late = addPlayer(state, 'Late', ctx);
    let lateState = ok(late);
    const lateId = late.playerId as string;
    expect(lateState.players.find((p) => p.id === lateId)?.waiting).toBe(false);
    expect(lateState.round?.turnOrder).toEqual([...(state.round?.turnOrder ?? []), lateId]);

    // Once connected, they get a turn after everyone already playing.
    lateState = ok(setConnected(lateState, lateId, true, ctx));
    lateState = ok(play(lateState, ctx, { type: 'chooseSolve' }));
    lateState = ok(play(lateState, ctx, { type: 'submitAnswer', answer: 'nope' }));
    lateState = ok(play(lateState, ctx, { type: 'chooseSolve' }));
    lateState = ok(play(lateState, ctx, { type: 'submitAnswer', answer: 'nope again' }));
    expect(active(lateState)).toBe(lateId);
  });

  it('never repeats the previous round\'s turn order', () => {
    const { ctx, state: start } = setup(2);
    let state = start;
    for (let i = 0; i < 6; i++) {
      const previous = [...(state.round?.turnOrder ?? [])];
      state = ok(applyAdminCommand(state, ADMIN, { type: 'endRound' }, ctx));
      state = ok(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx));
      expect(state.round?.turnOrder).not.toEqual(previous);
      expect([...(state.round?.turnOrder ?? [])].sort()).toEqual([...previous].sort());
    }
  });

  it('only lets the administrator move pairs, never the mystery square', () => {
    const ctx = makeCtx();
    const state = createGame('ROOM01', ctx);
    const layout = [...state.config.layout];
    const mystery = layout.indexOf(null);
    const other = mystery === 0 ? 1 : 0;
    const moved = [...layout];
    [moved[mystery], moved[other]] = [moved[other], moved[mystery]];
    expect(error(applyAdminCommand(state, ADMIN, { type: 'configure', config: { layout: moved } }, ctx))).toMatch(/mystery/);
    expect(error(applyAdminCommand(state, actor('x'), { type: 'shuffleLayout' }, ctx))).toMatch(/Administrator/);
  });
});

describe('turns', () => {
  it('awards a prize on a match, then gives the same player a fresh decision timer', () => {
    const { ctx, state: start } = setup();
    const player = active(start);
    const left = (s: typeof start) => Object.values(s.round?.prizesLeft ?? {}).reduce((sum, n) => sum + n, 0);
    const configured = start.config.prizes.reduce((sum, p) => sum + p.quantity, 0);
    expect(left(start)).toBe(configured);

    let state = matchPair(start, ctx);
    expect(state.round?.phase).toBe('prizeMessage');
    expect(state.awards).toHaveLength(1);
    expect(state.awards[0]).toMatchObject({ playerId: player, kind: 'match' });
    expect(left(state)).toBe(configured - 1);
    // The configured amounts are the per-round stock and never go down.
    expect(state.config.prizes.reduce((sum, p) => sum + p.quantity, 0)).toBe(configured);

    state = ok(play(state, ctx, { type: 'dismissMessage' }));
    expect(active(state)).toBe(player);
    expect(state.round?.phase).toBe('picking');
    expect(nextDeadline(state)).toBe(ctx.now + PICK_MS);
  });

  it('hides a mismatched pair and advances the turn', () => {
    const { ctx, state: start } = setup();
    const { first, mismatch } = squares(start);
    let state = ok(play(start, ctx, { type: 'selectSquare', square: first }));
    state = ok(play(state, ctx, { type: 'selectSquare', square: mismatch as number }));

    const third = squares(state).match as number;
    expect(error(play(state, ctx, { type: 'selectSquare', square: third }))).toMatch(/right now/);

    state = timeout(state, ctx, RESOLVE_PAIR_MS);
    expect(active(state)).toBe(start.round?.turnOrder[1]);
    expect(state.round?.squares.every((s) => !s.revealed)).toBe(true);
    expect(state.round?.lastOutcome).toEqual({ kind: 'mismatch', playerId: active(start) });
  });

  it('rejects commands from players whose turn it is not', () => {
    const { ctx, state } = setup();
    const other = state.round?.turnOrder[1] as string;
    expect(error(applyPlayerCommand(state, actor(other), { type: 'chooseSolve' }, ctx))).toMatch(/your turn/);
  });

  it('hides an exposed card and advances when picking time runs out', () => {
    const { ctx, state: start } = setup();
    let state = ok(play(start, ctx, { type: 'selectSquare', square: squares(start).first }));
    ctx.advance(PICK_MS - 1);
    expect(applyTimeout(state, ctx).changed).toBe(false);
    state = timeout(state, ctx, 1);
    expect(state.round?.selections).toEqual([]);
    expect(active(state)).toBe(start.round?.turnOrder[1]);
    expect(state.round?.lastOutcome?.kind).toBe('timeout');
  });

  it('does not mutate the previous state', () => {
    const { ctx, state } = setup();
    const snapshot = JSON.stringify(state);
    play(state, ctx, { type: 'selectSquare', square: squares(state).first });
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('mystery square', () => {
  it('pauses picking time, keeps the first selection, and resumes the remaining time', () => {
    const { ctx, state: start } = setup();
    const { first, match, mystery } = squares(start);
    let state = ok(play(start, ctx, { type: 'selectSquare', square: first }));
    ctx.advance(5_000);
    state = ok(play(state, ctx, { type: 'selectSquare', square: mystery }));
    expect(state.round?.phase).toBe('mysteryMessage');
    expect(state.round?.message?.kind).toBe('mystery');
    expect(state.round?.activeModifiers).toHaveLength(1);
    expect(nextDeadline(state)).toBeNull();

    ctx.advance(60_000);
    state = ok(play(state, ctx, { type: 'dismissMessage' }));
    expect(nextDeadline(state)).toBe(ctx.now + PICK_MS - 5_000);
    expect(state.round?.selections).toEqual([first - 1]);

    state = ok(play(state, ctx, { type: 'selectSquare', square: match as number }));
    expect(state.round?.phase).toBe('resolving');
  });
});

describe('solving', () => {
  it('requires finishing a started pair before solving', () => {
    const { ctx, state: start } = setup();
    const state = ok(play(start, ctx, { type: 'selectSquare', square: squares(start).first }));
    expect(error(play(state, ctx, { type: 'chooseSolve' }))).toMatch(/pair/);
  });

  it('ends the turn on a wrong answer without removing earned prizes', () => {
    const { ctx, state: start } = setup();
    const player = active(start);
    let state = matchPair(start, ctx);
    state = ok(play(state, ctx, { type: 'dismissMessage' }));
    state = ok(play(state, ctx, { type: 'chooseSolve' }));
    expect(nextDeadline(state)).toBe(ctx.now + SOLVE_MS);

    state = ok(play(state, ctx, { type: 'submitAnswer', answer: 'not it' }));
    expect(active(state)).not.toBe(player);
    expect(state.awards.filter((a) => a.playerId === player)).toHaveLength(1);
  });

  it('awards the big prize for an accepted answer and ends the round', () => {
    const { ctx, state: start } = setup();
    const answer = findPuzzle(start.round?.puzzleId as string)?.answers[0] as string;
    let state = ok(play(start, ctx, { type: 'chooseSolve' }));
    state = ok(play(state, ctx, { type: 'submitAnswer', answer: ` ${answer.toUpperCase()}! ` }));
    expect(state.round?.phase).toBe('finished');
    expect(state.round?.winnerId).toBe(active(start));
    expect(state.awards[state.awards.length - 1]).toMatchObject({ kind: 'big', prizeName: state.config.bigPrize.name });
  });

  it('counts a solving timeout as a wrong answer', () => {
    const { ctx, state: start } = setup();
    let state = ok(play(start, ctx, { type: 'chooseSolve' }));
    state = timeout(state, ctx, SOLVE_MS);
    expect(active(state)).toBe(start.round?.turnOrder[1]);
  });

  it('lets the administrator accept a disputed answer', () => {
    const { ctx, state: start } = setup();
    const player = active(start);
    let state = ok(play(start, ctx, { type: 'chooseSolve' }));
    state = ok(play(state, ctx, { type: 'submitAnswer', answer: 'close enough' }));
    state = ok(applyAdminCommand(state, ADMIN, { type: 'acceptLastAnswer' }, ctx));
    expect(state.round?.winnerId).toBe(player);
    expect(state.log.some((entry) => entry.message.includes('accepted'))).toBe(true);
    expect(state.round?.guesses).toEqual([
      expect.objectContaining({ playerId: player, answer: 'close enough', correct: true }),
    ]);
  });

  it('keeps a running list of every guess for everyone to see', () => {
    const { ctx, state: start, ids } = setup();
    const answer = findPuzzle(start.round?.puzzleId as string)?.answers[0] as string;
    const [first, second] = start.round?.turnOrder as string[];
    let state = ok(play(start, ctx, { type: 'chooseSolve' }));
    state = ok(play(state, ctx, { type: 'submitAnswer', answer: 'wrong one' }));
    state = ok(play(state, ctx, { type: 'chooseSolve' }));
    state = ok(play(state, ctx, { type: 'submitAnswer', answer }));

    const view = projectView(state, { playerId: ids[2], isAdmin: false }, 1, ctx.now);
    expect(view.round?.guesses).toEqual([
      expect.objectContaining({ playerId: first, answer: 'wrong one', correct: false }),
      expect.objectContaining({ playerId: second, answer, correct: true }),
    ]);

    // A new round starts with an empty list.
    state = ok(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx));
    expect(state.round?.guesses).toEqual([]);
  });

  it('shows everyone which character was matched', () => {
    const { ctx, state: start, ids } = setup();
    const state = matchPair(start, ctx);
    const message = state.round?.message;
    expect(message).toMatchObject({ kind: 'prize' });
    const cardId = message?.kind === 'prize' ? message.cardId : undefined;
    expect(cardId).toBeTruthy();
    const view = projectView(state, { playerId: ids[2], isAdmin: false }, 1, ctx.now);
    expect(view.round?.message).toMatchObject({ kind: 'prize', cardImage: expect.stringContaining('/Characters/') });
  });

  it('treats rooms stored before guesses existed as having none', () => {
    const { ctx, state: start, ids } = setup();
    const state = structuredClone(start);
    delete state.round?.guesses;
    expect(projectView(state, { playerId: ids[0], isAdmin: false }, 1, ctx.now).round?.guesses).toEqual([]);
  });
});

describe('endgame', () => {
  function revealAllNormalSquares(state: GameState) {
    state.round?.squares.forEach((square) => {
      if (square.cardId) square.revealed = true;
    });
  }

  it('gives the first solving attempt to whoever uncovers the last square', () => {
    const { ctx, state: start } = setup();
    let state = structuredClone(start);
    const { first, match } = squares(state);
    revealAllNormalSquares(state);
    state.round?.squares.forEach((square, i) => {
      if (i === first - 1 || i === (match as number) - 1) square.revealed = false;
    });
    const mystery = state.round?.squares.find((s) => s.cardId === null);
    if (mystery) mystery.revealed = true;

    const player = active(state);
    state = matchPair(state, ctx);
    state = ok(play(state, ctx, { type: 'dismissMessage' }));
    expect(active(state)).toBe(player);
    expect(state.round).toMatchObject({ phase: 'solving', endgame: true });
  });

  it('starts the endgame when the mystery square is the last one uncovered', () => {
    const { ctx, state: start } = setup();
    let state = structuredClone(start);
    revealAllNormalSquares(state);
    state = ok(play(state, ctx, { type: 'selectSquare', square: squares(start).mystery }));
    state = ok(play(state, ctx, { type: 'dismissMessage' }));
    expect(state.round).toMatchObject({ phase: 'solving', endgame: true });
    expect(nextDeadline(state)).toBe(ctx.now + SOLVE_MS);
  });
});

describe('prizes', () => {
  it('clears won prizes and refills the pool when a new round starts', () => {
    const { ctx, state: start } = setup();
    let state = matchPair(start, ctx);
    expect(state.awards).toHaveLength(1);

    state = ok(applyAdminCommand(state, ADMIN, { type: 'endRound' }, ctx));
    expect(state.awards).toHaveLength(1); // still shown on the results screen
    state = ok(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx));
    expect(state.awards).toEqual([]);
    expect(state.round?.prizesLeft).toEqual(
      Object.fromEntries(state.config.prizes.map((p) => [p.id, p.quantity])),
    );
  });

  it('hands out exactly the configured prizes when every pair is matched', () => {
    const { ctx, state: start } = setup();
    let state = start;
    for (let i = 0; i < 12; i++) {
      state = matchPair(state, ctx);
      state = ok(play(state, ctx, { type: 'dismissMessage' }));
    }
    const counts: Record<string, number> = {};
    for (const award of state.awards) counts[award.prizeName] = (counts[award.prizeName] ?? 0) + 1;
    expect(counts).toEqual(Object.fromEntries(DEFAULT_PRIZES.map((p) => [p.name, p.quantity])));
  });

  it('shows a plain match, with no award, once the round\'s prizes run out', () => {
    const { ctx, state: start } = setup();
    let state = ok(applyAdminCommand(start, ADMIN, { type: 'configure', config: { prizes: [] } }, ctx));
    state = ok(applyAdminCommand(state, ADMIN, { type: 'endRound' }, ctx));
    state = ok(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx));
    const player = active(state);
    state = matchPair(state, ctx);
    expect(state.awards).toEqual([]);
    expect(state.round?.phase).toBe('prizeMessage');
    expect(state.round?.message).toMatchObject({ kind: 'prize', playerId: player, cardId: expect.any(String) });
    expect(state.round?.message).not.toHaveProperty('prizeName', expect.anything());
    expect(JSON.stringify(state)).not.toMatch(/No prize left/);
  });

  it('starts stored rounds without a per-round pool from the full pool', () => {
    const { ctx, state: start } = setup();
    const state = structuredClone(start);
    delete state.round?.prizesLeft;
    const after = matchPair(state, ctx);
    expect(after.awards[0]).toMatchObject({ kind: 'match' });
  });
});

describe('prize editing', () => {
  it('applies per-round amount edits from the next round', () => {
    const { ctx, state: start } = setup();
    const first = start.config.prizes[0];
    let state = ok(applyAdminCommand(start, ADMIN, {
      type: 'configure',
      config: { prizes: [{ ...first, quantity: 7, previousQuantity: first.quantity }] },
    }, ctx));
    expect(state.config.prizes).toEqual([expect.objectContaining({ id: first.id, quantity: 7 })]);
    expect(state.round?.prizesLeft?.[first.id]).toBe(first.quantity); // this round is unchanged
    state = ok(applyAdminCommand(state, ADMIN, { type: 'endRound' }, ctx));
    state = ok(applyAdminCommand(state, ADMIN, { type: 'startRound' }, ctx));
    expect(state.round?.prizesLeft).toEqual({ [first.id]: 7 });
  });
});

describe('connections and pausing', () => {
  it('skips disconnected players', () => {
    const { ctx, state: start } = setup();
    const [, second, third] = start.round?.turnOrder as string[];
    let state = ok(setConnected(start, second, false, ctx));
    state = ok(play(state, ctx, { type: 'chooseSolve' }));
    state = ok(play(state, ctx, { type: 'submitAnswer', answer: 'nope' }));
    expect(active(state)).toBe(third);
  });

  it('auto-pauses below two connected players and resumes only when the administrator says so', () => {
    const { ctx, state: start } = setup(2);
    const other = start.round?.turnOrder[1] as string;
    ctx.advance(5_000);
    let state = ok(setConnected(start, other, false, ctx));
    expect(state.paused).toBe('notEnoughPlayers');
    expect(nextDeadline(state)).toBeNull();
    expect(error(applyAdminCommand(state, ADMIN, { type: 'resume' }, ctx))).toMatch(/two players/);

    state = ok(setConnected(state, other, true, ctx));
    expect(state.paused).toBe('notEnoughPlayers');
    ctx.advance(60_000);
    state = ok(applyAdminCommand(state, ADMIN, { type: 'resume' }, ctx));
    expect(nextDeadline(state)).toBe(ctx.now + PICK_MS - 5_000);
  });

  it('lets a disconnected solver time out and skips them afterwards', () => {
    const { ctx, state: start } = setup();
    const [solver, second, third] = start.round?.turnOrder as string[];
    let state = ok(play(start, ctx, { type: 'chooseSolve' }));
    state = ok(setConnected(state, solver, false, ctx));
    state = timeout(state, ctx, SOLVE_MS);
    expect(active(state)).toBe(second);
    state = ok(applyAdminCommand(state, ADMIN, { type: 'skipTurn' }, ctx));
    expect(active(state)).toBe(third);
    state = ok(applyAdminCommand(state, ADMIN, { type: 'skipTurn' }, ctx));
    expect(active(state)).toBe(second);
  });

  it('auto-dismisses a message when the active player disconnects', () => {
    const { ctx, state: start } = setup();
    let state = matchPair(start, ctx);
    state = ok(setConnected(state, active(state), false, ctx));
    expect(nextDeadline(state)).toBe(ctx.now + MESSAGE_AUTO_DISMISS_MS);
    state = timeout(state, ctx, MESSAGE_AUTO_DISMISS_MS);
    expect(state.round?.phase).toBe('picking');
  });
});

describe('projection', () => {
  it('never sends covered card identities or answers to players', () => {
    const { ctx, state: start } = setup();
    const state = ok(play(start, ctx, { type: 'selectSquare', square: squares(start).first }));
    const view = projectView(state, { playerId: active(state), isAdmin: false }, 1, ctx.now);
    const json = JSON.stringify(view);
    const answers = findPuzzle(state.round?.puzzleId as string)?.answers ?? [];

    expect(view.round?.squares.filter((s) => s.state === 'faceUp')).toHaveLength(1);
    expect(json).not.toMatch(/"cardId"|"layout"|"answers"/);
    answers.forEach((answer) => expect(normalizeAnswer(json)).not.toContain(normalizeAnswer(`"${answer}"`)));
    expect('admin' in view).toBe(false);

    const adminView = projectView(state, ADMIN, 1, ctx.now);
    expect('admin' in adminView && adminView.admin.roundLayout).toHaveLength(25);
  });
});

describe('card art', () => {
  it('uses 13 distinct characters, so no two pairs look alike', () => {
    expect(new Set(CARD_CATALOG.map((c) => c.image)).size).toBe(13);
  });

  it('gives boards saved with retired cards current characters, keeping pairs and the mystery square', () => {
    const { ctx, state: start } = setup();
    const saved = structuredClone(start);
    const oldIds = new Map<string, string>();
    const retire = (id: string | null) => {
      if (id === null) return null;
      if (!oldIds.has(id)) oldIds.set(id, `old-${oldIds.size + 1}`);
      return oldIds.get(id) as string;
    };
    saved.config.layout = saved.config.layout.map(retire);
    saved.round?.squares.forEach((sq) => (sq.cardId = retire(sq.cardId)));
    expect(validateLayout(saved.config.layout).length).toBeGreaterThan(0);

    const recovered = recoverAfterRestart(saved, ctx);
    expect(validateLayout(recovered.config.layout)).toEqual([]);
    const roundCards = recovered.round?.squares.map((sq) => sq.cardId) ?? [];
    expect(validateLayout(roundCards)).toEqual([]);
    // Same shape: squares that were a pair are still a pair, and the mystery square stays put.
    const before = saved.round?.squares.map((sq) => sq.cardId) ?? [];
    for (let i = 0; i < before.length; i++) {
      for (let j = i + 1; j < before.length; j++) {
        expect(roundCards[i] === roundCards[j]).toBe(before[i] === before[j]);
      }
    }
    expect(roundCards.indexOf(null)).toBe(before.indexOf(null));
  });

  it('leaves boards with current cards alone', () => {
    const { ctx, state } = setup();
    const recovered = recoverAfterRestart(state, ctx);
    expect(recovered.config.layout).toEqual(state.config.layout);
    expect(recovered.round?.squares).toEqual(state.round?.squares);
  });
});
