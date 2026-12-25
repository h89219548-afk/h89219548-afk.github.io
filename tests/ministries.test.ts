import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { nationalApproval } from '../src/systems/politics/opinion';
import { economy } from '../src/systems/economy/EconomySystem';

describe('ministries and regional approval', () => {
  it('changes the real budget, but never creates an economy', () => {
    const p = new PoliticalSystem(); const s = p.ensureCountry('min-a'); const edu = s.cabinet.find(m => m.portfolio === 'Education')!;
    expect(p.setMinistryBudget('min-a', edu.id, 0.05)).toBe(false); expect(economy.get('min-a')).toBeUndefined();
    economy.initialize(['min-a']);
    expect(p.setMinistryBudget('min-a', edu.id, 0.05)).toBe(true); expect(economy.get('min-a')!.params.spend.education).toBeCloseTo(0.05);
    expect(p.setMinistryBudget('min-a', edu.id, 0.9)).toBe(false);
  });
  it('dismisses and replaces a minister', () => {
    const p = new PoliticalSystem(); const s = p.ensureCountry('min-b'); p.configureGovernment('min-b', { type: 'parliamentary' }); const m = s.cabinet[0]!;
    expect(p.dismissMinister('min-b', m.id)).toBe(true); expect(m.name).toBe(''); expect(p.dismissMinister('min-b', m.id)).toBe(false);
    expect(p.appointMinister('min-b', m.id, 'Test Person', null)).toBe(true); expect(m.capacity).toBeGreaterThanOrEqual(55);
  });
  it('weights approval only when every region has a weight', () => {
    const regions = new PoliticalSystem().ensureCountry('min-c', [{ id: 'a', name: 'a' }, { id: 'b', name: 'b' }]).regions;
    regions[0]!.approval = 80; regions[1]!.approval = 20;
    expect(nationalApproval(regions, { a: 3, b: 1 })).toEqual({ value: 65, basis: 'player_weights' });
    expect(nationalApproval(regions, { a: 3 })).toEqual({ value: 50, basis: 'equal_weights_fallback' });
  });
});
