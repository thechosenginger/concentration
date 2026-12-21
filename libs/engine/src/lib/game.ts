import {
  ANSWER_MAX_LENGTH,
  AdminCommand,
  BOARD_SIZE,
  MAX_PLAYERS,
  MESSAGE_AUTO_DISMISS_MS,
  MIN_PLAYERS,
  NICKNAME_MAX_LENGTH,
  PICK_MS,
  PlayerCommand,
  RESOLVE_PAIR_MS,
  RoomConfigInput,
  SOLVE_MS,
  TimerKind,
  isAcceptedAnswer,
} from '@concentration/contracts';
import {
  DEFAULT_BIG_PRIZE,
  DEFAULT_MODIFIERS,
  DEFAULT_PRIZES,
  PUZZLES,
  findPuzzle,
} from './catalog';
import { mysteryIndex, randomLayout, replaceRetiredCards, validateLayout } from './layout';
import { pick, shuffle } from './random';
import {
  Actor,
  EngineContext,
  EngineResult,
  GameState,
  PlayerState,
  RoundState,
} from './types';

const MAX_LOG_ENTRIES = 200;
const MAX_MODIFIER_LENGTH = 200;
const MAX_PRIZE_NAME_LENGTH = 80;

class RuleError extends Error {}

function fail(message: string): never {
  throw new RuleError(message);
}

/** Runs a mutation on a deep copy so callers' state is never modified. */
function transition(
  state: GameState,
  ctx: EngineContext,
  mutate: (draft: GameState) => void,
): EngineResult {
  const draft = structuredClone(state);
  try {
    mutate(draft);
  } catch (error) {
    if (error instanceof RuleError) return { ok: false, error: error.message };
    throw error;
  }
  draft.updatedAt = ctx.now;
  return { ok: true, state: draft };
}

function log(state: GameState, ctx: EngineContext, message: string) {
  state.log.push({ at: ctx.now, message });
  if (state.log.length > MAX_LOG_ENTRIES) {
    state.log.splice(0, state.log.length - MAX_LOG_ENTRIES);
  }
}

function nickname(state: GameState, playerId: string | null): string {
  return state.players.find((p) => p.id === playerId)?.nickname ?? 'Unknown';
}

export function normalizeNickname(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

// ---------------------------------------------------------------------------
// Room creation and configuration

export function createGame(code: string, ctx: EngineContext): GameState {
  return {
    code,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    meetingLink: null,
    players: [],
    config: {
      puzzleId: pick(ctx.random, PUZZLES).id,
      layout: randomLayout(ctx.random),
      prizes: DEFAULT_PRIZES.map((prize) => ({ ...prize, id: ctx.newId() })),
      bigPrize: { ...DEFAULT_BIG_PRIZE },
      modifiers: [...DEFAULT_MODIFIERS],
    },
    awards: [],
    log: [],
    round: null,
    roundCount: 0,
    paused: null,
  };
}

export function configErrors(state: GameState): string[] {
  const { config } = state;
  const errors: string[] = [];
  if (!findPuzzle(config.puzzleId)) errors.push('Choose a puzzle.');
  errors.push(...validateLayout(config.layout));
  if (config.modifiers.length === 0) errors.push('Add at least one modifier.');
  if (!config.bigPrize.name.trim()) errors.push('Name the big prize.');
  return errors;
}

function cleanText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string') fail(`${field} must be text.`);
  const text = value.trim();
  if (!text) fail(`${field} is required.`);
  if (text.length > maxLength) fail(`${field} is too long.`);
  return text;
}

function cleanOptional(value: unknown, field: string, maxLength: number) {
  if (value === undefined || value === null || value === '') return undefined;
  return cleanText(value, field, maxLength);
}

