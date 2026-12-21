/**
 * Build files with a content hash in their name (main.3f9c….js) never change, so
 * browsers may keep them for a year. Everything else, such as the tile, card and
 * puzzle images, keeps its name when it changes, so browsers must check for a
 * newer copy each time (a quick 304 when nothing changed).
 */
export function cacheControlFor(path: string, production: boolean): string {
  const hashed = /\.[0-9a-f]{16,}\.[a-z0-9]+$/i.test(path);
  return production && hashed
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';
}
