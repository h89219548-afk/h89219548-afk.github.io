import type { CountryState } from './EconomySystem';
import { INDUSTRIES, powerPlants } from './sectors';
// Derived breakdowns of the monthly state. All shares and coefficients are scenario assumptions.
const WAGE_SHARE = 0.55;

export function details(s: CountryState) {
  const p = s.params, out = s.gdp.real;
  const industry = Object.entries(INDUSTRIES).map(([name, [share, intensity]]) => {
    const x = s.sectorState?.[name], output = x?.output ?? 0, capacity = s.capacity * p.sectors.industry * share;
    return { name, output, capacity, utilization: capacity > 0 ? Math.min(1, output / capacity) : 0,
      workforce: x?.workers ?? 0, energy: output * intensity, wage: x?.wage ?? 0, price: x?.price ?? 100 };
  });
  const energy = Object.entries(powerPlants(s)).map(([name, v]) => ({ name, ...v }));
  const wage = s.employed > 0 ? (out * WAGE_SHARE) / s.employed : 0;
  return {
    industry, energy,
    crops: Object.entries(s.crops ?? {}).map(([name, supply]) => ({ name, supply })),
    wage, householdIncome: wage * s.employed,
    purchasingPower: 100 / s.price,
    dependency: s.ages[1]! > 0 ? (s.ages[0]! + s.ages[2]!) / s.ages[1]! : 0,
    debtToGdp: s.gdp.nominal > 0 ? s.debt / (s.gdp.nominal * 12) : 0,
  };
}

/** Full quarters only. `real` is at base prices (price index 100 at simulation start). */
export function quarters(history: CountryState['history']) {
  const q: Record<string, { gdp: number; real: number; months: number }> = {};
  for (const h of history) {
    if (h.real === undefined) continue; // saves made before real output was recorded
    const key = `${h.date.slice(0, 4)}-Q${Math.ceil(Number(h.date.slice(5, 7)) / 3)}`;
    q[key] ??= { gdp: 0, real: 0, months: 0 };
    q[key].gdp += h.gdp; q[key].real += h.real; q[key].months += 1;
  }
  return Object.entries(q).filter(([, v]) => v.months === 3).map(([quarter, v]) => ({ quarter, gdp: v.gdp, real: v.real }));
}
