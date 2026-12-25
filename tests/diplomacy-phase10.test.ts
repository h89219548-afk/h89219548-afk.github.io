import { beforeEach, describe, expect, test } from 'vitest';
import { diplomacy } from '../src/systems/diplomacy/DiplomacySystem';
import { economy, SCENARIO } from '../src/systems/economy/EconomySystem';
import { trade } from '../src/systems/trade/TradeSystem';

const A = 'country:AAA', B = 'country:BBB', C = 'country:CCC';

beforeEach(() => {
  diplomacy.resetState(); economy.resetState(); trade.resetState();
  economy.initialize([A, B, C], SCENARIO);
  diplomacy.initializeCountries([A, B, C], '2026-01-01');
});

describe('Phase 10 diplomacy foundation', () => {
  test('keeps separate bilateral relationship dimensions and scenario provenance', () => {
    const relation = diplomacy.get(A, B);
    expect(relation.score).toBe(0);
    expect(relation.trust).toBe(50);
    expect(relation.tension).toBe(0);
    expect(relation.source).toBe('scenario');
    diplomacy.mission(A, B);
    const updated = diplomacy.get(B, A);
    expect(updated.trust).toBeGreaterThan(50);
    expect(updated.cooperation).toBeGreaterThan(0);
    expect(updated.source).toBe('simulation');
  });

  test('negotiation requires acceptance and treaty ratification before activation', () => {
    const proposal = diplomacy.createNegotiation(A, B, 'Economic framework', [{ kind: 'economic', value: 'framework', description: 'Cooperate on development' }]);
    expect(proposal).not.toBeNull();
    diplomacy.setForeignPolicy(B, { personality: 'cooperative' });
    expect(diplomacy.respondNegotiation(proposal!.id, B, 'accept')).toBe(true);
    const treaty = diplomacy.allTreaties(A)[0]!;
    expect(treaty.status).toBe('ratification');
    expect(diplomacy.ratifyTreaty(treaty.id, A)).toBe(true);
    expect(diplomacy.allTreaties(A)[0]!.status).toBe('ratification');
    expect(diplomacy.ratifyTreaty(treaty.id, B)).toBe(true);
    expect(diplomacy.allTreaties(A)[0]!.status).toBe('active');
  });

  test('trade sanctions block the existing trade adapter and are reviewable', () => {
    expect(trade.sign({ a: A, b: B, from: [0, 0], to: [1, 1] })).toBe(true);
    const sanctions = diplomacy.imposeSanctions(A, B, 'trade', 'Bilateral trade restrictions', 30);
    expect(sanctions?.economicEffect).toBe('tradeBlocked');
    expect(trade.sign({ a: B, b: C, from: [0, 0], to: [1, 1] })).toBe(true);
    expect(trade.sign({ a: A, b: B, from: [0, 0], to: [1, 1] })).toBe(false);
    diplomacy.update({ day: 30, date: '2026-01-31', speed: 1, paused: false });
    expect(diplomacy.allSanctions(A).some(s => s.status === 'review')).toBe(true);
  });

  test('peaceful dispute mediation resolves without creating warfare state', () => {
    const dispute = diplomacy.createDispute([A, B], 'border', 'Border administration disagreement', 20);
    expect(dispute).not.toBeNull();
    expect(diplomacy.mediate(dispute!.id, C, 'mediation', 80)).toBe(true);
    expect(diplomacy.allDisputes(A)[0]!.status).toBe('resolved');
  });

  test('foreign aid transfers exact SCU installments and persists delivery ledger', () => {
    const donorBefore = economy.get(A)!.debt;
    const recipientDebtBefore = economy.get(B)!.debt;
    const program = diplomacy.proposeAid(A, B, 'agriculture', 4000, 2, ['Scenario food-security support']);
    expect(program).not.toBeNull();
    expect(diplomacy.acceptAid(program!.id, B, true)).toBe(true);

    diplomacy.update({ day: 30, date: '2026-01-31', speed: 1, paused: false });
    const afterFirst = diplomacy.allAid(A)[0]!;
    expect(afterFirst.delivered).toBe(2000);
    expect(afterFirst.deliveries).toHaveLength(1);
    expect(economy.get(A)!.debt).toBeCloseTo(donorBefore + 2000, 5);
    expect(economy.get(B)!.debt).toBeCloseTo(recipientDebtBefore - 2000, 5);

    const saved = diplomacy.saveState();
    diplomacy.resetState();
    diplomacy.loadState(saved);
    expect(diplomacy.allAid(A)[0]!.deliveries?.[0]?.amount).toBe(2000);
    diplomacy.update({ day: 60, date: '2026-03-02', speed: 1, paused: false });
    expect(diplomacy.allAid(A)[0]!.status).toBe('completed');
    expect(diplomacy.allAid(A)[0]!.delivered).toBe(4000);
    expect(diplomacy.allAid(A)[0]!.deliveries).toHaveLength(2);
  });

  test('scheduled AI produces bounded, explainable foreign-policy decisions', () => {
    diplomacy.setPlayerCountry(null);
    for (const id of [A, B, C]) diplomacy.setForeignPolicy(id, { personality: 'pragmatic' });
    diplomacy.update({ day: 30, date: '2026-01-31', speed: 1, paused: false });
    expect(diplomacy.decisions().length).toBeGreaterThan(0);
    expect(diplomacy.decisions()[0]!.explanation.length).toBeGreaterThan(10);
  });

  test('version two state round-trips and version one saves remain readable', () => {
    diplomacy.mission(A, B);
    const state = diplomacy.saveState();
    diplomacy.resetState();
    diplomacy.loadState(state);
    expect(diplomacy.get(A, B).trust).toBeGreaterThan(50);
    diplomacy.loadState({ version: 1, relations: { 'country:AAA|country:BBB': { score: 22, pacts: [], sanctionsBy: [] } }, notices: [] });
    expect(diplomacy.get(A, B).score).toBe(22);
  });
});

