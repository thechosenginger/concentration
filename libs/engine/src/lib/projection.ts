import {
  AdminRoomView,
  MessageView,
  RoomView,
  RoundView,
  SquareView,
  findCard,
} from '@concentration/contracts';
import { PUZZLES, findPuzzle } from './catalog';
import { configErrors } from './game';
import { GameState, RoundState } from './types';

export interface Viewer {
  playerId: string | null;
  isAdmin: boolean;
}

function squareViews(round: RoundState): SquareView[] {
  return round.squares.map((square, index) => {
    const number = index + 1;
    if (square.revealed || round.phase === 'finished') {
      return { square: number, state: 'revealed' };
    }
    if (round.selections.includes(index) && square.cardId) {
      const cardImage = findCard(square.cardId)?.image ?? '';
      return { square: number, state: 'faceUp', cardImage };
    }
    return { square: number, state: 'covered' };
  });
}

function roundView(round: RoundState, now: number): RoundView {
  const timer = round.timer;
  return {
    number: round.number,
    phase: round.phase,
    puzzleImage: findPuzzle(round.puzzleId)?.image ?? '',
    squares: squareViews(round),
    turnOrder: [...round.turnOrder],
    activePlayerId: round.phase === 'finished' ? null : round.activePlayerId,
    firstSelection: round.selections.length ? round.selections[0] + 1 : null,
    endgame: round.endgame,
    timer: timer
      ? {
          kind: timer.kind,
          deadline: timer.deadline,
          remainingMs:
            timer.deadline === null
              ? timer.remainingMs
              : Math.max(0, timer.deadline - now),
          totalMs: timer.totalMs,
        }
      : null,
    message: round.message ? projectMessage(round.message) : null,
    activeModifiers: [...round.activeModifiers],
    winnerId: round.winnerId,
    lastOutcome: round.lastOutcome ? { ...round.lastOutcome } : null,
    guesses: (round.guesses ?? []).map((g) => ({ ...g })),
  };
}

/**
 * Builds the view sent to one connection. Player views never include covered
 * card identities or accepted answers; only the administrator sees those.
 */
export function projectView(
  state: GameState,
  viewer: Viewer,
  version: number,
  now: number,
): RoomView | AdminRoomView {
  const view: RoomView = {
    code: state.code,
    version,
    serverNow: now,
    meetingLink: state.meetingLink,
    paused: state.paused,
    players: state.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      connected: p.connected,
      waiting: p.waiting,
      isAdmin: p.isAdmin,
    })),
    round: state.round ? roundView(state.round, now) : null,
    awards: state.awards.map((a) => ({ ...a })),
    you: { playerId: viewer.playerId, isAdmin: viewer.isAdmin },
  };
  if (!viewer.isAdmin) return view;

  const { config, round } = state;
  return {
    ...view,
    admin: {
      puzzleId: config.puzzleId,
      puzzles: PUZZLES.map((p) => ({ ...p, answers: [...p.answers] })),
      layout: [...config.layout],
      roundLayout: round ? round.squares.map((s) => s.cardId) : null,
      prizes: config.prizes.map((p) => ({ ...p })),
      bigPrize: { ...config.bigPrize },
      modifiers: [...config.modifiers],
      lastWrongAnswer:
        round && round.phase !== 'finished' && round.lastWrongAnswer
          ? { ...round.lastWrongAnswer }
          : null,
      log: state.log.map((entry) => ({ ...entry })),
      configErrors: configErrors(state),
    },
  };
}

/** Adds the matched character's picture; the card id itself is already public once matched. */
function projectMessage(message: MessageView): MessageView {
  if (message.kind !== 'prize' || !message.cardId) return { ...message };
  return { ...message, cardImage: findCard(message.cardId)?.image };
}
