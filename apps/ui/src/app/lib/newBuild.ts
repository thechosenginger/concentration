/** The content-hashed main bundle a page loaded, e.g. "main.b4e028546921509b.js". */
export function mainBundle(html: string): string | null {
  return html.match(/main\.[0-9a-f]{8,}\.js/)?.[0] ?? null;
}

/** True when the server's page loads a different (newer) build than this one. */
export function isNewBuild(currentHtml: string, serverHtml: string): boolean {
  const current = mainBundle(currentHtml);
  const latest = mainBundle(serverHtml);
  return !!current && !!latest && current !== latest;
}

/**
 * After a reconnect (a deploy restarts the server), reload if a newer build is
 * live, so nobody keeps playing on old code or images. Game state lives on the
 * server, so a reload loses nothing.
 */
export async function reloadIfNewBuild(): Promise<boolean> {
  try {
    const response = await fetch('/', { cache: 'no-store' });
    if (!response.ok) return false;
    if (!isNewBuild(document.documentElement.outerHTML, await response.text()))
      return false;
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}
