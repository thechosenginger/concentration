import {
  AwardKind,
  BoardLayout,
  GuessView,
  LastOutcome,
  MessageView,
  PauseReason,
  RoundPhase,
  TimerKind,
} from '@concentration/contracts';

export interface EngineContext {
  now: number;
  /** Returns a float in [0, 1). */
  random: () => number;
  newId: () => string;
}

export interface PlayerState {
  id: string;
  nickname: string;
  connected: boolean;
  /** No longer set by the engine: late arrivals join the current round. Kept for stored rooms. */
  waiting: boolean;
  isAdmin: boolean;
}

export interface Prize {
  id: string;
  name: string;
  description?: string;
  /** How many to hand out per round. */
  quantity: number;
}

export interface Award {
  id: string;
  playerId: string;
  nickname: string;
  round: number;
  kind: AwardKind;
  prizeName: string;
  description?: string;
  awardedAt: number;
}

export interface Square {
  /** null marks the mystery square. */
  cardId: string | null;
  revealed: boolean;
}

export interface Timer {
  kind: TimerKind;
  /** Epoch ms; null while the room is paused. */
  deadline: number | null;
  /** Remaining time captured when paused. */
  remainingMs: number;
  totalMs: number;
}

export interface RoundState {
  number: number;
  puzzleId: string;
  squares: Square[];
  turnOrder: string[];
  activePlayerId: string | null;
  phase: RoundPhase;
  timer: Timer | null;
  /** Picking time left when a mystery message interrupted the turn. */
  suspendedPickMs: number | null;
  /** Indexes (0-based) of face-up, unresolved normal cards. */
  selections: number[];
  message: MessageView | null;
  activeModifiers: string[];
  endgame: boolean;
  winnerId: string | null;
  lastOutcome: LastOutcome | null;
  lastWrongAnswer: { playerId: string; answer: string } | null;
  /** Every answer submitted this round. Missing in rooms stored before it existed. */
  guesses?: GuessView[];
  /** Prizes still available this round, by prize id. Filled from the config when the round starts. */
  prizesLeft?: Record<string, number>;
}

export interface RoomConfig {
  puzzleId: string;
  layout: BoardLayout;
  prizes: Prize[];
  bigPrize: { name: string; description?: string };
  modifiers: string[];
}

export interface LogEntry {
  at: number;
  message: string;
}

export interface GameState {
  code: string;
  createdAt: number;
  updatedAt: number;
  meetingLink: string | null;
  players: PlayerState[];
  config: RoomConfig;
  awards: Award[];
  log: LogEntry[];
  round: RoundState | null;
  roundCount: number;
  paused: PauseReason | null;
}

export type EngineResult =
  | { ok: true; state: GameState }
  | { ok: false; error: string };

export interface Actor {
  playerId: string | null;
  isAdmin: boolean;
}
