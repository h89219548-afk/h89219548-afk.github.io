import type { GameSystem } from '../../core/types/system';
import type { ClockSnapshot } from '../../core/time/GameClock';
import { economy } from '../economy/EconomySystem';
import { military } from '../military/MilitarySystem';
import { trade } from '../trade/TradeSystem';

export interface Report { seq: number; by: string; target: string; date: string; army: number; air: number; navy: number; deals: number; treasury?: number; debt?: number }
export interface Mission { by: string; target: string; daysLeft: number }
export const MISSION_DAYS = 30;
export const MISSION_COST = 0.001;

/** A mission costs money, takes 30 days and returns a dated snapshot of the target's simulated state. */
export class IntelligenceSystem implements GameSystem {
  readonly id = 'intelligence';
  private missions: Mission[] = [];
  private files: Report[] = [];
  private version = 0;
  private listeners = new Set<() => void>();

  init() {}
  dispose() { this.resetState(); }
  resetState() { this.missions = []; this.files = []; this.changed(); }
  pending(by: string) { return this.missions.filter((m) => m.by === by); }
  reports(by: string) { return this.files.filter((r) => r.by === by); }
  all(): readonly Report[] { return this.files; }

  launch(by: string, target: string): boolean {
    if (!target || by === target || this.missions.some((m) => m.by === by && m.target === target) || !economy.charge(by, MISSION_COST)) return false;
    this.missions = [...this.missions, { by, target, daysLeft: MISSION_DAYS }];
    this.changed();
    return true;
  }

  update({ date }: ClockSnapshot) {
    if (!this.missions.length) return;
    const still: Mission[] = [];
    for (const m of this.missions) {
      if (m.daysLeft > 1) { still.push({ ...m, daysLeft: m.daysLeft - 1 }); continue; }
      const s = economy.get(m.target);
      this.files = [...this.files, {
        seq: (this.files.at(-1)?.seq ?? 0) + 1, by: m.by, target: m.target, date,
        army: military.all().filter((u) => u.owner === m.target).length, ...military.forces(m.target),
        deals: trade.all().filter((d) => d.a === m.target || d.b === m.target).length,
        ...(s && { treasury: s.treasury ?? 0, debt: s.debt }),
      }].slice(-30);
    }
    this.missions = still;
    this.changed();
  }

  saveState() { return { version: 1, missions: this.missions, files: this.files }; }
  loadState(state: unknown) {
    const s = state as { version?: unknown; missions?: Mission[]; files?: Report[] } | null;
    if (s?.version !== 1 || !Array.isArray(s.missions) || !Array.isArray(s.files)) throw new Error('Invalid intelligence state');
    this.missions = structuredClone(s.missions); this.files = structuredClone(s.files); this.changed();
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.listeners.forEach((fn) => fn()); }
}
export const intelligence = new IntelligenceSystem();
