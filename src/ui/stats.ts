import type { CountryState } from '../systems/economy/EconomySystem';
import { development } from '../systems/development/DevelopmentSystem';
import { military } from '../systems/military/MilitarySystem';

/** Scenario indices with stated formulas; they are not real-world measures. */
export function militaryStrength(id: string): number {
  const f = military.forces(id);
  const units = military.all().filter((u) => u.owner === id).length;
  return Math.round((units * 10 + f.air * 15 + f.navy * 15) * (1 + development.level(id, 'techMilitary') * 0.1));
}
/** Defense share of output compared with the 2% baseline. */
export const readiness = (s: CountryState) => Math.min(100, Math.round((s.params.spend.defense / 0.02) * 75));
