import { parseRoute } from './routing';

describe('parseRoute', () => {
  it('parses room and admin paths case-insensitively', () => {
    expect(parseRoute('/')).toEqual({ page: 'home' });
    expect(parseRoute('/room/abc123')).toEqual({ page: 'room', code: 'ABC123' });
    expect(parseRoute('/room/ABC123/admin/')).toEqual({ page: 'admin', code: 'ABC123' });
    expect(parseRoute('/room/../x')).toEqual({ page: 'home' });
  });
});
