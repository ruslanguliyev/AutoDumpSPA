import { useCallback, useSyncExternalStore } from 'react';

/**
 * Subscribes to `matchMedia` so layout can follow the real viewport, not a guessed breakpoint.
 * The server has no viewport and answers false; React keeps that answer while it
 * hydrates and switches to the real one right after, so the HTML still matches.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
