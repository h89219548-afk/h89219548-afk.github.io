import { chronicle } from '../../systems/chronicle/ChronicleSystem';
import { economy } from '../../systems/economy/EconomySystem';
import { politics } from '../../systems/politics/PoliticalSystem';

export type Effects = Parameters<typeof economy.applyPolicyEffects>[1];

/** A direct executive decision: applies to the economy, moves approval and is logged. */
export function decide(countryId: string, label: string, effects: Effects, approval = 0): boolean {
  if (!economy.applyPolicyEffects(countryId, effects)) return false;
  if (approval) politics.act(countryId, (s) => { s.government.approval = Math.max(0, Math.min(100, s.government.approval + approval)); return true; });
  chronicle.add({ category: 'decision', title: 'قرار حكومي: {x}', x: label, a: countryId });
  return true;
}
