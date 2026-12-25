import { describe, expect, it } from 'vitest';
import { migrate, POLITICS_VERSION, politicsMigrations, saveMigrations } from '../src/core/save/migrations';
import { chamberOrg, committeeReport } from '../src/systems/politics/chambers';
import { setElectoralData } from '../src/systems/politics/electoral';
import { estimatedDistricts, regionShares, segmentVote } from '../src/systems/politics/estimates';
import { regionalElection } from '../src/systems/politics/governance';
import { createPoliticalState } from '../src/systems/politics/PoliticalSystem';
import { setRegionalBudget } from '../src/systems/politics/regionalBudget';

const state = () => createPoliticalState('country:XAA', 0, '2025-01-01', [{ id: 'r1', name: 'أ' }, { id: 'r2', name: 'ب' }]);

describe('phase 9.2', () => {
  it('uses sourced electoral data only', () => {
    const s = state();
    expect(setElectoralData([{ countryId: 'country:XAA', source: '', date: 'x' }])).toBe(0);
    setElectoralData([{ countryId: 'country:XAA', source: 'test', date: '2025-01-01', regions: [{ id: 'r1', population: 3 }, { id: 'r2', population: 1 }], districts: [{ id: 'd', regionId: 'r1', seats: 4 }] }]);
    expect(regionShares(s).r1).toBeCloseTo(0.75);
    expect(estimatedDistricts(s, { [s.parties[0]!.id]: 50 }, 4, 'x')[0]!.id).toBe('d:1');
    setElectoralData([]);
  });
  it('organises each chamber and reports from committee', () => {
    const s = state();
    const [a, b] = s.parties;
    expect(chamberOrg(s, 'lower', { [a!.id]: 10, [b!.id]: 5 }).presidentPartyId).toBe(a!.id);
    expect(chamberOrg(s, 'upper', { [a!.id]: 1, [b!.id]: 9 }).presidentPartyId).toBe(b!.id);
    expect(committeeReport(s, 'lower', { [a!.id]: 10 }, 'law').chamber).toBe('lower');
  });
  it('lets population groups move votes', () => {
    const s = state();
    const before = segmentVote(s, undefined);
    s.government.approval = 10;
    const after = segmentVote(s, undefined);
    const gov = s.government.coalition[0]!;
    expect(after.shares[gov]!).toBeLessThan(before.shares[gov]!);
    expect(Object.values(after.shares).reduce((x, y) => x + y, 0)).toBeCloseTo(100);
  });
  it('validates regional budget terms', () => {
    const s = state();
    s.government.type = 'federal_republic';
    s.regions[0]!.autonomy = 60;
    regionalElection(s, 'r1', 1, '2025-01-02');
    expect(setRegionalBudget(s, 'r1', 0.03, 1.2)).toBe(true);
    expect(setRegionalBudget(s, 'r1', 0.5, 1)).toBe(false);
  });
  it('migrates version 1 saves without editing the input', () => {
    const old = { schema: 1, systems: { politics: { version: 1, states: { x: { regions: [{ government: {} }] } } } } };
    const upgraded = migrate(old, 'schema', 2, saveMigrations) as any;
    expect(upgraded.systems.politics.version).toBe(POLITICS_VERSION);
    expect(upgraded.systems.politics.states.x.regions[0].government.budget.debt).toBe(0);
    expect(old.schema).toBe(1);
    expect(migrate({ version: 2 }, 'version', 2, politicsMigrations)).toEqual({ version: 2 });
  });
});
