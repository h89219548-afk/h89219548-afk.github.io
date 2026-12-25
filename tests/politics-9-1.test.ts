import { describe, expect, it } from 'vitest';
import { allocateDistrictFptp, allocateHighestAverages } from '../src/systems/politics/model';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { economy } from '../src/systems/economy/EconomySystem';

const setup = (id: string, type: 'parliamentary' | 'presidential' | 'military') => {
  const p = new PoliticalSystem(); const state = p.ensureCountry(id); p.configureGovernment(id, { type }); return { p, state };
};

describe('phase 9.1 repairs', () => {
  it('blocks a passed law without economy data, then applies it once data exists', () => {
    const { p, state } = setup('p91-blocked', 'parliamentary'); const law = p.proposeLaw('p91-blocked', 1, 1)!;
    expect(p.voteLaw('p91-blocked', law.id, 1)).toBe(false); expect(law.status).toBe('blocked');
    expect(economy.get('p91-blocked')).toBeUndefined();
    economy.initialize(['p91-blocked']); const before = economy.get('p91-blocked')!.params.spend.education;
    p.update({ day: 31, date: '2025-02-01', speed: 1, paused: false });
    expect(state.laws[0]!.status).toBe('active'); expect(economy.get('p91-blocked')!.params.spend.education).toBeGreaterThan(before);
  });
  it('keeps both presidential rounds', () => {
    const { p } = setup('p91-runoff', 'presidential'); p.configureGovernment('p91-runoff', { electionSystem: 'two_round' });
    const r = p.holdElection('p91-runoff', 10, '2025-01-11', 'presidential')!;
    expect(r.rounds).toHaveLength(2); expect(Object.keys(r.rounds![0]!.results)).toHaveLength(4); expect(Object.keys(r.rounds![1]!.results)).toHaveLength(2);
    expect(r.results).toEqual(r.rounds![0]!.results);
  });
  it('rejects elections the government type does not permit', () => {
    expect(setup('p91-mil', 'military').p.callElection('p91-mil', 'parliamentary', 1, '2025-01-02')).toBeNull();
    expect(setup('p91-parl', 'parliamentary').p.callElection('p91-parl', 'presidential', 1, '2025-01-02')).toBeNull();
  });
  it("allocates D'Hondt and Sainte-Laguë correctly", () => {
    const votes = { a: 53000, b: 24000, c: 23000 };
    expect(allocateHighestAverages(votes, 7, 'dhondt')).toEqual({ a: 4, b: 2, c: 1 });
    expect(allocateHighestAverages(votes, 7, 'sainte_lague')).toEqual({ a: 3, b: 2, c: 2 });
  });
  it('counts district winners for first-past-the-post', () => {
    expect(allocateDistrictFptp([{ id: '1', votes: { a: 5, b: 4 } }, { id: '2', votes: { a: 1, b: 9 } }, { id: '3', votes: { a: 3, b: 2 } }])).toEqual({ a: 2, b: 1 });
  });
});
