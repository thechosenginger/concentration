import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import { CreateRoomResponse, JoinRoomResponse, RoomView } from '@concentration/contracts';
import { AppModule } from '../app.module';
import { InMemoryRoomRepository, RoomRecord, RoomRepository } from './room.repository';

/** Simulates database latency so queued commits overlap new connections. */
class SlowRepository extends InMemoryRoomRepository {
  override async save(record: RoomRecord) {
    await new Promise((r) => setTimeout(r, 40));
    return super.save(record);
  }
}

jest.setTimeout(20_000);

describe('simultaneous connections', () => {
  let app: INestApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(RoomRepository)
      .useValue(new SlowRepository())
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  });

  const post = async <T>(path: string, body?: unknown) =>
    (await (await fetch(`${url}/api${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })).json()) as T;

  it('keeps every player connected when many connect at once', async () => {
    const room = await post<CreateRoomResponse>('/rooms');
    const joins = await Promise.all(
      Array.from({ length: 8 }, (_, i) => post<JoinRoomResponse>(`/rooms/${room.roomCode}/players`, { nickname: `P${i}` })),
    );
    let replaced = 0;
    joins.forEach((join) => {
      const socket = io(url, { auth: { roomCode: room.roomCode, token: join.playerToken }, transports: ['websocket'], forceNew: true });
      socket.on('sessionReplaced', () => replaced++);
      sockets.push(socket);
    });

    const admin = io(url, { auth: { roomCode: room.roomCode, token: room.adminToken }, transports: ['websocket'], forceNew: true });
    sockets.push(admin);
    await new Promise<void>((resolve) =>
      admin.on('state', (view: RoomView) => {
        if (view.players.filter((p) => p.connected).length === 8) resolve();
      }),
    );
    await new Promise((r) => setTimeout(r, 300));

    expect(replaced).toBe(0);
    expect(sockets.every((s) => s.connected)).toBe(true);
  });
});
