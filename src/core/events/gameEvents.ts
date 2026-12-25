/** Central list of cross-system events. Later phases add theirs by interface merging. */
export interface GameEvents {
  'system:registered': { id: string };
  'system:failed': { id: string; phase: 'init' | 'update' | 'dispose' };
  'engine:status': { status: 'idle' | 'running' | 'stopped' | 'error' };
  'player:country-selected': { countryId: string };
  'player:country-changed': { countryId: string; previousId: string };
  'player:country-cleared': { previousId: string };
  'simulation:paused': Record<string, never>;
  'simulation:resumed': Record<string, never>;
  'simulation:speed-changed': { speed: number };
  'game:saved': { id: string };
  'game:loaded': { id: string };
  'game:autosaved': Record<string, never>;
  'game:autosave-failed': { message: string };
  'clock:tick': { day: number; date: string };
}
