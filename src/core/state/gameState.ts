import type { ClockSnapshot } from '../time/GameClock';
import { StateManager } from './StateManager';

export interface PlayerState {
  playerId: string;
  name: string;
  sessionId: string;
  createdAt: string;
  activeCountryId: string | null;
  selectionStatus: 'none' | 'controlling';
}

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export interface GameState {
  player: PlayerState;
  clock: ClockSnapshot;
}

export function createGameState(clock: ClockSnapshot): StateManager<GameState> {
  return new StateManager<GameState>(
    { clock, player: { playerId: uid(), name: 'اللاعب', sessionId: uid(), createdAt: new Date().toISOString(), activeCountryId: null, selectionStatus: 'none' } },
    { clock: (c) => Number.isInteger(c.day) && c.day >= 0 && c.speed > 0 },
  );
}