function applyConfig(
  state: GameState,
  input: RoomConfigInput,
  ctx: EngineContext,
) {
  const config = state.config;
  const roundActive = isRoundActive(state);

  if (input.puzzleId !== undefined) {
    if (roundActive) fail('The puzzle cannot change during a round.');
    if (!findPuzzle(input.puzzleId)) fail('Unknown puzzle.');
    config.puzzleId = input.puzzleId;
  }

  if (input.layout) {
    if (roundActive) fail('The board cannot change during a round.');
    const errors = validateLayout(input.layout);
    if (errors.length) fail(errors[0]);
    if (mysteryIndex(input.layout) !== mysteryIndex(config.layout)) {
      fail('The mystery square must stay in place.');
    }
    config.layout = [...input.layout];
  }

  if (input.prizes) {
    if (!Array.isArray(input.prizes)) fail('Prizes must be a list.');
    const existing = new Map(config.prizes.map((p) => [p.id, p]));
    config.prizes = input.prizes.map((prize) => {
      const validQuantity = (value: unknown) =>
        Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 999;
      if (!validQuantity(prize.quantity) ||
        (prize.previousQuantity !== undefined && !validQuantity(prize.previousQuantity))) {
        fail('Prize quantities must be whole numbers from 0 to 999.');
      }
      const current = prize.id ? existing.get(prize.id) : undefined;
      const quantity =
        current && prize.previousQuantity !== undefined
          ? Math.max(0, current.quantity + prize.quantity - prize.previousQuantity)
          : prize.quantity;
      return {
        id: current ? current.id : ctx.newId(),
        name: cleanText(prize.name, 'Prize name', MAX_PRIZE_NAME_LENGTH),
        description: cleanOptional(prize.description, 'Prize description', 200),
        quantity,
      };
    });
  }

  if (input.bigPrize) {
    config.bigPrize = {
      name: cleanText(input.bigPrize.name, 'Big prize name', MAX_PRIZE_NAME_LENGTH),
      description: cleanOptional(input.bigPrize.description, 'Big prize description', 200),
    };
  }

  if (input.modifiers) {
    if (!Array.isArray(input.modifiers)) fail('Modifiers must be a list.');
    if (input.modifiers.length === 0) fail('Add at least one modifier.');
    config.modifiers = input.modifiers.map((m) =>
      cleanText(m, 'Modifier', MAX_MODIFIER_LENGTH),
    );
  }

  if (input.meetingLink !== undefined) {
    const link = cleanOptional(input.meetingLink, 'Meeting link', 500);
    if (link && !/^https:\/\/\S+$/i.test(link)) {
      fail('The meeting link must start with https://.');
    }
    state.meetingLink = link ?? null;
  }
}

// ---------------------------------------------------------------------------
// Players and connections

export function addPlayer(
  state: GameState,
  rawNickname: string,
  ctx: EngineContext,
  options: { isAdmin?: boolean } = {},
): EngineResult & { playerId?: string } {
  const playerId = ctx.newId();
  const result = transition(state, ctx, (draft) => {
    insertPlayer(draft, playerId, rawNickname, options.isAdmin ?? false, ctx);
  });
  return result.ok ? { ...result, playerId } : result;
}

function insertPlayer(
  state: GameState,
  id: string,
  rawNickname: string,
  isAdmin: boolean,
  ctx: EngineContext,
) {
  if (typeof rawNickname !== 'string') fail('Enter a nickname.');
  const name = normalizeNickname(rawNickname);
  if (!name) fail('Enter a nickname.');
  if (name.length > NICKNAME_MAX_LENGTH) fail('That nickname is too long.');
  const taken = state.players.some(
    (p) => p.nickname.toLowerCase() === name.toLowerCase(),
  );
  if (taken) fail('That nickname is already taken in this room.');
  if (state.players.length >= MAX_PLAYERS) fail('This room is full.');
  if (isAdmin && state.players.some((p) => p.isAdmin)) {
    fail('The administrator is already playing.');
  }
  state.players.push({
    id,
    nickname: name,
    connected: isAdmin,
    waiting: false,
    isAdmin,
  });
  const round = state.round;
  if (round && isRoundActive(state)) {
    // Late arrivals join the current round at the end of the turn order.
    round.turnOrder.push(id);
    log(state, ctx, `${name} joined and will play after everyone else this round.`);
  } else {
    log(state, ctx, `${name} joined.`);
  }
}

