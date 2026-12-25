import type { GameSystem } from '../../core/types/system';

export interface TerritoryEvent { id: number; type: 'annexed' | 'independent'; date: string; target: string; by: string }

/** Who controls each country's land. Only changes are stored; geometry is never touched. */
export class TerritorySystem implements GameSystem {
  readonly id = 'territory';
  private owners: Record<string, string> = {};
  private log: TerritoryEvent[] = [];
  private version = 0;
  private listeners = new Set<() => void>();

  init() {}
  dispose() { this.resetState(); }
  resetState() { this.owners = {}; this.log = []; this.changed(); }

  ownerOf(id: string): string { return this.owners[id] ?? id; }
  heldBy(owner: string): string[] { return Object.keys(this.owners).filter((id) => this.owners[id] === owner); }

  events(): readonly TerritoryEvent[] { return this.log; }
  private record(type: TerritoryEvent['type'], target: string, by: string, date: string) {
    this.log = [{ id: (this.log[0]?.id ?? 0) + 1, type, date, target, by }, ...this.log].slice(0, 50);
  }

  /** Moves the target, and everything it holds, to the new owner. */
  annex(target: string, by: string, date = ''): boolean {
    const owner = this.ownerOf(by);
    if (!target || !by || owner === target || this.ownerOf(target) === owner) return false;
    for (const id of [target, ...this.heldBy(target)]) this.owners[id] = owner;
    this.record('annexed', target, owner, date);
    this.changed();
    return true;
  }

  release(id: string, date = ''): boolean {
    const by = this.owners[id];
    if (by === undefined) return false;
    this.record('independent', id, by, date);
    delete this.owners[id];
    this.changed();
    return true;
  }

  saveState() { return { version: 1, owners: this.owners, log: this.log }; }
  loadState(state: unknown) {
    const s = state as { version?: unknown; owners?: unknown; log?: unknown } | null;
    if (s?.version !== 1 || !s.owners || typeof s.owners !== 'object' || Array.isArray(s.owners)
      || Object.values(s.owners).some((v) => typeof v !== 'string')) throw new Error('Invalid territory state');
    if (s.log !== undefined && !Array.isArray(s.log)) throw new Error('Invalid territory log');
    this.owners = { ...(s.owners as Record<string, string>) };
    this.log = (s.log as TerritoryEvent[] | undefined) ?? [];
    this.changed();
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.listeners.forEach((fn) => fn()); }
}

export const territory = new TerritorySystem();
