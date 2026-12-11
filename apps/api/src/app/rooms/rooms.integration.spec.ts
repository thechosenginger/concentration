import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import {
  AdminRoomView,
  Command,
  CommandResult,
  CreateRoomResponse,
  JoinRoomResponse,
  RoomView,
} from '@concentration/contracts';
import { AppModule } from '../app.module';

jest.setTimeout(15_000);

let app: INestApplication;
let baseUrl: string;
const sockets: Socket[] = [];

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});

afterEach(() => {
  sockets.splice(0).forEach((socket) => socket.disconnect());
});

afterAll(async () => {
  await app.close();
});

async function post<T>(path: string, body?: unknown, token?: string): Promise<{ status: number; body: T }> {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: (await response.json()) as T };
}

interface Client {
  socket: Socket;
  latest: () => RoomView | AdminRoomView | null;
  waitFor: (predicate: (view: RoomView) => boolean) => Promise<RoomView>;
  send: (command: Command, commandId?: string) => Promise<CommandResult>;
}

let commandCounter = 0;

function connect(roomCode: string, token: string): Promise<Client> {
  const socket = io(baseUrl, { auth: { roomCode, token }, transports: ['websocket'], forceNew: true });
  sockets.push(socket);
  let latest: RoomView | null = null;
  const waiters: { predicate: (v: RoomView) => boolean; resolve: (v: RoomView) => void }[] = [];
  socket.on('state', (view: RoomView) => {
    latest = view;
    for (const waiter of [...waiters]) {
      if (waiter.predicate(view)) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(view);
      }
    }
  });
  const client: Client = {
    socket,
    latest: () => latest,
    waitFor: (predicate) =>
      new Promise((resolve, reject) => {
        if (latest && predicate(latest)) return resolve(latest);
        const timer = setTimeout(() => reject(new Error('Timed out waiting for state')), 5_000);
        waiters.push({ predicate, resolve: (v) => { clearTimeout(timer); resolve(v); } });
      }),
    send: (command, commandId = `cmd-${++commandCounter}`) =>
      socket.emitWithAck('command', { commandId, command }),
  };
  return new Promise((resolve, reject) => {
    socket.once('connect_error', reject);
    socket.once('state', () => resolve(client));
  });
}

async function setupRoom(playerNames = ['Ann', 'Bob']) {
  const { body: room } = await post<CreateRoomResponse>('/rooms');
  const admin = await connect(room.roomCode, room.adminToken);
  const players: { join: JoinRoomResponse; client: Client }[] = [];
  for (const nickname of playerNames) {
    const { body: join } = await post<JoinRoomResponse>(`/rooms/${room.roomCode.toLowerCase()}/players`, { nickname });
    players.push({ join, client: await connect(room.roomCode, join.playerToken) });
  }
  await admin.waitFor((v) => v.players.filter((p) => p.connected).length === playerNames.length);
  return { room, admin, players };
}

async function startRound() {
  const setup = await setupRoom();
  expect(await setup.admin.send({ type: 'startRound' })).toMatchObject({ ok: true });
  const view = await setup.players[0].client.waitFor((v) => !!v.round);
  const activeId = view.round?.activePlayerId;
  const active = setup.players.find((p) => p.join.playerId === activeId);
  const other = setup.players.find((p) => p.join.playerId !== activeId);
  if (!active || !other) throw new Error('Expected an active and an inactive player');
  return { ...setup, active: active.client, other: other.client };
}

