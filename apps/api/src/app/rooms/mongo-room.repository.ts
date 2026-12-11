import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Collection, MongoClient } from 'mongodb';
import { ROOM_RETENTION_DAYS } from '@concentration/contracts';
import { RoomRecord, RoomRepository } from './room.repository';

type RoomDocument = Omit<RoomRecord, 'code'> & { _id: string };

export class VersionConflictError extends Error {}

function toDocument({ code, ...rest }: RoomRecord): RoomDocument {
  return { _id: code, ...rest };
}

function toRecord({ _id, ...rest }: RoomDocument): RoomRecord {
  return { code: _id, ...rest };
}

/**
 * Stores each room, including its prize awards, as one document so every
 * accepted transition is written atomically.
 */
@Injectable()
export class MongoRoomRepository extends RoomRepository implements OnModuleDestroy {
  private readonly logger = new Logger(MongoRoomRepository.name);

  private constructor(
    private readonly client: MongoClient,
    private readonly rooms: Collection<RoomDocument>,
  ) {
    super();
  }

  static async connect(uri: string, dbName?: string): Promise<MongoRoomRepository> {
    const client = new MongoClient(uri, { ignoreUndefined: true });
    await client.connect();
    const rooms = client.db(dbName).collection<RoomDocument>('rooms');
    // MongoDB's TTL monitor also removes inactive rooms as a backstop.
    await rooms.createIndex(
      { updatedAt: 1 },
      { expireAfterSeconds: ROOM_RETENTION_DAYS * 24 * 60 * 60 },
    );
    await rooms.createIndex({ 'state.round.phase': 1 });
    return new MongoRoomRepository(client, rooms);
  }

  async onModuleDestroy() {
    await this.client.close();
  }

  async insert(record: RoomRecord) {
    try {
      await this.rooms.insertOne(toDocument(record));
      return true;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return false;
      throw error;
    }
  }

  async find(code: string) {
    const doc = await this.rooms.findOne({ _id: code });
    return doc ? toRecord(doc) : null;
  }

  /** Rejects the write if another writer saved this room in the meantime. */
  async save(record: RoomRecord) {
    const { _id, ...doc } = toDocument(record);
    const result = await this.rooms.replaceOne(
      { _id, version: { $lt: record.version } },
      doc,
    );
    if (result.matchedCount === 0) {
      this.logger.error(`Version conflict saving room ${_id}`);
      throw new VersionConflictError(`Room ${_id} was modified concurrently.`);
    }
  }

  async findWithActiveRounds() {
    const docs = await this.rooms
      .find({ 'state.round.phase': { $exists: true, $ne: 'finished' } })
      .toArray();
    return docs.map(toRecord);
  }

  async deleteInactiveSince(cutoff: Date) {
    const stale = await this.rooms
      .find({ updatedAt: { $lt: cutoff } }, { projection: { _id: 1 } })
      .toArray();
    const codes = stale.map((doc) => doc._id);
    if (codes.length) await this.rooms.deleteMany({ _id: { $in: codes } });
    return codes;
  }
}
