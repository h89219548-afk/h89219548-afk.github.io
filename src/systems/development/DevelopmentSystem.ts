import type { GameSystem } from '../../core/types/system';
import { economy } from '../economy/EconomySystem';

type Gain = Parameters<typeof economy.develop>[1];
export interface ProjectType { id: string; group: 'infrastructure' | 'technology'; label: string; cost: number; days: number; gain: Gain; effect: string }

/** Scenario projects. Levels count what was built during this game, not real-world assets. */
export const PROJECTS: ProjectType[] = [
  { id: 'roads', group: 'infrastructure', label: 'الطرق', cost: 0.01, days: 90, gain: { capacity: 0.008 }, effect: 'القدرة الإنتاجية +0.8%' },
  { id: 'rail', group: 'infrastructure', label: 'السكك الحديدية', cost: 0.02, days: 180, gain: { capacity: 0.012 }, effect: 'القدرة الإنتاجية +1.2%' },
  { id: 'ports', group: 'infrastructure', label: 'الموانئ', cost: 0.015, days: 150, gain: { capacity: 0.006, productivity: 0.003 }, effect: 'القدرة +0.6% والإنتاجية +0.3%' },
  { id: 'airports', group: 'infrastructure', label: 'المطارات', cost: 0.015, days: 150, gain: { productivity: 0.005 }, effect: 'الإنتاجية +0.5%' },
  { id: 'power', group: 'infrastructure', label: 'شبكة الكهرباء', cost: 0.02, days: 180, gain: { energy: 0.05 }, effect: 'قدرة توليد الطاقة +5%' },
  { id: 'industrial', group: 'infrastructure', label: 'المنشآت الصناعية', cost: 0.025, days: 210, gain: { capacity: 0.02 }, effect: 'القدرة الإنتاجية +2%' },
  { id: 'urban', group: 'infrastructure', label: 'التنمية الحضرية', cost: 0.015, days: 180, gain: { urban: 0.005, productivity: 0.002 }, effect: 'التحضر +0.5 نقطة والإنتاجية +0.2%' },
  { id: 'techIndustry', group: 'technology', label: 'تقنيات الصناعة', cost: 0.015, days: 240, gain: { productivity: 0.015 }, effect: 'الإنتاجية +1.5%' },
  { id: 'techEnergy', group: 'technology', label: 'تقنيات الطاقة', cost: 0.015, days: 240, gain: { energy: 0.08 }, effect: 'قدرة توليد الطاقة +8%' },
  { id: 'techFarm', group: 'technology', label: 'التقنيات الزراعية', cost: 0.01, days: 240, gain: { food: 0.05 }, effect: 'مردود الغذاء +5%' },
  { id: 'techMilitary', group: 'technology', label: 'التقنيات العسكرية', cost: 0.02, days: 300, gain: {}, effect: 'مؤشر القوة العسكرية +10%' },
];
export const MAX_LEVEL = 5;
export interface Active { countryId: string; type: string; daysLeft: number }
export interface Completed { seq: number; countryId: string; type: string; level: number }

export class DevelopmentSystem implements GameSystem {
  readonly id = 'development';
  private levels: Record<string, Record<string, number>> = {};
  private queue: Active[] = [];
  private done: Completed[] = [];
  private version = 0;
  private listeners = new Set<() => void>();

  init() {}
  dispose() { this.resetState(); }
  resetState() { this.levels = {}; this.queue = []; this.done = []; this.changed(); }
  level(countryId: string, type: string) { return this.levels[countryId]?.[type] ?? 0; }
  active(countryId: string) { return this.queue.filter((q) => q.countryId === countryId); }
  completed(): readonly Completed[] { return this.done; }

  /** The cost is paid up front. One project of each type at a time. */
  start(countryId: string, type: string): boolean {
    const p = PROJECTS.find((x) => x.id === type);
    if (!p || this.level(countryId, type) >= MAX_LEVEL || this.queue.some((q) => q.countryId === countryId && q.type === type)) return false;
    if (!economy.charge(countryId, p.cost)) return false;
    this.queue = [...this.queue, { countryId, type, daysLeft: p.days }];
    this.changed();
    return true;
  }

  update() {
    if (!this.queue.length) return;
    const still: Active[] = [];
    for (const q of this.queue) {
      if (q.daysLeft > 1) { still.push({ ...q, daysLeft: q.daysLeft - 1 }); continue; }
      const level = this.level(q.countryId, q.type) + 1;
      this.levels = { ...this.levels, [q.countryId]: { ...this.levels[q.countryId], [q.type]: level } };
      economy.develop(q.countryId, PROJECTS.find((p) => p.id === q.type)!.gain);
      this.done = [...this.done, { seq: (this.done.at(-1)?.seq ?? 0) + 1, countryId: q.countryId, type: q.type, level }].slice(-50);
    }
    this.queue = still;
    this.changed();
  }

  saveState() { return { version: 1, levels: this.levels, queue: this.queue, done: this.done }; }
  loadState(state: unknown) {
    const s = state as { version?: unknown; levels?: Record<string, Record<string, number>>; queue?: Active[]; done?: Completed[] } | null;
    if (s?.version !== 1 || !s.levels || !Array.isArray(s.queue) || !Array.isArray(s.done)
      || s.queue.some((q) => !PROJECTS.some((p) => p.id === q?.type) || !Number.isFinite(q.daysLeft))) throw new Error('Invalid development state');
    this.levels = structuredClone(s.levels); this.queue = structuredClone(s.queue); this.done = structuredClone(s.done); this.changed();
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.listeners.forEach((fn) => fn()); }
}
export const development = new DevelopmentSystem();
