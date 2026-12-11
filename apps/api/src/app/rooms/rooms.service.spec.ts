import { addPlayer, applyAdminCommand, setConnected } from '@concentration/engine';
import { Clock } from './clock';
import { InMemoryRoomRepository } from './room.repository';
import { RoomsService } from './rooms.service';

describe('RoomsService restart recovery', () => {
  it('restores an in-progress round paused with everyone disconnected', async () => {
    const clock = new Clock();
    const repository = new InMemoryRoomRepository();
    const before = new RoomsService(repository, clock);
    const { roomCode } = await before.createRoom();
    before.onModuleDestroy();

    const record = await repository.find(roomCode);
    if (!record) throw new Error('missing room');
    let state = record.state;
    for (const name of ['Ann', 'Bob']) {
      const added = addPlayer(state, name, clock.context());
      if (!added.ok) throw new Error(added.error);
      const connected = setConnected(added.state, added.playerId as string, true, clock.context());
      if (!connected.ok) throw new Error(connected.error);
      state = connected.state;
    }
    const started = applyAdminCommand(state, { playerId: null, isAdmin: true }, { type: 'startRound' }, clock.context());
    if (!started.ok) throw new Error(started.error);
    await repository.save({ ...record, state: started.state, version: 5 });

    const after = new RoomsService(repository, clock);
    await after.onModuleInit();
    after.onModuleDestroy();

    const restored = await repository.find(roomCode);
    expect(restored?.version).toBe(6);
    expect(restored?.state.paused).toBe('notEnoughPlayers');
    expect(restored?.state.players.every((p) => !p.connected)).toBe(true);
    expect(restored?.state.round?.timer?.deadline).toBeNull();
    expect(restored?.state.round?.timer?.remainingMs).toBeGreaterThan(0);
  });
});