export function setConnected(
  state: GameState,
  playerId: string,
  connected: boolean,
  ctx: EngineContext,
): EngineResult {
  return transition(state, ctx, (draft) => {
    const player = draft.players.find((p) => p.id === playerId);
    if (!player) fail('Unknown player.');
    if (player.connected === connected) return;
    player.connected = connected;
    const round = draft.round;
    if (!round || !isRoundActive(draft) || !round.turnOrder.includes(playerId)) {
      return;
    }
    if (!connected) {
      log(draft, ctx, `${player.nickname} disconnected.`);
      if (connectedInRound(draft).length < MIN_PLAYERS && !draft.paused) {
        pauseRoom(draft, 'notEnoughPlayers', ctx);
      }
    } else {
      log(draft, ctx, `${player.nickname} reconnected.`);
    }
    if (round.activePlayerId === playerId && round.message) {
      // A disconnected player cannot dismiss their message; auto-dismiss it.
      round.timer = connected
        ? null
        : makeTimer(draft, 'message', MESSAGE_AUTO_DISMISS_MS, ctx);
    }
  });
}

function connectedInRound(state: GameState): PlayerState[] {
  const order = state.round?.turnOrder ?? [];
  return state.players.filter((p) => p.connected && order.includes(p.id));
}

function removePlayerFromState(state: GameState, playerId: string, ctx: EngineContext) {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) fail('Unknown player.');
  const round = state.round;
  if (round && isRoundActive(state) && round.activePlayerId === playerId) {
    player.connected = false; // ensures the turn passes to someone else
    round.lastOutcome = { kind: 'skipped', playerId };
    advanceTurn(state, ctx);
  }
  if (round) {
    round.turnOrder = round.turnOrder.filter((id) => id !== playerId);
    if (round.activePlayerId === playerId) round.activePlayerId = null;
  }
  state.players = state.players.filter((p) => p.id !== playerId);
  log(state, ctx, `${player.nickname} left the game.`);
  if (
    round &&
    isRoundActive(state) &&
    !state.paused &&
    connectedInRound(state).length < MIN_PLAYERS
  ) {
    pauseRoom(state, 'notEnoughPlayers', ctx);
  }
}

// ---------------------------------------------------------------------------
// Timers

export function isRoundActive(state: GameState): boolean {
  return !!state.round && state.round.phase !== 'finished';
}

function makeTimer(state: GameState, kind: TimerKind, ms: number, ctx: EngineContext) {
  return {
    kind,
    deadline: state.paused ? null : ctx.now + ms,
    remainingMs: ms,
    totalMs: kind === 'pick' ? PICK_MS : ms,
  };
}

function remaining(state: GameState, ctx: EngineContext): number {
  const timer = state.round?.timer;
  if (!timer) return 0;
  return timer.deadline === null
    ? timer.remainingMs
    : Math.max(0, timer.deadline - ctx.now);
}

function pauseRoom(state: GameState, reason: 'admin' | 'notEnoughPlayers', ctx: EngineContext) {
  const timer = state.round?.timer;
  if (timer && timer.deadline !== null) {
    timer.remainingMs = Math.max(0, timer.deadline - ctx.now);
    timer.deadline = null;
  }
  state.paused = reason;
  log(
    state,
    ctx,
    reason === 'admin'
      ? 'The administrator paused the game.'
      : 'Paused: fewer than two players are connected.',
  );
}

/** The epoch ms at which `applyTimeout` should next run, if any. */
export function nextDeadline(state: GameState): number | null {
  if (state.paused || !isRoundActive(state)) return null;
  return state.round?.timer?.deadline ?? null;
}

/** Applies an expired timer. Stale or early calls return `changed: false`. */
export function applyTimeout(
  state: GameState,
  ctx: EngineContext,
): { changed: boolean; state: GameState } {
  const deadline = nextDeadline(state);
  if (deadline === null || deadline > ctx.now) return { changed: false, state };
  const result = transition(state, ctx, (draft) => {
    const round = draft.round as RoundState;
    const activeId = round.activePlayerId as string;
    switch (round.phase) {
      case 'picking':
        round.lastOutcome = { kind: 'timeout', playerId: activeId };
        advanceTurn(draft, ctx);
        break;
      case 'solving':
        round.lastOutcome = { kind: 'timeout', playerId: activeId };
        advanceTurn(draft, ctx);
        break;
      case 'resolving':
        resolvePair(draft, ctx);
        break;
      case 'mysteryMessage':
      case 'prizeMessage':
        log(draft, ctx, 'The message was dismissed automatically.');
        dismissMessage(draft, ctx);
        break;
    }
  });
  return result.ok ? { changed: true, state: result.state } : { changed: false, state };
}

