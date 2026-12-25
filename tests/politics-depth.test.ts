import { describe, expect, it } from 'vitest';
import { PoliticalSystem } from '../src/systems/politics/PoliticalSystem';
import { demand } from '../src/systems/politics/negotiation';
import { rollCall, segmentSwing } from '../src/systems/politics/estimates';
import { governanceMonth, judicialReview } from '../src/systems/politics/governance';

const setup = (id: string) => {
  const p = new PoliticalSystem(); const s = p.ensureCountry(id); p.configureGovernment(id, { type: 'parliamentary' });
  s.parties.forEach((x, i) => { x.seats = [40, 30, 20, 10][i]!; });
  s.government.coalition = [s.parties[0]!.id]; s.government.opposition = s.parties.slice(1).map(x => x.id);
  return { p, s };
};

describe('depth fixes', () => {
  it('records one vote per member that matches the totals', () => {
    const { p, s } = setup('d-vote'); const law = p.proposeLaw('d-vote', 1, 1)!;
    for (let i = 0; i < 4; i++) p.advanceBill('d-vote', law.id);
    const v = law.votes![0]!, list = rollCall(s, v.seats!, v.rollCall!);
    expect(list).toHaveLength(100); expect(list.filter(m => m.vote === 'y')).toHaveLength(v.yes);
  });
  it('accepts a coalition offer only when it meets the demand', () => {
    const { p, s } = setup('d-neg'); const partner = s.parties[1]!; partner.ideology = { ...s.parties[0]!.ideology };
    s.parties[1]!.seats = 30;
    const wanted = demand(s, partner.id)!;
    expect(p.negotiateCoalition('d-neg', partner.id, wanted - 1).accepted).toBe(false);
    expect(p.negotiateCoalition('d-neg', partner.id, wanted).accepted).toBe(true);
    expect(s.government.coalition).toContain(partner.id); expect(s.cabinet.filter(m => m.partyId === partner.id).length).toBeGreaterThanOrEqual(wanted);
  });
  it('opens an electoral dispute on a close result and lets an independent court settle it', () => {
    const { s } = setup('d-disp'); s.opinion.institutionalTrust = 40;
    s.elections.push({ id: 'e', type: 'parliamentary', day: 10, date: '2025-01-11', turnout: 60, winnerPartyId: 'a', results: { a: 34, b: 33, c: 33 }, seats: {}, system: 'proportional', completed: true });
    governanceMonth(s, 30, '2025-02-01');
    const c = s.crises!.find(x => x.type === 'electoral_dispute')!;
    s.governance = { transparency: 50, enforcement: 50, judiciary: 80, cases: [] };
    expect(judicialReview(s, c.id, 31, '2025-02-02')).toBe(true); expect(c.status).toBe('resolved');
  });
  it('lets population mood move government and opposition in opposite directions', () => {
    const { s } = setup('d-seg'); s.parties.forEach(x => { x.ideology.welfare = 0; });
    s.government.approval = 80;
    expect(segmentSwing(s, undefined, s.parties[0]!.id)).toBeGreaterThan(0);
    expect(segmentSwing(s, undefined, s.parties[1]!.id)).toBeLessThan(0);
  });
});
