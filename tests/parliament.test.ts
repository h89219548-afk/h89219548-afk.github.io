import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { decide } from '../src/systems/politics/parliament';
import { economy } from '../src/systems/economy/EconomySystem';

const setup = (id: string) => {
  const p = new PoliticalSystem(); const s = p.ensureCountry(id); p.configureGovernment(id, { type: 'parliamentary' });
  s.parties.forEach((x, i) => { x.seats = [40, 30, 20, 10][i]!; });
  s.government.coalition = [s.parties[0]!.id, s.parties[1]!.id]; s.government.opposition = [s.parties[2]!.id, s.parties[3]!.id];
  return { p, s };
};

describe('parliament', () => {
  it('applies quorum, ties and majority rules', () => {
    expect(decide(20, 10, 0, 100, 'simple')).toEqual({ quorum: false, passed: false });
    expect(decide(30, 30, 0, 100, 'simple').passed).toBe(false);
    expect(decide(45, 30, 20, 100, 'absolute').passed).toBe(false);
    expect(decide(67, 30, 0, 100, 'two_thirds').passed).toBe(true);
  });
  it('walks both chambers before the law takes effect', () => {
    economy.initialize(['parl-bi']); const before = economy.get('parl-bi')!.params.spend.education;
    const { p, s } = setup('parl-bi'); s.legislature.chambers = 2; s.legislature.upperSeatsByParty = { [s.parties[0]!.id]: 50 };
    const law = p.proposeLaw('parl-bi', 1, 1)!;
    const stages = Array.from({ length: 6 }, () => p.advanceBill('parl-bi', law.id, 2));
    expect(stages).toEqual(['committee', 'debate', 'lower_vote', 'upper_vote', 'executive', 'publication']);
    expect(economy.get('parl-bi')!.params.spend.education).toBe(before);
    expect(p.advanceBill('parl-bi', law.id, 2)).toBe('enacted');
    expect(law.status).toBe('active'); expect(law.votes?.map(v => v.chamber)).toEqual(['lower', 'upper']);
  });
  it('lets the upper chamber defeat a bill independently', () => {
    const { p, s } = setup('parl-upper'); s.legislature.chambers = 2;
    s.parties[3]!.ideology = { economic: 100, social: -100, centralization: 100, nationalism: 100, authority: 100, environment: -100, religion: 100, regulation: -100, welfare: -100 };
    s.legislature.upperSeatsByParty = { [s.parties[3]!.id]: 50 };
    const law = p.proposeLaw('parl-upper', 1, 1)!; for (let i = 0; i < 5; i++) p.advanceBill('parl-upper', law.id);
    expect(law.stage).toBe('defeated'); expect(law.votes?.[0]!.passed).toBe(true);
  });
  it('enforces no-confidence majorities and constructive succession', () => {
    const { p, s } = setup('parl-nc'); expect(p.noConfidence('parl-nc')).toBe(false);
    expect(p.noConfidence('parl-nc', [s.parties[2]!.id])).toBe(false);
    s.parties.forEach((x, i) => { x.seats = [20, 20, 40, 20][i]!; });
    expect(p.noConfidence('parl-nc')).toBe(true); expect(s.legislature.caretaker).toBe(true);
  });
});
