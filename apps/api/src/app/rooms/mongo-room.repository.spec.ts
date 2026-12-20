import { MongoMemoryServer } from 'mongodb-memory-server';
import { createGame } from '@concentration/engine';
import { MongoRoomRepository, VersionConflictError } from './mongo-room.repository';
import { RoomRecord } from './room.repository';

jest.setTimeout(120_000);

let server: MongoMemoryServer;
let repository: MongoRoomRepository;

beforeAll(async () => {
  // First launch can be slow (e.g. macOS scanning the downloaded binary).
  server = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
  repository = await MongoRoomRepository.connect(server.getUri(), 'test');
});

afterAll(async () => {
  await repository?.onModuleDestroy();
  await server?.stop();
});

function record(code: string, updatedAt = new Date()): RoomRecord {
  const ctx = { now: updatedAt.getTime(), random: () => 0.5, newId: () => `id-${code}` };
  return {
    code,
    version: 1,
    state: createGame(code, ctx),
    adminTokenHash: 'hash',
    playerTokens: {},
    recentCommands: [],
    updatedAt,
  };
}

describe('MongoRoomRepository', () => {
  it('round-trips rooms and rejects duplicate codes', async () => {
    const room = record('AAAAAA');
    expect(await repository.insert(room)).toBe(true);
    expect(await repository.insert(room)).toBe(false);
    expect(await repository.find('AAAAAA')).toEqual(room);
  });

  it('rejects stale writes', async () => {
    const room = record('BBBBBB');
    await repository.insert(room);
    await repository.save({ ...room, version: 2 });
    await expect(repository.save({ ...room, version: 2 })).rejects.toBeInstanceOf(VersionConflictError);
  });

  it('finds active rounds and deletes inactive rooms', async () => {
    const active = record('CCCCCC');
    active.state.round = { phase: 'picking' } as RoomRecord['state']['round'];
    await repository.insert(active);
    await repository.insert(record('DDDDDD', new Date(0)));

    expect((await repository.findWithActiveRounds()).map((r) => r.code)).toEqual(['CCCCCC']);
    expect(await repository.deleteInactiveSince(new Date(1000))).toEqual(['DDDDDD']);
    expect(await repository.find('DDDDDD')).toBeNull();
  });
});
