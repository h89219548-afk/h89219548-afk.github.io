import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { constitutionOf } from '../src/systems/politics/constitution';
import { economy } from '../src/systems/economy/EconomySystem';
import { economyStatus } from '../src/systems/economy/provenance';

const setup = (id: string, type: 'parliamentary' | 'presidential') => {
  const p = new PoliticalSystem(); const s = p.ensureCountry(id); p.configureGovernment(id, { type }); return { p, s };
};

describe('gap fixes', () => {
  it('reports provenance without initializing anything', () => {
    expect(economyStatus(economy.get('gap-none')).initialized).toBe(false); expect(economy.get('gap-none')).toBeUndefined();
    economy.initialize(['gap-s']); expect(economyStatus(economy.get('gap-s')).gdp).toBe('SCENARIO_DATA');
  });
  it('repeals exactly what a law added, even when clamped', () => {
    economy.initialize(['gap-r']); const e = economy.get('gap-r')!; e.params.spend.education = 0.795; const productivity = e.productivity;
    const { p } = setup('gap-r', 'parliamentary'); const law = p.proposeLaw('gap-r', 1, 1)!;
    expect(p.voteLaw('gap-r', law.id, 1)).toBe(true); expect(p.repealLaw('gap-r', law.id)).toBe(true);
    expect(e.params.spend.education).toBeCloseTo(0.795, 10); expect(e.productivity).toBeCloseTo(productivity, 10);
  });
  it('changes a constitution rule only through the bill process', () => {
    const { p, s } = setup('gap-a', 'parliamentary'); s.parties.forEach(x => { s.government.coalition.includes(x.id) || s.government.coalition.push(x.id); });
    const law = p.proposeRuleAmendment('gap-a', 'veto')!; expect(constitutionOf(s).veto).toBe(false);
    for (let i = 0; i < 8 && law.status === 'proposed'; i++) p.advanceBill('gap-a', law.id);
    expect(law.status).toBe('active'); expect(constitutionOf(s).veto).toBe(true);
  });
  it('includes independents in presidential ballots only', () => {
    const { p, s } = setup('gap-i', 'presidential'); expect(p.registerCandidate('gap-i', 'Independent A')).toBe(true);
    const before = s.parties.map(x => x.popularity);
    const r = p.holdElection('gap-i', 1, '2025-01-02', 'presidential')!;
    expect(Object.keys(r.results)).toHaveLength(5); expect(s.parties.map(x => x.popularity)).toEqual(before); expect(s.candidates).toBeUndefined();
  });
});
