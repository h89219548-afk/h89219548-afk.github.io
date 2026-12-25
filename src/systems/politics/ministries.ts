import { SCENARIO, type CountryState } from '../economy/EconomySystem';

/** Ministries with a direct budget line in the economy model. Others have no modelled budget. */
export const MINISTRY_SPEND = { Education: ['education', 'educationSpend'], Health: ['health', 'healthSpend'], Infrastructure: ['infrastructure', 'infrastructureSpend'] } as const;
export type BudgetedPortfolio = keyof typeof MINISTRY_SPEND;
export const isBudgeted = (portfolio: string): portfolio is BudgetedPortfolio => Object.hasOwn(MINISTRY_SPEND, portfolio);

/** Performance target = minister capacity + 5 points per 1% of GDP above (or below) the scenario baseline. */
export function ministryTarget(portfolio: string, capacity: number, e: CountryState | undefined): number {
  if (!e || !isBudgeted(portfolio)) return capacity;
  const key = MINISTRY_SPEND[portfolio][0];
  return Math.max(0, Math.min(100, capacity + (e.params.spend[key] - SCENARIO.spend[key]) * 500));
}
