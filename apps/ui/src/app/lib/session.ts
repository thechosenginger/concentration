/** Credentials are kept per room in localStorage so refreshes reconnect. */
export interface StoredSession {
  token: string;
  playerId?: string;
}

type Role = 'admin' | 'player';

const key = (code: string, role: Role) => `concentration:${role}:${code.toUpperCase()}`;

export function loadSession(code: string, role: Role): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(key(code, role));
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(code: string, role: Role, session: StoredSession) {
  window.localStorage.setItem(key(code, role), JSON.stringify(session));
}

export function clearSession(code: string, role: Role) {
  window.localStorage.removeItem(key(code, role));
}

/**
 * Accepts a credential passed in the URL fragment (`#token=...`), stores it,
 * and removes it from the address bar.
 */
export function consumeFragmentToken(code: string, role: Role): void {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('token');
  if (!token) return;
  saveSession(code, role, { token });
  window.history.replaceState(null, '', window.location.pathname);
}
