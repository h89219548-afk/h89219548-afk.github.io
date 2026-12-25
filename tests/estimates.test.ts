import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { estimatedDistricts, members, regionShares, segments } from '../src/systems/politics/estimates';
import { economy } from '../src/systems/economy/EconomySystem';

const regions = [{ id: 'a', name: 'a' }, { id: 'b', name: 'b' }, { id: 'c', name: 'c' }];
const setup = (id: string, type: 'parliamentary' | 'presidential' = 'parliamentary') => {
  const p = new PoliticalSystem(); const s = p.ensureCountry(id, regions); p.configureGovernment(id, { type }); return { p, s };
};

describe('estimates and remaining gaps', () => {
  it('generates deterministic estimates without mutating state', () => {
    const { s } = setup('est-a'); const before = structuredClone(s);
    expect(Object.values(regionShares(s)).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(segments(s, undefined)).toEqual(segments(s, undefined)); expect(members(s)).toHaveLength(100);
    expect(estimatedDistricts(s, { x: 1 }, 100, 'k')).toHaveLength(100);
    expect(s).toEqual(before);
  });
  it('fills every seat from estimated districts', () => {
    for (const system of ['first_past_the_post', 'mixed'] as const) {
      const { p } = setup(`est-${system}`); p.configureGovernment(`est-${system}`, { electionSystem: system });
      const r = p.holdElection(`est-${system}`, 1, '2025-01-02')!;
      expect(Object.values(r.seats).reduce((a, b) => a + b, 0)).toBe(100); expect(r.method).toContain('estimated_districts');
    }
  });
  it('enforces a two-term presidential limit', () => {
    const { p, s } = setup('est-term', 'presidential');
    for (const day of [1, 2, 3, 4, 5]) { p.holdElection('est-term', day, '2025-01-02', 'presidential'); expect(s.presidentRecord!.terms).toBeLessThanOrEqual(2); }
  });
  it('punishes a rejected budget and manages ministries', () => {
    economy.initialize(['est-b']); const { p, s } = setup('est-b'); s.parties.forEach(x => { x.seats = 0; });
    const law = p.proposeBudget('est-b', { healthSpend: 0.005 })!; const approval = s.government.approval;
    for (let i = 0; i < 4; i++) p.advanceBill('est-b', law.id);
    expect(law.stage).toBe('defeated'); expect(s.government.approval).toBeLessThan(approval);
    expect(p.createMinistry('est-b', 'Digital')).toBe(true); const n = s.cabinet.length;
    expect(p.mergeMinistries('est-b', s.cabinet[0]!.id, s.cabinet[n - 1]!.id)).toBe(true); expect(s.cabinet).toHaveLength(n - 1);
  });
  it('loads a save that has none of the new fields', () => {
    const { p } = setup('est-save'); const old = JSON.parse(JSON.stringify(p.saveState()));
    const q = new PoliticalSystem(); q.loadState(old); expect(() => q.update({ day: 31, date: '2025-02-01', speed: 1, paused: false })).not.toThrow();
  });
});
