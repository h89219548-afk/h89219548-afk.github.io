import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { constitutionOf } from '../src/systems/politics/constitution';
import { governanceMonth, investigate, reform, regionalElection, negotiateAutonomy, respond } from '../src/systems/politics/governance';
import { economy } from '../src/systems/economy/EconomySystem';

const setup = (id: string, type: 'presidential' | 'parliamentary' = 'parliamentary') => {
  const p = new PoliticalSystem(); const s = p.ensureCountry(id, [{ id: 'r1', name: 'r1' }]); p.configureGovernment(id, { type });
  return { p, s };
};

describe('constitution, corruption, crises, regions', () => {
  it('enforces the constitution profile', () => {
    const { p, s } = setup('gov-c', 'presidential');
    expect(p.dissolveParliament('gov-c')).toBeNull(); expect(constitutionOf(s).veto).toBe(true);
    const law = p.proposeAmendment('gov-c', 1)!; expect(p.voteLaw('gov-c', law.id)).toBe(false);
    expect(p.expediteBill('gov-c', law.id)).toBe(false);
    expect(setup('gov-c2').p.dissolveParliament('gov-c2')).not.toBeNull();
  });
  it('charges reforms to a real economy only and decides cases', () => {
    const { p, s } = setup('gov-k');
    expect(p.act('gov-k', (x, d, t) => reform(x, 'transparency', d, t))).toBe(false); expect(s.governance).toBeUndefined();
    economy.initialize(['gov-k']);
    expect(p.act('gov-k', (x, d, t) => reform(x, 'transparency', d, t))).toBe(true); expect(s.governance!.transparency).toBe(58);
    expect(investigate(s, 'Finance', 0)).toBe(true); expect(investigate(s, 'Finance', 0)).toBe(false);
    governanceMonth(s, 90, '2025-04-01'); expect(s.governance!.cases[0]!.status).not.toBe('open');
  });
  it('opens crises from conditions without repeating them, and resolves by response', () => {
    economy.initialize(['gov-x']);
    const { s } = setup('gov-x'); s.stability.unrestPressure = 60;
    governanceMonth(s, 30, '2025-02-01'); governanceMonth(s, 60, '2025-03-01');
    const list = s.crises!.filter(c => c.type === 'public_demonstrations'); expect(list).toHaveLength(1);
    expect(respond(s, list[0]!.id, 'concessions', 60, '2025-03-01')).toBe(true); expect(list[0]!.status).toBe('resolved');
  });
  it('elects regional governments only where allowed', () => {
    const { s } = setup('gov-r'); s.regions[0]!.autonomy = 20;
    expect(regionalElection(s, 'r1', 1, '2025-01-02')).toBe(false); expect(negotiateAutonomy(s, 'r1', 10)).toBe(false);
    s.regions[0]!.autonomy = 50;
    expect(regionalElection(s, 'r1', 1, '2025-01-02')).toBe(true);
    expect(Object.values(s.regions[0]!.government!.seats).reduce((a, b) => a + b, 0)).toBe(25);
    expect(negotiateAutonomy(s, 'r1', 10)).toBe(true); expect(s.regions[0]!.autonomy).toBe(60);
  });
});