describe('rooms over Socket.IO', () => {
  it('rejects unknown credentials and duplicate nicknames', async () => {
    const { body: room } = await post<CreateRoomResponse>('/rooms');
    await expect(connect(room.roomCode, 'nope')).rejects.toThrow('unauthorized');

    await post(`/rooms/${room.roomCode}/players`, { nickname: 'Ann' });
    const duplicate = await post<{ message: string }>(`/rooms/${room.roomCode}/players`, { nickname: 'ann' });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.message).toMatch(/taken/);
  });

  it('shares one board, enforces turns, and filters admin data', async () => {
    const { admin, active, other } = await startRound();

    expect(await other.send({ type: 'chooseSolve' })).toEqual({ ok: false, error: "It isn't your turn." });
    expect(await active.send({ type: 'startRound' })).toMatchObject({ ok: false });
    expect(await active.send({ type: 'chooseSolve' })).toMatchObject({ ok: true });

    const seen = await other.waitFor((v) => v.round?.phase === 'solving');
    expect('admin' in seen).toBe(false);
    const adminView = await admin.waitFor((v) => v.round?.phase === 'solving');
    expect('admin' in adminView).toBe(true);
  });

  it('ignores duplicate commands and serializes concurrent ones', async () => {
    const { active } = await startRound();
    const [first, again] = await Promise.all([
      active.send({ type: 'chooseSolve' }, 'same-id'),
      active.send({ type: 'chooseSolve' }, 'same-id'),
    ]);
    // A replayed id returns the original result instead of re-applying.
    expect(first).toMatchObject({ ok: true });
    expect(again).toEqual(first);
    expect(await active.send({ type: 'chooseSolve' }, 'new-id')).toMatchObject({ ok: false });

    const results = await Promise.all([
      active.send({ type: 'submitAnswer', answer: 'wrong one' }),
      active.send({ type: 'submitAnswer', answer: 'wrong two' }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it('resolves a pair on the server timer', async () => {
    const { active } = await startRound();
    for (let square = 1; active.latest()?.round?.phase !== 'resolving'; square++) {
      const version = active.latest()?.version as number;
      expect(await active.send({ type: 'selectSquare', square })).toMatchObject({ ok: true });
      const view = await active.waitFor((v) => v.version > version);
      if (view.round?.phase === 'mysteryMessage') {
        await active.send({ type: 'dismissMessage' });
        await active.waitFor((v) => v.round?.phase === 'picking');
      }
    }
    const resolved = await active.waitFor((v) => v.round?.phase !== 'resolving');
    expect(['picking', 'prizeMessage']).toContain(resolved.round?.phase);
  });

  it('lets the newest tab take over and sends a snapshot on reconnect', async () => {
    const { room, players } = await startRound();
    const token = players[0].join.playerToken;
    const first = players[0].client;
    const replaced = new Promise((resolve) => first.socket.once('sessionReplaced', resolve));

    const second = await connect(room.roomCode, token);
    await replaced;
    expect(second.latest()?.round).not.toBeNull();
    expect(second.latest()?.you.playerId).toBe(players[0].join.playerId);
  });

  it('keeps rooms isolated', async () => {
    const roomA = await setupRoom(['A1', 'A2']);
    const roomB = await setupRoom(['B1', 'B2']);
    const versionB = roomB.admin.latest()?.version;
    await roomA.admin.send({ type: 'startRound' });
    await roomA.players[0].client.waitFor((v) => !!v.round);
    expect(roomB.admin.latest()?.version).toBe(versionB);
    expect(roomB.admin.latest()?.round).toBeNull();
  });

  it('plays a complete game through the solve-only endgame', async () => {
    const { admin, players } = await setupRoom(['Ann']);
    expect(await admin.send({ type: 'joinAsPlayer', nickname: 'Host' })).toMatchObject({ ok: true });
    expect(await admin.send({ type: 'startRound' })).toMatchObject({ ok: true });
    const ann = players[0].client;
    const annId = players[0].join.playerId;

    // Uses the admin's privileged layout to play perfectly as whoever is active.
    for (let guard = 0; guard < 60; guard++) {
      const view = (await admin.waitFor((v) => !!v.round && v.round.phase !== 'resolving')) as AdminRoomView;
      const round = view.round;
      if (!round || round.phase === 'finished') break;
      const actor = round.activePlayerId === annId ? ann : admin;
      if (round.phase === 'prizeMessage' || round.phase === 'mysteryMessage') {
        expect(await actor.send({ type: 'dismissMessage' })).toMatchObject({ ok: true });
      } else if (round.phase === 'solving') {
        const puzzle = view.admin.puzzles.find((p) => p.image === round.puzzleImage);
        expect(round.endgame).toBe(true);
        expect(await actor.send({ type: 'submitAnswer', answer: puzzle?.answers[0] ?? '' })).toMatchObject({ ok: true });
      } else {
        const layout = view.admin.roundLayout ?? [];
        const covered = round.squares.filter((s) => s.state === 'covered').map((s) => s.square);
        const first = covered.find((n) => layout[n - 1] !== null);
        const target = first === undefined
          ? covered[0]
          : covered.find((n) => n !== first && layout[n - 1] === layout[first - 1]);
        if (first !== undefined) {
          expect(await actor.send({ type: 'selectSquare', square: first })).toMatchObject({ ok: true });
        }
        expect(await actor.send({ type: 'selectSquare', square: target as number })).toMatchObject({ ok: true });
      }
      await admin.waitFor((v) => v.version > view.version);
    }

    const final = await ann.waitFor((v) => v.round?.phase === 'finished');
    expect(final.awards.filter((a) => a.kind === 'match' || a.kind === 'none')).toHaveLength(12);
    expect(final.awards.filter((a) => a.kind === 'big')).toHaveLength(1);
    // The participating host's privileged data never reaches other players.
    expect('admin' in final).toBe(false);
    expect(JSON.stringify(final)).not.toMatch(/roundLayout|answers/);
  }, 60_000);

  it('reassigns a lost player credential', async () => {
    const { room, players } = await setupRoom();
    const lost = players[0];
    const removed = new Promise((resolve) => lost.client.socket.once('sessionReplaced', resolve));

    const denied = await post(`/rooms/${room.roomCode}/players/${lost.join.playerId}/reassign`, undefined, 'bad');
    expect(denied.status).toBe(401);

    const { body } = await post<JoinRoomResponse>(
      `/rooms/${room.roomCode}/players/${lost.join.playerId}/reassign`, undefined, room.adminToken,
    );
    await removed;
    await expect(connect(room.roomCode, lost.join.playerToken)).rejects.toThrow('unauthorized');
    const restored = await connect(room.roomCode, body.playerToken);
    expect(restored.latest()?.you.playerId).toBe(lost.join.playerId);
  });
});
