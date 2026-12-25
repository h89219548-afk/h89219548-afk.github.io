import type { GameEvents } from '../core/events/gameEvents';
import type { GameSystem, SystemContext } from '../core/types/system';
import type { ClockSnapshot } from '../core/time/GameClock';

export type SystemStatus = 'registered' | 'active' | 'failed';

interface Entry {
  system: GameSystem;
  status: SystemStatus;
  subscriptions: (() => void)[];
}

export class SystemRegistry {
  private readonly entries = new Map<string, Entry>();
  private started: Entry[] = [];
  private initialized = false;

  constructor(private readonly context: SystemContext) {}

  register(system: GameSystem): void {
    if (this.initialized) throw new Error('Cannot register while systems are active');
    const interval = system.interval ?? 1;
    if (!system.id?.trim() || typeof system.init !== 'function' || typeof system.dispose !== 'function' || !Number.isInteger(interval) || interval < 1) {
      throw new Error(`Invalid system: ${system.id}`);
    }
    if (this.entries.has(system.id)) throw new Error(`System already registered: ${system.id}`);
    this.entries.set(system.id, { system, status: 'registered', subscriptions: [] });
    this.context.events.emit('system:registered', { id: system.id });
  }

  /** Initialises in dependency order. On any failure everything is rolled back. */
  initAll(): void {
    if (this.initialized) return;
    const order = this.resolveOrder();
    this.initialized = true;
    for (const entry of order) {
      this.started.push(entry);
      try {
        entry.system.init({
          ...this.context,
          subscribe: (event, handler) => {
            entry.subscriptions.push(this.context.events.on(event, handler));
          },
        });
        entry.status = 'active';
      } catch (error) {
        this.fail(entry, 'init', error);
        this.disposeAll({ keepRegistered: true });
        throw new Error(`System "${entry.system.id}" failed to initialise`, { cause: error });
      }
    }
  }

  /** A system that throws is taken out of the loop; the others keep running. */
  updateAll(time: ClockSnapshot): void {
    for (const entry of this.started) {
      const { system } = entry;
      if (entry.status !== 'active' || time.day % (system.interval ?? 1) !== 0) continue;
      try {
        system.update?.(time);
      } catch (error) {
        this.fail(entry, 'update', error);
      }
    }
  }

  /** Disposes systems in reverse initialisation order. */
  disposeAll({ keepRegistered = false } = {}): void {
    for (const entry of this.started.reverse()) {
      entry.subscriptions.splice(0).forEach((off) => off());
      try {
        entry.system.dispose();
        if (entry.status === 'active') entry.status = 'registered';
      } catch (error) {
        this.fail(entry, 'dispose', error);
      }
    }
    this.started = [];
    this.initialized = false;
    if (!keepRegistered) this.entries.clear();
  }

  saveStates(): Record<string, unknown> {
    return Object.fromEntries([...this.entries].flatMap(([id, { system }]) => (system.saveState ? [[id, structuredClone(system.saveState())]] : [])));
  }

  /** A save that names an unregistered system is rejected, not silently dropped. */
  loadStates(states: Record<string, unknown>): void {
    const targets = Object.entries(states).map(([id, state]) => {
      const system = this.entries.get(id)?.system;
      if (!system?.loadState) throw new Error(`Missing system: ${id}`);
      return () => system.loadState!(structuredClone(state));
    });
    targets.forEach((apply) => apply());
    // Systems absent from an older save start clean.
    this.entries.forEach(({ system }, id) => { if (!(id in states)) system.resetState?.(); });
  }

  get<T extends GameSystem = GameSystem>(id: string): T | undefined {
    return this.entries.get(id)?.system as T | undefined;
  }

  statusOf(id: string): SystemStatus | undefined { return this.entries.get(id)?.status; }

  get activeIds(): string[] {
    return this.started.filter((e) => e.status === 'active').map((e) => e.system.id);
  }

  get count(): number { return this.entries.size; }

  private fail(entry: Entry, phase: GameEvents['system:failed']['phase'], error: unknown): void {
    entry.status = 'failed';
    this.context.logger?.error(entry.system.id, `${phase} failed`, error);
    this.context.events.emit('system:failed', { id: entry.system.id, phase });
  }

  private resolveOrder(): Entry[] {
    const order: Entry[] = [];
    const visiting = new Set<string>();
    const done = new Set<string>();
    const visit = (id: string) => {
      if (done.has(id)) return;
      const entry = this.entries.get(id);
      if (!entry) throw new Error(`Missing dependency: ${id}`);
      if (visiting.has(id)) throw new Error(`Circular dependency at: ${id}`);
      visiting.add(id);
      entry.system.dependencies?.forEach(visit);
      done.add(id);
      order.push(entry);
    };
    this.entries.forEach((_, id) => visit(id));
    return order;
  }
}
