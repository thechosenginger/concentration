import { cacheControlFor } from './cache-control';

describe('cacheControlFor', () => {
  it('lets browsers keep content-hashed build files for a year in production', () => {
    expect(
      cacheControlFor('/app/dist/apps/ui/main.b4e028546921509b.js', true),
    ).toBe('public, max-age=31536000, immutable');
    expect(
      cacheControlFor(
        '/app/dist/apps/ui/roboto-latin-400-normal.853412e19305a4ed3793.woff2',
        true,
      ),
    ).toContain('immutable');
  });

  it('makes browsers check for newer images, whose names do not change', () => {
    expect(
      cacheControlFor(
        '/app/dist/apps/ui/assets/images/common/Christmas/Tiles/tile-01.jpg',
        true,
      ),
    ).toBe('no-cache');
    expect(
      cacheControlFor(
        '/app/dist/apps/ui/assets/images/common/Puzzles/puzzle-12.png',
        true,
      ),
    ).toBe('no-cache');
    expect(cacheControlFor('/app/dist/apps/ui/favicon.ico', true)).toBe(
      'no-cache',
    );
  });

  it('never caches long outside production', () => {
    expect(cacheControlFor('/x/main.b4e028546921509b.js', false)).toBe(
      'no-cache',
    );
  });
});
