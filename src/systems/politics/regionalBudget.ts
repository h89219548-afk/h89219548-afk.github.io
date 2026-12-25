import { economy } from '../economy/EconomySystem';
import { regionShares } from './estimates';
import { clamp, type PoliticalState, type RegionalBudget } from './model';

/** Scenario coefficients. The regional account is a decentralised slice of national public money, not extra GDP. */
export const REGIONAL = { transferShare: 0.04, maxLocalRate: 0.05, interest: 0.004, debtCeilingMonths: 6 };
export const newBudget = (): RegionalBudget => ({ localRate: 0.02, spendingRate: 1, revenue: 0, transfer: 0, spending: 0, balance: 0, debt: 0 });

export function setRegionalBudget(s: PoliticalState, regionId: string, localRate: number, spendingRate: number): boolean {
  const g = s.regions.find(r => r.id === regionId)?.government;
  if (!g || !(localRate >= 0 && localRate <= REGIONAL.maxLocalRate) || !(spendingRate >= 0.5 && spendingRate <= 1.5)) return false;
  g.budget = { ...(g.budget ?? newBudget()), localRate, spendingRate };
  return true;
}

/** Monthly accounts in the units of the national economy's monthly GDP. */
export function regionalBudgetMonth(s: PoliticalState): void {
  const e = economy.get(s.countryId);
  if (!e || !(e.gdp.nominal > 0)) return;
  const shares = regionShares(s, e.regionWeights);
  for (const r of s.regions) {
    const g = r.government;
    if (!g) continue;
    const b = (g.budget ??= newBudget());
    const base = e.gdp.nominal * shares[r.id]!;
    b.revenue = base * b.localRate * (0.5 + r.autonomy / 200);
    b.transfer = base * REGIONAL.transferShare * (0.75 + g.relation / 400);
    const interest = b.debt * REGIONAL.interest;
    const income = b.revenue + b.transfer;
    const overLimit = b.debt > income * REGIONAL.debtCeilingMonths;
    // Over the debt ceiling the region must spend less than it receives.
    b.spending = (overLimit ? income * 0.9 : income * b.spendingRate);
    b.balance = income - b.spending - interest;
    b.debt = Math.max(0, b.debt - b.balance);
    r.approval = clamp(r.approval + (b.spending / income - 1) * 2 - (b.localRate - 0.02) * 20 - (overLimit ? 0.5 : 0));
    r.tension = clamp(r.tension + (overLimit ? 0.6 : 0));
  }
}
