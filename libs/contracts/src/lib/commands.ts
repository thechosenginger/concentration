/** Commands a player (or a participating administrator) may send. */
export type PlayerCommand =
  | { type: 'selectSquare'; square: number }
  | { type: 'chooseSolve' }
  | { type: 'submitAnswer'; answer: string }
  | { type: 'dismissMessage' };

export interface PrizeInput {
  id?: string;
  name: string;
  description?: string;
  quantity: number;
  /**
   * The quantity the editor started from. When present, the change is applied
   * relative to the current quantity so concurrent awards are not undone.
   */
  previousQuantity?: number;
}

export interface BigPrizeInput {
  name: string;
  description?: string;
}

/**
 * Board arrangement: 25 entries in square order. Each card id appears exactly
 * twice and `null` marks the mystery square.
 */
export type BoardLayout = (string | null)[];

export interface RoomConfigInput {
  puzzleId?: string;
  layout?: BoardLayout | null;
  prizes?: PrizeInput[];
  bigPrize?: BigPrizeInput;
  modifiers?: string[];
  meetingLink?: string | null;
}

/** Commands that require the room's administrator credential. */
export type AdminCommand =
  | { type: 'configure'; config: RoomConfigInput }
  | { type: 'shuffleLayout' }
  | { type: 'startRound' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'skipTurn' }
  | { type: 'adminDismissMessage' }
  | { type: 'acceptLastAnswer' }
  | { type: 'joinAsPlayer'; nickname: string }
  | { type: 'leaveAsPlayer' }
  | { type: 'removePlayer'; playerId: string }
  | { type: 'reassignPlayer'; playerId: string }
  | { type: 'endRound' };

export type Command = PlayerCommand | AdminCommand;

export interface CommandEnvelope<C extends Command = Command> {
  /** Client-generated unique id; duplicates are ignored. */
  commandId: string;
  /** The room state version the client last saw. */
  expectedVersion?: number;
  command: C;
}

export type CommandResult =
  | { ok: true; version: number }
  | { ok: false; error: string };
