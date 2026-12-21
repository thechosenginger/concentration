import { socketOptions } from './useRoom';

describe('socket options', () => {
  it('starts with polling so networks that block WebSockets can still play', () => {
    const options = socketOptions('ABC123', 'token');
    expect(options.transports[0]).toBe('polling');
    expect(options.transports).toContain('websocket');
    expect(options.tryAllTransports).toBe(true);
    expect(options.auth).toEqual({ roomCode: 'ABC123', token: 'token' });
  });
});