describe('Phase 10.1 diplomatic map and multilateral workflows', () => {
  test('exposes diplomatic choropleth modes without replacing the political layer', async () => {
    const { MAP_MODES } = await import('../src/map/strategicLayer');
    const ids = MAP_MODES.map(mode => mode.id);
    expect(ids).toContain('political');
    for (const id of ['diplomaticTrust', 'diplomaticTension', 'diplomaticNetwork', 'treaties', 'alliances', 'organizations', 'sanctions', 'disputes', 'missions', 'influence']) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('scenario organizations record membership and apply configured voting rules', () => {
    const organization = diplomacy.createOrganization({
      founder: A,
      name: 'Regional Development Forum',
      category: 'regional',
      description: 'Scenario organization for integration testing.',
      leadership: A,
      charter: 'Voluntary development cooperation.',
      voting: 'simpleMajority',
    });
    expect(organization?.provenance).toBe('scenario');
    expect(diplomacy.joinOrganization(organization!.id, B)).toBe(true);
    expect(diplomacy.voteResolution(organization!.id, A, 'Shared infrastructure framework', true)).toBe(true);
    expect(diplomacy.voteResolution(organization!.id, B, 'Shared infrastructure framework', true)).toBe(true);
    expect(diplomacy.allOrganizations(A)[0]!.resolutions[0]!.adopted).toBe(true);
  });
});


describe('Phase 10.2 bilateral map links', () => {
  test('derives representative points from country polygons and creates typed diplomatic links', async () => {
    const { GeoRepository } = await import('../src/geography/repository');
    const { buildDiplomacyLinkFeatures, geometryRepresentativePoint } = await import('../src/map/diplomacyMapLinks');
    const repository = new GeoRepository();
    const square = (west: number, east: number) => ({ type: 'Polygon' as const, coordinates: [[
      [west, 0] as [number, number], [east, 0] as [number, number], [east, 10] as [number, number],
      [west, 10] as [number, number], [west, 0] as [number, number],
    ]] });
    repository.addAll([
      { id: A, type: 'country', names: { en: 'Alpha' }, geometry: square(0, 10) },
      { id: B, type: 'country', names: { en: 'Beta' }, geometry: square(20, 30) },
    ]);
    expect(geometryRepresentativePoint(square(0, 10))).toEqual([5, 5]);
    expect(diplomacy.establishRelations(A, B)).toBe(true);
    expect(diplomacy.setRepresentation(A, B, 'embassy')).toBe(true);
    const collection = buildDiplomacyLinkFeatures(repository, diplomacy);
    expect(collection.features.some(f => f.properties.kind === 'relations' && f.properties.from === A && f.properties.to === B)).toBe(true);
    expect(collection.features.some(f => f.properties.kind === 'missions' && f.properties.from === A && f.properties.to === B)).toBe(true);
    expect(collection.features.every(f => f.geometry.coordinates.length === 2)).toBe(true);
  });
});
