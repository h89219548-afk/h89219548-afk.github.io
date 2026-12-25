import type { CountryState } from './EconomySystem';

export type Provenance = 'REAL_DATA' | 'SCENARIO_DATA' | 'GENERATED_ESTIMATE' | 'UNKNOWN';
export interface EconomyStatus { initialized: boolean; population: Provenance; gdp: Provenance; fiscal: Provenance; initialDebt: Provenance }
/** Read-only. Only the loaded real baseline counts as REAL_DATA; taxes and spending are always scenario assumptions. */
export function economyStatus(e: CountryState | undefined): EconomyStatus {
  if (!e) return { initialized: false, population: 'UNKNOWN', gdp: 'UNKNOWN', fiscal: 'UNKNOWN', initialDebt: 'UNKNOWN' };
  const base: Provenance = e.baseline ? 'REAL_DATA' : 'SCENARIO_DATA';
  return { initialized: true, population: base, gdp: base, fiscal: 'SCENARIO_DATA', initialDebt: e.baseline ? 'UNKNOWN' : 'SCENARIO_DATA' };
}
