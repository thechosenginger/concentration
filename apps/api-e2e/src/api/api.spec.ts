import axios from 'axios';

describe('API', () => {
  it('reports health', async () => {
    const res = await axios.get(`/api/health`);
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ status: 'ok' });
  });

  it('creates a room and lets a player join', async () => {
    const room = await axios.post('/api/rooms');
    expect(room.data.roomCode).toMatch(/^[A-Z0-9]{6}$/);
    const join = await axios.post(`/api/rooms/${room.data.roomCode}/players`, { nickname: 'E2E' });
    expect(join.data.playerToken).toEqual(expect.any(String));
  });
});
