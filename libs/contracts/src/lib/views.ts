import { BoardLayout } from './commands';

export type RoundPhase =
  | 'picking'
  | 'resolving'
  | 'mysteryMessage'
  | 'prizeMessage'
  | 'solving'
  | 'finished';

export type SquareView =
  | { square: number; state: 'covered' }
  | { square: number; state: 'faceUp'; cardImage: string }
  | { square: number; state: 'revealed' };

export type AwardKind = 'match' | 'big' | 'none';

export interface AwardView {
  id: string;
  playerId: string;
  nickname: string;
  round: number;
  kind: AwardKind;
  prizeName: string;
  description?: string;
  awardedAt: number;
}

export interface PlayerView {
  id: string;
  nickname: string;
  connected: boolean;
  waiting: boolean;
  isAdmin: boolean;
}

export type TimerKind = 'pick' | 'solve' | 'resolve' | 'message';

export interface TimerView {
  kind: TimerKind;
  /** Server epoch ms; null while paused. */
  deadline: number | null;
  remainingMs: number;
  totalMs: number;
}

export type MessageView =
  /** A match; prizeName and awardId are missing when this round's prizes have run out. */
  | {
      kind: 'prize';
      playerId: string;
      awardId?: string;
      prizeName?: string;
      description?: string;
      /** The matched character (rooms saved earlier have none). */
      cardId?: string;
      cardImage?: string;
    }
  | { kind: 'mystery'; playerId: string; instruction: string };

export type LastOutcome =
  | { kind: 'mismatch'; playerId: string }
  | { kind: 'wrongAnswer'; playerId: string; answer: string }
  | { kind: 'timeout'; playerId: string }
  | { kind: 'skipped'; playerId: string }
  | { kind: 'solved'; playerId: string; answer: string };

/** One solving attempt, shown to everyone. */
export interface GuessView {
  playerId: string;
  nickname: string;
  answer: string;
  correct: boolean;
  at: number;
}

export interface RoundView {
  number: number;
  phase: RoundPhase;
  puzzleImage: string;
  squares: SquareView[];
  turnOrder: string[];
  activePlayerId: string | null;
  firstSelection: number | null;
  endgame: boolean;
  timer: TimerView | null;
  message: MessageView | null;
  activeModifiers: string[];
  winnerId: string | null;
  lastOutcome: LastOutcome | null;
  /** Every answer submitted this round, oldest first. */
  guesses: GuessView[];
}

export type PauseReason = 'admin' | 'notEnoughPlayers';

export interface RoomView {
  code: string;
  version: number;
  serverNow: number;
  meetingLink: string | null;
  paused: PauseReason | null;
  players: PlayerView[];
  round: RoundView | null;
  awards: AwardView[];
  /** The player represented by this connection, if any. */
  you: { playerId: string | null; isAdmin: boolean };
}

export interface PrizeView {
  id: string;
  name: string;
  description?: string;
  quantity: number;
}

export interface PuzzleSummary {
  id: string;
  title: string;
  image: string;
  answers: string[];
}

export interface LogEntryView {
  at: number;
  message: string;
}

/** Privileged data sent only to the room administrator. */
export interface AdminDetails {
  puzzleId: string;
  puzzles: PuzzleSummary[];
  layout: BoardLayout;
  /** Card id for each square of the current round, null for the mystery square. */
  roundLayout: BoardLayout | null;
  prizes: PrizeView[];
  bigPrize: { name: string; description?: string };
  modifiers: string[];
  lastWrongAnswer: { playerId: string; answer: string } | null;
  log: LogEntryView[];
  configErrors: string[];
}

export interface AdminRoomView extends RoomView {
  admin: AdminDetails;
}

export function isAdminView(view: RoomView): view is AdminRoomView {
  return 'admin' in view;
}