// ---------------------------------------------------------------------------
// Turns

function allRevealed(round: RoundState): boolean {
  return round.squares.every((square) => square.revealed);
}

function startTurn(state: GameState, playerId: string, ctx: EngineContext) {
  const round = state.round as RoundState;
  round.activePlayerId = playerId;
  round.selections = [];
  round.message = null;
  round.suspendedPickMs = null;
  if (allRevealed(round)) {
    round.endgame = true;
    round.phase = 'solving';
    round.timer = makeTimer(state, 'solve', SOLVE_MS, ctx);
  } else {
    round.phase = 'picking';
    round.timer = makeTimer(state, 'pick', PICK_MS, ctx);
  }
}

function advanceTurn(state: GameState, ctx: EngineContext) {
  const round = state.round as RoundState;
  round.selections = [];
  round.message = null;
  const order = round.turnOrder;
  const connected = new Set(connectedInRound(state).map((p) => p.id));
  const start = round.activePlayerId ? order.indexOf(round.activePlayerId) : -1;
  let next: string | null = null;
  for (let step = 1; step <= order.length; step++) {
    const candidate = order[(start + step + order.length) % order.length];
    if (connected.has(candidate)) {
      next = candidate;
      break;
    }
  }
  startTurn(state, next ?? round.activePlayerId ?? order[0], ctx);
  if (connected.size < MIN_PLAYERS && !state.paused) {
    pauseRoom(state, 'notEnoughPlayers', ctx);
  }
}

function resolvePair(state: GameState, ctx: EngineContext) {
  const round = state.round as RoundState;
  const [a, b] = round.selections;
  const playerId = round.activePlayerId as string;
  round.selections = [];
  if (round.squares[a].cardId !== round.squares[b].cardId) {
    round.lastOutcome = { kind: 'mismatch', playerId };
    advanceTurn(state, ctx);
    return;
  }
  round.squares[a].revealed = true;
  round.squares[b].revealed = true;
  const award = drawMatchPrize(state, playerId, ctx);
  showMessage(state, {
    kind: 'prize',
    playerId,
    cardId: round.squares[a].cardId ?? undefined,
    awardId: award?.id,
    prizeName: award?.prizeName,
    description: award?.description,
  }, 'prizeMessage', ctx);
  log(
    state,
    ctx,
    award
      ? `${award.nickname} found a match and won ${award.prizeName}.`
      : `${nickname(state, playerId)} found a match. This round's prizes have all been won.`,
  );
}

function showMessage(
  state: GameState,
  message: NonNullable<RoundState['message']>,
  phase: 'prizeMessage' | 'mysteryMessage',
  ctx: EngineContext,
) {
  const round = state.round as RoundState;
  round.message = message;
  round.phase = phase;
  const active = state.players.find((p) => p.id === round.activePlayerId);
  round.timer = active?.connected
    ? null
    : makeTimer(state, 'message', MESSAGE_AUTO_DISMISS_MS, ctx);
}

function fullPrizePool(state: GameState): Record<string, number> {
  return Object.fromEntries(state.config.prizes.map((p) => [p.id, p.quantity]));
}

/**
 * Draws one prize from this round's pool, weighted by how many of each are
 * left. Returns null once the round's prizes are gone.
 */
function drawMatchPrize(state: GameState, playerId: string, ctx: EngineContext) {
  const round = state.round as RoundState;
  // Rounds stored before per-round pools existed start from the full pool.
  const left = (round.prizesLeft ??= fullPrizePool(state));
  const tickets = state.config.prizes.flatMap((p) =>
    Array.from({ length: Math.max(0, left[p.id] ?? 0) }, () => p),
  );
  if (!tickets.length) return null;
  const prize = pick(ctx.random, tickets);
  left[prize.id] -= 1;
  const award = {
    id: ctx.newId(),
    playerId,
    nickname: nickname(state, playerId),
    round: round.number,
    kind: 'match' as const,
    prizeName: prize.name,
    description: prize.description,
    awardedAt: ctx.now,
  };
  state.awards.push(award);
  return award;
}

