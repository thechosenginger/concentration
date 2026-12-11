import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AdminCommand,
  AdminRoomView,
  CommandEnvelope,
  CommandResult,
  CreateRoomResponse,
  JoinRoomResponse,
  PlayerCommand,
  ROOM_RETENTION_DAYS,
  RoomView,
} from '@concentration/contracts';
import {
  Actor,
  EngineResult,
  GameState,
  addPlayer,
  applyAdminCommand,
  applyPlayerCommand,
  applyTimeout,
  createGame,
  nextDeadline,
  projectView,
  recoverAfterRestart,
  setConnected,
} from '@concentration/engine';
import { Clock } from './clock';
import { RoomRecord, RoomRepository } from './room.repository';
import {
  hashToken,
  newRoomCode,
  newToken,
  normalizeRoomCode,
  tokenMatches,
} from './tokens';

export type Session =
  | { code: string; role: 'admin' }
  | { code: string; role: 'player'; playerId: string };

export type RoomListener = (record: RoomRecord) => void;

const PLAYER_COMMANDS = new Set<string>([
  'selectSquare',
  'chooseSolve',
  'submitAnswer',
  'dismissMessage',
]);
const ADMIN_COMMANDS = new Set<string>([
  'configure',
  'shuffleLayout',
  'startRound',
  'pause',
  'resume',
  'skipTurn',
  'adminDismissMessage',
  'acceptLastAnswer',
  'joinAsPlayer',
  'leaveAsPlayer',
  'removePlayer',
  'endRound',
]);
const RECENT_COMMANDS = 100;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class RoomsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RoomsService.name);
  private readonly cache = new Map<string, RoomRecord>();
  private readonly queues = new Map<string, Promise<unknown>>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly listeners = new Set<RoomListener>();
  /** `${code}:${playerId | 'admin'}` -> current socket id */
  private readonly sockets = new Map<string, string>();
  private cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly repository: RoomRepository,
    private readonly clock: Clock,
  ) {}

  async onModuleInit() {
    const rooms = await this.repository.findWithActiveRounds();
    for (const record of rooms) {
      record.state = recoverAfterRestart(record.state, this.clock.context());
      record.version += 1;
      await this.repository.save(record);
      this.cache.set(record.code, record);
    }
    if (rooms.length) this.logger.log(`Recovered ${rooms.length} active room(s).`);
    this.cleanupTimer = setInterval(() => void this.deleteExpiredRooms(), CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }

  onModuleDestroy() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  onChange(listener: RoomListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // -------------------------------------------------------------------------
  // Rooms and sessions

  async createRoom(): Promise<CreateRoomResponse> {
    const adminToken = newToken();
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = newRoomCode();
      const record: RoomRecord = {
        code,
        version: 1,
        state: createGame(code, this.clock.context()),
        adminTokenHash: hashToken(adminToken),
        playerTokens: {},
        recentCommands: [],
        updatedAt: new Date(this.clock.now()),
      };
      if (await this.repository.insert(record)) {
        this.cache.set(code, record);
        return { roomCode: code, adminToken };
      }
    }
    throw new Error('Could not allocate a room code.');
  }

  async joinRoom(rawCode: string, nickname: unknown): Promise<JoinRoomResponse> {
    const code = normalizeRoomCode(rawCode);
    return this.enqueue(code, async () => {
      const record = await this.require(code);
      const result = addPlayer(record.state, String(nickname ?? ''), this.clock.context());
      if (!result.ok) throw new BadRequestException(result.error);
      const playerToken = newToken();
      const playerId = result.playerId as string;
      record.playerTokens[playerId] = hashToken(playerToken);
      await this.commit(record, result.state);
      return { roomCode: code, playerId, playerToken };
    });
  }

  /** Issues a new credential for a player and invalidates the old one. */
  async reassignPlayer(rawCode: string, adminToken: unknown, playerId: string) {
    const code = normalizeRoomCode(rawCode);
    return this.enqueue(code, async () => {
      const record = await this.require(code);
      if (!tokenMatches(adminToken, record.adminTokenHash)) {
        throw new UnauthorizedException('Administrator access is required.');
      }
      const player = record.state.players.find((p) => p.id === playerId);
      if (!player || player.isAdmin) throw new NotFoundException('Unknown player.');
      const playerToken = newToken();
      record.playerTokens[playerId] = hashToken(playerToken);
      this.sockets.delete(`${code}:${playerId}`);
      const result = setConnected(record.state, playerId, false, this.clock.context());
      await this.commit(record, result.ok ? result.state : record.state);
      return { roomCode: code, playerId, playerToken };
    });
  }

  async authenticate(rawCode: unknown, token: unknown): Promise<Session | null> {
    const code = normalizeRoomCode(rawCode);
    const record = code ? await this.load(code) : null;
    if (!record) return null;
    if (tokenMatches(token, record.adminTokenHash)) return { code, role: 'admin' };
    for (const [playerId, hash] of Object.entries(record.playerTokens)) {
      if (tokenMatches(token, hash)) return { code, role: 'player', playerId };
    }
    return null;
  }

  /**
   * Registers a socket for a session. The newest tab takes over; the id of
   * the replaced socket is returned so the caller can close it.
   */
  async connect(session: Session, socketId: string) {
    return this.enqueue(session.code, async () => {
      const key = this.socketKey(session);
      const replaced = this.sockets.get(key);
      this.sockets.set(key, socketId);
      const record = await this.require(session.code);
      await this.updateConnection(record, session, true);
      return { replacedSocketId: replaced && replaced !== socketId ? replaced : null };
    });
  }

  async disconnect(session: Session, socketId: string) {
    const key = this.socketKey(session);
    if (this.sockets.get(key) !== socketId) return;
    this.sockets.delete(key);
    await this.enqueue(session.code, async () => {
      const record = await this.load(session.code);
      if (record && !this.sockets.has(key)) {
        await this.updateConnection(record, session, false);
      }
    });
  }

  isCurrentSocket(session: Session, socketId: string) {
    return this.sockets.get(this.socketKey(session)) === socketId;
  }

  /** False when the session's player was removed from the room. */
  isSessionValid(record: RoomRecord, session: Session): boolean {
    return session.role === 'admin' || session.playerId in record.playerTokens;
  }

  view(record: RoomRecord, session: Session): RoomView | AdminRoomView {
    return projectView(record.state, this.actor(record.state, session), record.version, this.clock.now());
  }

  async currentView(session: Session) {
    const record = await this.require(session.code);
    return this.view(record, session);
  }

  // -------------------------------------------------------------------------
  // Commands

  async execute(session: Session, envelope: unknown): Promise<CommandResult> {
    const parsed = parseEnvelope(envelope);
    if ('error' in parsed) return { ok: false, error: parsed.error };
    const { commandId, command, expectedVersion } = parsed;

    return this.enqueue(session.code, async () => {
      const record = await this.load(session.code);
      if (!record) return { ok: false, error: 'This room no longer exists.' };
      if (!this.isSessionValid(record, session)) {
        return { ok: false, error: 'You are no longer in this room.' };
      }
      const previous = record.recentCommands.find((c) => c.id === commandId);
      if (previous) return previous.result;
      if (expectedVersion !== undefined && expectedVersion !== record.version) {
        return { ok: false, error: 'The game changed. Please try again.' };
      }

      const actor = this.actor(record.state, session);
      const ctx = this.clock.context();
      let result: EngineResult;
      if (PLAYER_COMMANDS.has(command.type)) {
        result = applyPlayerCommand(record.state, actor, command as PlayerCommand, ctx);
      } else if (ADMIN_COMMANDS.has(command.type)) {
        result = applyAdminCommand(record.state, actor, command as AdminCommand, ctx);
      } else {
        result = { ok: false, error: 'Unknown command.' };
      }

      let response: CommandResult;
      if (result.ok) {
        response = { ok: true, version: record.version + 1 };
        this.remember(record, commandId, response);
        await this.commit(record, result.state);
      } else {
        response = { ok: false, error: result.error };
        this.remember(record, commandId, response);
      }
      return response;
    });
  }

  // -------------------------------------------------------------------------
  // Internals

  private actor(state: GameState, session: Session): Actor {
    if (session.role === 'admin') {
      return { playerId: state.players.find((p) => p.isAdmin)?.id ?? null, isAdmin: true };
    }
    return { playerId: session.playerId, isAdmin: false };
  }

  private socketKey(session: Session) {
    return `${session.code}:${session.role === 'admin' ? 'admin' : session.playerId}`;
  }

  private remember(record: RoomRecord, id: string, result: CommandResult) {
    record.recentCommands.push({ id, result });
    if (record.recentCommands.length > RECENT_COMMANDS) {
      record.recentCommands.splice(0, record.recentCommands.length - RECENT_COMMANDS);
    }
  }

  private async updateConnection(record: RoomRecord, session: Session, connected: boolean) {
    const playerId = this.actor(record.state, session).playerId;
    const player = record.state.players.find((p) => p.id === playerId);
    if (!player || player.connected === connected) return;
    const result = setConnected(record.state, player.id, connected, this.clock.context());
    if (result.ok) await this.commit(record, result.state);
  }

  /** Serializes all work for one room so commands apply in order. */
  private enqueue<T>(code: string, work: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(code) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(work);
    this.queues.set(code, next);
    void next.finally(() => {
      if (this.queues.get(code) === next) this.queues.delete(code);
    }).catch(() => undefined);
    return next;
  }

  private async load(code: string): Promise<RoomRecord | null> {
    const cached = this.cache.get(code);
    if (cached) return cached;
    const record = await this.repository.find(code);
    if (record) {
      this.cache.set(code, record);
      this.schedule(record);
    }
    return record;
  }

  private async require(code: string): Promise<RoomRecord> {
    const record = await this.load(code);
    if (!record) throw new NotFoundException('Room not found.');
    return record;
  }

  /** Persists before notifying listeners, then reschedules the room timer. */
  private async commit(record: RoomRecord, state: GameState) {
    const playerIds = new Set(state.players.map((p) => p.id));
    const next: RoomRecord = {
      ...record,
      state,
      version: record.version + 1,
      updatedAt: new Date(this.clock.now()),
      playerTokens: Object.fromEntries(
        Object.entries(record.playerTokens).filter(([id]) => playerIds.has(id)),
      ),
    };
    await this.repository.save(next);
    Object.assign(record, next);
    this.schedule(record);
    for (const listener of this.listeners) {
      try {
        listener(record);
      } catch (error) {
        this.logger.error(error);
      }
    }
  }

  private schedule(record: RoomRecord) {
    const code = record.code;
    const existing = this.timers.get(code);
    if (existing) clearTimeout(existing);
    this.timers.delete(code);
    const deadline = nextDeadline(record.state);
    if (deadline === null) return;
    const timer = setTimeout(() => {
      this.timers.delete(code);
      void this.enqueue(code, async () => {
        const current = await this.load(code);
        if (!current) return;
        const result = applyTimeout(current.state, this.clock.context());
        if (result.changed) await this.commit(current, result.state);
        else this.schedule(current);
      }).catch((error) => this.logger.error(error));
    }, Math.max(0, deadline - this.clock.now()));
    timer.unref?.();
    this.timers.set(code, timer);
  }

  async deleteExpiredRooms() {
    const cutoff = new Date(this.clock.now() - ROOM_RETENTION_DAYS * DAY_MS);
    const deleted = await this.repository.deleteInactiveSince(cutoff);
    for (const code of deleted) {
      this.cache.delete(code);
      const timer = this.timers.get(code);
      if (timer) clearTimeout(timer);
      this.timers.delete(code);
    }
    return deleted;
  }
}

function parseEnvelope(
  value: unknown,
): CommandEnvelope | { error: string } {
  if (!value || typeof value !== 'object') return { error: 'Invalid command.' };
  const envelope = value as Partial<CommandEnvelope>;
  if (
    typeof envelope.commandId !== 'string' ||
    envelope.commandId.length < 1 ||
    envelope.commandId.length > 64
  ) {
    return { error: 'Invalid command id.' };
  }
  if (
    !envelope.command ||
    typeof envelope.command !== 'object' ||
    typeof (envelope.command as { type?: unknown }).type !== 'string'
  ) {
    return { error: 'Invalid command.' };
  }
  if (
    envelope.expectedVersion !== undefined &&
    !Number.isInteger(envelope.expectedVersion)
  ) {
    return { error: 'Invalid version.' };
  }
  return envelope as CommandEnvelope;
}
