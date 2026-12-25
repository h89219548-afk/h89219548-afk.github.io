import type { GameSystem } from '../../core/types/system';
import { economy, settle } from '../economy/EconomySystem';
import { territory } from '../territory/TerritorySystem';

export interface Deal { a: string; b: string; from: [number, number]; to: [number, number] }

/** Simplified trade: every 30 days each partner pays down debt by 0.1% of the smaller GDP. */
export class TradeSystem implements GameSystem {
  readonly id = 'trade';
  readonly interval = 30;
  private deals: Deal[] = [];
  private version = 0;
  private listeners = new Set<() => void>();
  init() {}
  dispose() { this.resetState(); }
  resetState() { this.deals = []; this.changed(); }
  all(): readonly Deal[] { return this.deals; }

  /** Set by diplomacy: pairs under sanctions cannot sign or profit. */
  blocked: (a: string, b: string) => boolean = () => false;

  /** A deal stops paying while either side is under foreign control. */
  active(d: Deal) { return !this.blocked(d.a, d.b) && territory.ownerOf(d.a) === d.a && territory.ownerOf(d.b) === d.b; }
  gain(d: Deal) {
    const a = economy.get(d.a), b = economy.get(d.b);
    return a && b && this.active(d) ? Math.min(a.gdp.nominal, b.gdp.nominal) * 0.001 : 0;
  }
  sign(deal: Deal) {
    if (deal.a === deal.b || this.blocked(deal.a, deal.b) || this.deals.some((d) => d.a === deal.a && d.b === deal.b)) return false;
    this.deals = [...this.deals, deal]; this.changed(); return true;
  }
  cancel(a: string, b: string) { this.deals = this.deals.filter((d) => d.a !== a || d.b !== b); this.changed(); }
  update() {
    for (const d of this.deals) {
      const gain = this.gain(d);
      for (const id of [d.a, d.b]) { const s = economy.get(id); if (s && gain) settle(s, gain); }
    }
  }
  saveState() { return { version: 1, deals: this.deals }; }
  loadState(state: unknown) {
    const s = state as { version?: unknown; deals?: unknown } | null;
    if (s?.version !== 1 || !Array.isArray(s.deals) || s.deals.some((d) => !Array.isArray(d?.from) || !Array.isArray(d?.to))) throw new Error('Invalid trade state');
    this.deals = structuredClone(s.deals) as Deal[]; this.changed();
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.listeners.forEach((fn) => fn()); }
}
export const trade = new TradeSystem();
