import { Injectable } from '@nestjs/common';
import { CommandResult } from '@concentration/contracts';
import { GameState } from '@concentration/engine';

export interface RoomRecord {
  code: string;
  version: number;
  state: GameState;
  adminTokenHash: string;
  /** playerId -> token hash */
  playerTokens: Record<string, string>;
  recentCommands: { id: string; result: CommandResult }[];
  updatedAt: Date;
}

export abstract class RoomRepository {
  /** Returns false if the room code already exists. */
  abstract insert(record: RoomRecord): Promise<boolean>;
  abstract find(code: string): Promise<RoomRecord | null>;
  abstract save(record: RoomRecord): Promise<void>;
  /** Rooms whose round is still in progress (for restart recovery). */
  abstract findWithActiveRounds(): Promise<RoomRecord[]>;
  abstract deleteInactiveSince(cutoff: Date): Promise<string[]>;
}

@Injectable()
export class InMemoryRoomRepository extends RoomRepository {
  private readonly rooms = new Map<string, RoomRecord>();

  async insert(record: RoomRecord) {
    if (this.rooms.has(record.code)) return false;
    this.rooms.set(record.code, structuredClone(record));
    return true;
  }

  async find(code: string) {
    const record = this.rooms.get(code);
    return record ? structuredClone(record) : null;
  }

  async save(record: RoomRecord) {
    this.rooms.set(record.code, structuredClone(record));
  }

  async findWithActiveRounds() {
    return [...this.rooms.values()]
      .filter((r) => r.state.round && r.state.round.phase !== 'finished')
      .map((r) => structuredClone(r));
  }

  async deleteInactiveSince(cutoff: Date) {
    const deleted: string[] = [];
    for (const [code, record] of this.rooms) {
      if (record.updatedAt < cutoff) {
        this.rooms.delete(code);
        deleted.push(code);
      }
    }
    return deleted;
  }
}
