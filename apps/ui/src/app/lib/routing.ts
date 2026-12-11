import { useEffect, useState } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'room'; code: string }
  | { page: 'admin'; code: string };

export function parseRoute(pathname: string): Route {
  const match = /^\/room\/([A-Za-z0-9]+)(\/admin)?\/?$/.exec(pathname);
  if (!match) return { page: 'home' };
  const code = match[1].toUpperCase();
  return match[2] ? { page: 'admin', code } : { page: 'room', code };
}

export function navigate(path: string) {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  return route;
}

export const roomPath = (code: string) => `/room/${code}`;
export const adminPath = (code: string) => `/room/${code}/admin`;