function awardBigPrize(state: GameState, playerId: string, answer: string, ctx: EngineContext) {
  const round = state.round as RoundState;
  const { bigPrize } = state.config;
  state.awards.push({
    id: ctx.newId(),
    playerId,
    nickname: nickname(state, playerId),
    round: round.number,
    kind: 'big',
    prizeName: bigPrize.name,
    description: bigPrize.description,
    awardedAt: ctx.now,
  });
  round.winnerId = playerId;
  round.lastOutcome = { kind: 'solved', playerId, answer };
  finishRound(state, ctx);
  log(state, ctx, `${nickname(state, playerId)} solved the puzzle and won ${bigPrize.name}!`);
}

function finishRound(state: GameState, ctx: EngineContext) {
  const round = state.round as RoundState;
  round.phase = 'finished';
  round.timer = null;
  round.message = null;
  round.selections = [];
  state.paused = null;
  // The next round gets a fresh board, mystery position, and puzzle.
  state.config.layout = randomLayout(ctx.random);
  const others = PUZZLES.filter((p) => p.id !== round.puzzleId);
  if (others.length) state.config.puzzleId = pick(ctx.random, others).id;
}

function dismissMessage(state: GameState, ctx: EngineContext) {
  const round = state.round as RoundState;
  const playerId = round.activePlayerId as string;
  if (round.phase === 'prizeMessage') {
    // Fresh decision time (or the endgame) for the same player.
    startTurn(state, playerId, ctx);
    return;
  }
  // Mystery: resume the remaining pick time unless the board is now complete.
  round.message = null;
  if (allRevealed(round)) {
    startTurn(state, playerId, ctx);
    return;
  }
  round.phase = 'picking';
  round.timer = makeTimer(state, 'pick', round.suspendedPickMs ?? PICK_MS, ctx);
  round.suspendedPickMs = null;
}

// ---------------------------------------------------------------------------
// Commands

function requireActiveRound(state: GameState): RoundState {
  if (!state.round || !isRoundActive(state)) fail('No round is in progress.');
  return state.round;
}

function requireTurn(state: GameState, actor: Actor): RoundState {
  const round = requireActiveRound(state);
  if (state.paused) fail('The game is paused.');
  if (!actor.playerId || round.activePlayerId !== actor.playerId) {
    fail("It isn't your turn.");
  }
  return round;
}

export function applyPlayerCommand(
  state: GameState,
  actor: Actor,
  command: PlayerCommand,
  ctx: EngineContext,
): EngineResult {
  return transition(state, ctx, (draft) => {
    switch (command.type) {
      case 'selectSquare':
        return selectSquare(draft, actor, command.square, ctx);
      case 'chooseSolve': {
        const round = requireTurn(draft, actor);
        if (round.phase !== 'picking') fail('You cannot solve right now.');
        if (round.selections.length) fail('Finish selecting your pair first.');
        round.phase = 'solving';
        round.timer = makeTimer(draft, 'solve', SOLVE_MS, ctx);
        return;
      }
      case 'submitAnswer':
        return submitAnswer(draft, actor, command.answer, ctx);
      case 'dismissMessage': {
        const round = requireTurn(draft, actor);
        if (!round.message) fail('There is no message to dismiss.');
        return dismissMessage(draft, ctx);
      }
      default:
        fail('Unknown command.');
    }
  });
}

