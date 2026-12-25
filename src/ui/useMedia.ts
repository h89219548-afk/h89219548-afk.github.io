import { useSyncExternalStore } from 'react';

export const MOBILE = '(max-width: 700px), (max-height: 500px) and (orientation: landscape)';

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (change) => { const m = window.matchMedia(query); m.addEventListener('change', change); return () => m.removeEventListener('change', change); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
