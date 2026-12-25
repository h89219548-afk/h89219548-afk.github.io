import type { GameSystem } from '../../core/types/system';

export type Point = [number, number];
export interface Unit { id: number; owner: string; at: string; to?: string; from: Point; dest: Point; progress: number; days: number }

const km = ([x1, y1]: Point, [x2, y2]: Point) => 111 * Math.hypot((x2 - x1) * Math.cos(((y1 + y2) * Math.PI) / 360), y2 - y1);
export const positionOf = (u: Unit): Point => {
  const t = u.to ? u.progress / u.days : 0;
  return [u.from[0] + (u.dest[0] - u.from[0]) * t, u.from[1] + (u.dest[1] - u.from[1]) * t];
};

export type Branch = 'air' | 'navy';
export type Forces = Record<Branch, number>;
/** Scenario costs as a share of monthly GDP. */
export const COSTS = { army: 0.001, air: 0.002, navy: 0.003, upkeep: 0.0001 };
export const BRANCH_LIMIT = 10;

/** Land formations travel one step per game day; air wings and fleets are national counts. */
export class MilitarySystem implements GameSystem {
  readonly id = 'military';
  private units: Unit[] = [];
  private wings: Record<string, Forces> = {};
  private version = 0;
  private listeners = new Set<() => void>();

  init() {}
  dispose() { this.resetState(); }
  resetState() { this.units = []; this.wings = {}; this.changed(); }
  forces(owner: string): Forces { return this.wings[owner] ?? { air: 0, navy: 0 }; }
  owners(): string[] { return [...new Set([...this.units.map((u) => u.owner), ...Object.keys(this.wings)])]; }
  build(owner: string, branch: Branch): boolean {
    const now = this.forces(owner);
    if (now[branch] >= BRANCH_LIMIT) return false;
    this.wings = { ...this.wings, [owner]: { ...now, [branch]: now[branch] + 1 } };
    this.changed();
    return true;
  }
  all(): readonly Unit[] { return this.units; }

  recruit(owner: string, home: Point): boolean {
    if (this.units.filter((u) => u.owner === owner).length >= 10) return false;
    const id = this.units.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    this.units = [...this.units, { id, owner, at: owner, from: home, dest: home, progress: 0, days: 0 }];
    this.changed();
    return true;
  }

  move(id: number, to: string, point: Point): boolean {
    const u = this.units.find((x) => x.id === id);
    if (!u || u.to || u.at === to) return false;
    Object.assign(u, { to, dest: point, progress: 0, days: Math.max(2, Math.ceil(km(u.from, point) / 500)) });
    this.changed();
    return true;
  }

  /** Defence is one militia plus the holder's units there. Winning costs as many units as the defence. */
  attack(owner: string, place: string, holder: string): boolean {
    if (owner === holder) return false;
    const here = this.units.filter((u) => !u.to && u.at === place);
    const attackers = here.filter((u) => u.owner === owner);
    const defenders = here.filter((u) => u.owner === holder);
    const defence = defenders.length + 1;
    // Air superiority adds support: one point for every two air wings more than the defender has.
    const support = Math.max(0, Math.floor((this.forces(owner).air - this.forces(holder).air) / 2));
    if (!attackers.length || attackers.length + support <= defence) return false;
    const lost = new Set([...defenders, ...attackers.slice(0, defence)]);
    this.units = this.units.filter((u) => !lost.has(u));
    this.changed();
    return true;
  }

  /** Set by the composition root: receives each owner's upkeep share once a month. */
  upkeep: (owner: string, share: number) => void = () => {};

  update(time?: { date: string }) {
    if (time?.date.endsWith('-01')) for (const owner of this.owners()) {
      const f = this.forces(owner);
      this.upkeep(owner, COSTS.upkeep * (this.units.filter((u) => u.owner === owner).length + f.air + f.navy));
    }
    let moved = false;
    for (const u of this.units) {
      if (!u.to) continue;
      moved = true;
      if (++u.progress >= u.days) Object.assign(u, { at: u.to, to: undefined, from: u.dest, progress: 0, days: 0 });
    }
    if (moved) this.changed();
  }

  saveState() { return { version: 1, units: this.units, wings: this.wings }; }
  loadState(state: unknown) {
    const s = state as { version?: unknown; units?: unknown; wings?: Record<string, Forces> } | null;
    if (s?.version !== 1 || !Array.isArray(s.units) || s.units.some((u) => !Array.isArray(u?.from) || !Array.isArray(u?.dest) || typeof u.owner !== 'string')) throw new Error('Invalid military state');
    this.units = structuredClone(s.units) as Unit[];
    this.wings = structuredClone(s.wings ?? {});
    this.changed();
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.listeners.forEach((fn) => fn()); }
}

export const military = new MilitarySystem();