function selectSquare(state: GameState, actor: Actor, squareNumber: number, ctx: EngineContext) {
  const round = requireTurn(state, actor);
  if (round.phase !== 'picking') fail('You cannot select a square right now.');
  if (!Number.isInteger(squareNumber) || squareNumber < 1 || squareNumber > BOARD_SIZE) {
    fail('Choose a square from 1 to 25.');
  }
  const index = squareNumber - 1;
  const square = round.squares[index];
  if (square.revealed) fail('That square is already uncovered.');
  if (round.selections.includes(index)) fail('That card is already face up.');

  if (square.cardId === null) {
    square.revealed = true;
    const instruction = pick(ctx.random, state.config.modifiers);
    round.activeModifiers.push(instruction);
    round.suspendedPickMs = remaining(state, ctx);
    showMessage(state, { kind: 'mystery', playerId: actor.playerId as string, instruction }, 'mysteryMessage', ctx);
    log(state, ctx, `${nickname(state, actor.playerId)} uncovered the mystery square.`);
    return;
  }

  round.selections.push(index);
  if (round.selections.length === 2) {
    round.phase = 'resolving';
    round.timer = makeTimer(state, 'resolve', RESOLVE_PAIR_MS, ctx);
  }
}

function submitAnswer(state: GameState, actor: Actor, rawAnswer: string, ctx: EngineContext) {
  const round = requireTurn(state, actor);
  if (round.phase !== 'solving') fail('Choose Solve before answering.');
  if (typeof rawAnswer !== 'string' || !rawAnswer.trim()) fail('Enter an answer.');
  const answer = rawAnswer.trim().slice(0, ANSWER_MAX_LENGTH);
  const playerId = actor.playerId as string;
  const puzzle = findPuzzle(round.puzzleId);
  const correct = !!puzzle && isAcceptedAnswer(answer, puzzle.answers);
  (round.guesses ??= []).push({
    playerId,
    nickname: nickname(state, playerId),
    answer,
    correct,
    at: ctx.now,
  });
  if (correct) {
    awardBigPrize(state, playerId, answer, ctx);
    return;
  }
  round.lastWrongAnswer = { playerId, answer };
  round.lastOutcome = { kind: 'wrongAnswer', playerId, answer };
  log(state, ctx, `${nickname(state, playerId)} answered "${answer}" (incorrect).`);
  advanceTurn(state, ctx);
}

export function applyAdminCommand(
  state: GameState,
  actor: Actor,
  command: AdminCommand,
  ctx: EngineContext,
): EngineResult & { playerId?: string } {
  if (!actor.isAdmin) return { ok: false, error: 'Administrator access is required.' };
  let joinedId: string | undefined;
  const result = transition(state, ctx, (draft) => {
    switch (command.type) {
      case 'configure':
        return applyConfig(draft, command.config ?? {}, ctx);
      case 'shuffleLayout':
        if (isRoundActive(draft)) fail('The board cannot change during a round.');
        draft.config.layout = randomLayout(ctx.random);
        return;
      case 'startRound':
        return startRound(draft, ctx);
      case 'pause':
        requireActiveRound(draft);
        if (draft.paused) fail('The game is already paused.');
        return pauseRoom(draft, 'admin', ctx);
      case 'resume': {
        requireActiveRound(draft);
        if (!draft.paused) fail('The game is not paused.');
        if (connectedInRound(draft).length < MIN_PLAYERS) {
          fail('At least two players must be connected to resume.');
        }
        draft.paused = null;
        const timer = draft.round?.timer;
        if (timer) timer.deadline = ctx.now + timer.remainingMs;
        log(draft, ctx, 'The game resumed.');
        return;
      }
      case 'skipTurn': {
        const round = requireActiveRound(draft);
        round.lastOutcome = { kind: 'skipped', playerId: round.activePlayerId as string };
        log(draft, ctx, `The administrator skipped ${nickname(draft, round.activePlayerId)}.`);
        return advanceTurn(draft, ctx);
      }
      case 'adminDismissMessage': {
        const round = requireActiveRound(draft);
        if (!round.message) fail('There is no message to dismiss.');
        return dismissMessage(draft, ctx);
      }
      case 'acceptLastAnswer': {
        const round = requireActiveRound(draft);
        const wrong = round.lastWrongAnswer;
        if (!wrong) fail('There is no answer to accept.');
        if (!draft.players.some((p) => p.id === wrong.playerId)) {
          fail('That player has left.');
        }
        const guess = [...(round.guesses ?? [])]
          .reverse()
          .find((g) => g.playerId === wrong.playerId && g.answer === wrong.answer);
        if (guess) guess.correct = true;
        log(draft, ctx, `The administrator accepted "${wrong.answer}" from ${nickname(draft, wrong.playerId)}.`);
        return awardBigPrize(draft, wrong.playerId, wrong.answer, ctx);
      }
      case 'endRound': {
        requireActiveRound(draft);
        finishRound(draft, ctx);
        log(draft, ctx, 'The administrator ended the round.');
        return;
      }
      case 'joinAsPlayer':
        joinedId = ctx.newId();
        return insertPlayer(draft, joinedId, command.nickname, true, ctx);
      case 'leaveAsPlayer': {
        const admin = draft.players.find((p) => p.isAdmin);
        if (!admin) fail('The administrator is not playing.');
        return removePlayerFromState(draft, admin.id, ctx);
      }
      case 'removePlayer':
        return removePlayerFromState(draft, command.playerId, ctx);
      default:
        fail('Unknown command.');
    }
  });
  return result.ok && joinedId ? { ...result, playerId: joinedId } : result;
}

