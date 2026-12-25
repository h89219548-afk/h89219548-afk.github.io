import type { PoliticalRegion } from './model';

export type ApprovalBasis = 'player_weights' | 'equal_weights_fallback';
/** Weighted mean of regional approval. There is no regional population data: player-defined economy weights are used
 * only when every region has one, otherwise regions count equally and the result says so. */
export function nationalApproval(regions: PoliticalRegion[], weights?: Record<string, number>): { value: number; basis: ApprovalBasis } | null {
  if (!regions.length) return null;
  const weighted = !!weights && regions.every(r => (weights[r.id] ?? 0) > 0);
  const weight = (r: PoliticalRegion) => weighted ? weights![r.id]! : 1;
  const total = regions.reduce((a, r) => a + weight(r), 0);
  return { value: regions.reduce((a, r) => a + r.approval * weight(r), 0) / total, basis: weighted ? 'player_weights' : 'equal_weights_fallback' };
}
