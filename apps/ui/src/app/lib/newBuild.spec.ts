import { isNewBuild, mainBundle } from './newBuild';

const page = (hash: string) =>
  `<html><body><script src="/runtime.1.js"></script><script src="/main.${hash}.js"></script></body></html>`;

describe('new build detection', () => {
  it('finds the hashed main bundle', () => {
    expect(mainBundle(page('b4e028546921509b'))).toBe(
      'main.b4e028546921509b.js',
    );
  });

  it('reloads only when the server serves a different build', () => {
    expect(isNewBuild(page('aaaaaaaaaaaaaaaa'), page('bbbbbbbbbbbbbbbb'))).toBe(
      true,
    );
    expect(isNewBuild(page('aaaaaaaaaaaaaaaa'), page('aaaaaaaaaaaaaaaa'))).toBe(
      false,
    );
  });

  it('never reloads in development, where bundles have no hash', () => {
    expect(
      isNewBuild('<script src="/main.js"></script>', page('bbbbbbbbbbbbbbbb')),
    ).toBe(false);
  });
});
