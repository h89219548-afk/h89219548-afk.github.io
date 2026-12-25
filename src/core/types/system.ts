import type { EventBus } from '../events/EventBus';
import type { GameEvents } from '../events/gameEvents';
import type { Logger } from '../logging/Logger';
import type { ClockSnapshot } from '../time/GameClock';

export interface SystemContext {
  readonly events: EventBus<GameEvents>;
  readonly logger?: Logger;
}

export interface SystemScope extends SystemContext {
  /** Subscription that is removed automatically when the system is disposed. */
  subscribe<K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): void;
}

/** Contract for every simulation system. Systems must not import UI code. */
export interface GameSystem {
  readonly id: string;
  /** Ids of systems that must be initialised first. */
  readonly dependencies?: readonly string[];
  /** Run update() every N days (default 1). */
  readonly interval?: number;
  init(context: SystemScope): void;
  update?(time: ClockSnapshot): void;
  /** Persistent, JSON-serialisable state. loadState must throw on bad data. */
  saveState?(): unknown;
  loadState?(state: unknown): void;
  resetState?(): void;
  /** Must also be safe after a partial init. */
  dispose(): void;
}
