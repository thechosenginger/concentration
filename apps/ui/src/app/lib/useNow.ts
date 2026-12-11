import { useEffect, useState } from 'react';

/** Re-renders on an interval while `active`, returning the current time. */
export function useNow(now: () => number, active: boolean, intervalMs = 250): number {
  const [value, setValue] = useState(now);
  useEffect(() => {
    if (!active) return;
    setValue(now());
    const id = setInterval(() => setValue(now()), intervalMs);
    return () => clearInterval(id);
  }, [now, active, intervalMs]);
  return value;
}