function startRound(state: GameState, ctx: EngineContext) {
  if (isRoundActive(state)) fail('A round is already in progress.');
  const errors = configErrors(state);
  if (errors.length) fail(errors[0]);
  for (const player of state.players) player.waiting = false;
  const connected = state.players.filter((p) => p.connected);
  if (connected.length < MIN_PLAYERS) {
    fail('At least two connected players are needed to start.');
  }
  const puzzle = findPuzzle(state.config.puzzleId);
  const turnOrder = newTurnOrder(state, ctx);
  state.roundCount += 1;
  state.paused = null;
  // Won prizes are per round: everyone starts each round with none.
  state.awards = [];
  state.round = {
    number: state.roundCount,
    puzzleId: state.config.puzzleId,
    squares: state.config.layout.map((cardId) => ({ cardId, revealed: false })),
    turnOrder,
    activePlayerId: null,
    phase: 'picking',
    timer: null,
    suspendedPickMs: null,
    selections: [],
    message: null,
    activeModifiers: [],
    endgame: false,
    winnerId: null,
    lastOutcome: null,
    lastWrongAnswer: null,
    guesses: [],
    prizesLeft: fullPrizePool(state),
  };
  const first = state.round.turnOrder.find((id) => connected.some((p) => p.id === id));
  startTurn(state, first as string, ctx);
  log(state, ctx, `Round ${state.roundCount} started with ${puzzle?.title ?? 'a puzzle'}.`);
}

/**
 * Shuffles the players into a turn order that differs from the previous
 * round's, so a small group doesn't get the same order twice in a row.
 */
function newTurnOrder(state: GameState, ctx: EngineContext): string[] {
  const ids = state.players.map((p) => p.id);
  const previous = (state.round?.turnOrder ?? []).filter((id) => ids.includes(id));
  const same = (order: string[]) =>
    previous.length === order.length && order.every((id, i) => id === previous[i]);
  let order = shuffle(ctx.random, ids);
  for (let attempt = 0; attempt < 10 && ids.length > 1 && same(order); attempt++) {
    order = shuffle(ctx.random, ids);
  }
  if (ids.length > 1 && same(order)) order = [...order.slice(1), order[0]];
  return order;
}

/**
 * Prepares a persisted room after a server restart: nobody is connected yet,
 * so an in-progress round pauses until players return and the administrator
 * resumes.
 */
export function recoverAfterRestart(state: GameState, ctx: EngineContext): GameState {
  const draft = structuredClone(state);
  for (const player of draft.players) player.connected = false;
  // Boards saved with retired card art get current characters, pairs intact.
  draft.config.layout = replaceRetiredCards(draft.config.layout, ctx.random);
  if (draft.round) {
    const cards = replaceRetiredCards(draft.round.squares.map((sq) => sq.cardId), ctx.random);
    draft.round.squares.forEach((sq, i) => (sq.cardId = cards[i]));
  }
  if (isRoundActive(draft) && !draft.paused) {
    pauseRoom(draft, 'notEnoughPlayers', ctx);
  }
  return draft;
}
