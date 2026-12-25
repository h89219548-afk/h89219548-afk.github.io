import { describe, expect, it } from 'vitest';
import { Engine } from '../src/core/engine/Engine';
import { EconomySystem, SCENARIO, allocate, createState, regions, extractDay, population, stepMonth, stepYear } from '../src/systems/economy/EconomySystem';

const deposit = { id: 'd', type: 'test', reserves: 15, dailyCapacity: 10, efficiency: 1, price: 2, cost: 1, royalty: 0.5, source: 'test' };
const run = (speed: number) => {
  const engine = new Engine(), eco = new EconomySystem();
  engine.register(eco); engine.systems.initAll(); eco.initialize(['a', 'b']);
  engine.setSpeed(speed);
  while (engine.state.getState().clock.day < 400) engine.step(engine.config.clock.msPerDay / speed);
  return eco.saveState();
};

describe('economy', () => {
  it('starts from the sourced baselines only', async () => {
    const data = JSON.parse((await import('node:fs')).readFileSync('public/data/baselines.json', 'utf8'));
    const e = new EconomySystem(); e.initializeReal(data);
    expect(e.count).toBe(Object.keys(data.countries).length);
    const [id, b] = Object.entries<{ gdp: number; population: number }>(data.countries)[0]!;
    expect(population(e.get(id)!)).toBeCloseTo(b.population, 0);
    expect(e.get(id)!.gdp.real).toBeCloseTo(b.gdp / 12, 0);
  });
  it('keeps GDP and budget identities', () => {
    const s = createState(SCENARIO), debt = s.debt;
    stepMonth(s, '2000-02-01');
    const g = s.gdp;
    expect(g.C + g.I + g.G + g.X - g.M).toBeCloseTo(g.real, 2);
    expect(s.debt - debt).toBeCloseTo(s.expenditure - s.revenue, 2);
    expect(s.employed).toBeLessThanOrEqual(s.labor);
  });
  it('limits extraction to reserves', () => {
    const s = createState({ ...SCENARIO, deposits: [deposit] });
    extractDay(s); expect(extractDay(s)).toEqual(['d']); extractDay(s);
    expect(s.deposits[0]!.reserves).toBe(0);
    expect(s.resourceRevenue).toBe(15); // Royalty is charged on gross value, not margin.
  });
  it('does not treat unknown reserves as zero and tracks production separately', () => {
    const s = createState({ ...SCENARIO, deposits: [{ ...deposit, id: 'unknown-stock', reserves: null, dailyCapacity: 3, price: 0, royalty: 0 }] });
    extractDay(s);
    expect(s.deposits[0]!.reserves).toBeNull();
    expect(s.resourceProduction!['test']).toBe(3);
  });
  it('does not book government royalties when fiscal terms are unknown', () => {
    const s = createState({ ...SCENARIO, deposits: [{ ...deposit, reserves: 100, dailyCapacity: 10, price: 5, cost: 2, royalty: 0.2, fiscalStatus: 'UNKNOWN' }] });
    extractDay(s);
    expect(s.resourceGrossValue).toBe(50);
    expect(s.resourceRevenue).toBe(0);
  });
  it('calculates gross value and royalty independently of extraction cost', () => {
    const s = createState({ ...SCENARIO, deposits: [{ ...deposit, reserves: 100, dailyCapacity: 10, price: 5, cost: 4, royalty: 0.1 }] });
    extractDay(s);
    expect(s.resourceGrossValue).toBe(50);
    expect(s.resourceProducerSurplus).toBe(10);
    expect(s.resourceRevenue).toBe(5);
  });
  it('constrains output by energy', () => {
    const s = createState({ ...SCENARIO, energyCapacity: 1000 });
    stepMonth(s, '2000-02-01');
    expect(s.energy.shortage).toBeGreaterThan(0);
    expect(s.gdp.real).toBeLessThan(SCENARIO.output);
  });
  it('applies births, deaths and migration', () => {
    const s = createState({ ...SCENARIO, migrationRate: 0.002 });
    stepYear(s);
    expect(population(s)).toBeCloseTo(1_012_000, 3);
  });
  it('is identical at 1x and 10x', () => {
    const speeds = new Engine().config.clock.speeds;
    expect(run(speeds[speeds.length - 1]!)).toEqual(run(speeds[0]!));
  });
  it('restores saves, resets for old saves, rejects bad data', () => {
    const engine = new Engine(), eco = new EconomySystem();
    engine.register(eco); eco.initialize(['a']);
    const saved = engine.systems.saveStates();
    eco.initialize(['b']); engine.systems.loadStates(saved); expect(eco.count).toBe(1);
    engine.systems.loadStates({}); expect(eco.count).toBe(0);
    expect(() => eco.loadState({})).toThrow();
  });
  it('builds regions from weights and keeps them in saves', () => {
    const a = new EconomySystem(); a.initialize(['a']);
    expect(regions(a.get('a')!)).toEqual({});
    a.setRegionWeight('a', 'r1', 1); a.setRegionWeight('a', 'r2', 3);
    const b = new EconomySystem(); b.loadState(structuredClone(a.saveState()));
    expect(regions(b.get('a')!).r2!.population).toBeCloseTo(750_000, 3);
  });
  it('ranks only when values differ', () => {
    const e = new EconomySystem(); e.initialize(['a', 'b']);
    expect(e.overview().byGdp).toEqual([]);
    e.customize('b', 2_000_000, 2e9);
    expect(e.overview().byGdp[0]!.id).toBe('b');
    expect(e.overview().population).toBeCloseTo(3_000_000, 3);
  });
  it('allocates regions only by weights', () => {
    expect(allocate(100, { x: 1, y: 3 })).toEqual({ x: 25, y: 75 });
    expect(() => allocate(100, {})).toThrow();
  });
});

import { details, quarters } from '../src/systems/economy/details';

describe('economy details', () => {
  it('breakdowns add up', () => {
    const s = createState(SCENARIO);
    for (const m of ['01', '02', '03']) stepMonth(s, `2000-${m}-01`);
    const d = details(s);
    expect(d.industry.reduce((t, i) => t + i.output, 0)).toBeCloseTo(s.gdp.real * SCENARIO.sectors.industry, 2);
    expect(d.energy.reduce((t, e) => t + e.generated, 0)).toBeCloseTo(s.energy.generated, 2);
    expect(quarters(s.history)).toHaveLength(1);
  });
});

import { energyMarket } from '../src/systems/economy/EconomySystem';
import { worldProduction } from '../src/systems/economy/sectors';

describe('real datasets and energy market', () => {
  const read = async (name: string) => JSON.parse((await import('node:fs')).readFileSync(`public/data/${name}.json`, 'utf8'));
  it('imports every bundled dataset', async () => {
    const e = new EconomySystem(); e.initializeReal(await read('baselines'));
    for (const name of ['currencies', 'energy', 'reserves', 'resource-scenarios', 'demographics']) expect(e.importData(await read(name))).toBeGreaterThan(0);
    const dz = e.get('country:DZA')!;
    expect(dz.facts!.currency).toBe('DZD');
    expect(dz.params.energyMix.gas).toBeGreaterThan(0.8);
    expect(dz.deposits.some((d) => d.type === 'phosphate' && d.reserves! > 0)).toBe(true);
    expect(dz.deposits[0]!.reserveScope).toBe('NATIONAL_AGGREGATE');
    expect(dz.deposits[0]!.reserveStatus).toBe('VERIFIED');
    expect(dz.deposits[0]!.priceStatus).toBe('UNKNOWN');
    expect(dz.deposits[0]!.locationStatus).toBe('UNKNOWN');
    expect(dz.deposits.some((d) => d.type === 'gas' && d.reserveStatus === 'SCENARIO')).toBe(true);
    expect(dz.facts!.source).toContain('demographic scenario');
  });

  it('includes renewable timber output in world production despite unknown standing-stock reserves', async () => {
    const e = new EconomySystem(); e.initializeReal(await read('baselines'));
    e.importData(await read('resource-scenarios'));
    const production = worldProduction(e.entries());
    expect(production.timber).toBeGreaterThan(0);
    expect(production.oil).toBeGreaterThan(0);
  });
  it('settles the previous month resource royalties in the budget without dropping month-end totals', () => {
    const e = new EconomySystem(); e.initialize(['x']);
    const s = e.get('x')!;
    s.deposits = [{ id: 'ore', type: 'copper', reserves: 1000, dailyCapacity: 10, efficiency: 1, price: 2, cost: 1, royalty: 0.1,
      source: 'test', priceStatus: 'SCENARIO', fiscalStatus: 'SCENARIO' }];
    e.update({ day: 0, date: '2000-02-01', speed: 1, paused: false });
    expect(s.resourceRevenue).toBe(2);
    e.update({ day: 1, date: '2000-02-02', speed: 1, paused: false });
    expect(s.resourceRevenue).toBe(4);
    expect(s.resourceGrossValue).toBe(40);
    const beforeSettlement = s.revenue;
    e.update({ day: 29, date: '2000-03-01', speed: 1, paused: false });
    expect(s.revenue).toBeGreaterThan(beforeSettlement);
    expect(s.resourceProduction!.copper).toBe(10); // new month starts with day-one production
    expect(s.resourceRevenue).toBe(2);
  });

  it('loads broad scenario resources while keeping renewable timber reserves unknown', async () => {
    const data = await read('resource-scenarios');
    const e = new EconomySystem(); e.initializeReal(await read('baselines'));
    expect(e.importData(data)).toBeGreaterThan(100);
    const ca = e.get('country:CAN')!;
    const oil = ca.deposits.find((d) => d.type === 'oil');
    expect(oil?.reserveStatus).toBe('SCENARIO');
    const timber = ca.deposits.find((d) => d.type === 'timber');
    expect(timber?.reserves).toBeNull();
    expect(timber?.productionStatus).toBe('SCENARIO');
    expect(timber?.fiscalStatus).toBe('SCENARIO');
  });
  it('sets resource market terms as scenario data and persists them', () => {
    const e = new EconomySystem(); e.initialize(['country:DZA']);
    e.importData({ source: 'test source', url: 'https://example.test', date: '2026-12-24', countries: { 'country:DZA': { deposits: [{ id: 'p', type: 'phosphate', reserves: 100, dailyCapacity: 2 }] } } });
    expect(e.setResourceTerms('country:DZA', 'p', { price: 10, cost: 4, royalty: 0.08 })).toBe(true);
    const d = e.get('country:DZA')!.deposits[0]!;
    expect(d.priceStatus).toBe('SCENARIO');
    expect(d.priceCurrency).toBe('SCU');
    const restored = new EconomySystem(); restored.loadState(structuredClone(e.saveState()));
    expect(restored.get('country:DZA')!.deposits[0]!.royalty).toBe(0.08);
  });
  it('rejects a mix that does not sum to one', () => {
    const e = new EconomySystem(); e.initialize(['a']);
    expect(() => e.importData({ source: 's', url: 'u', date: 'd', countries: { a: { energyMix: { gas: 0.5 } } } })).toThrow();
  });
  it('balances energy exports with imports', () => {
    const seller = createState({ ...SCENARIO, energyCapacity: 5e6, energyExportShare: 1 });
    const buyer = createState({ ...SCENARIO, energyCapacity: 1000, energyImportShare: 1 });
    const market = energyMarket([seller, buyer]);
    stepMonth(seller, '2000-02-01', market); stepMonth(buyer, '2000-02-01', market);
    expect(seller.gdp.X).toBeGreaterThan(0);
    expect(seller.gdp.X).toBeCloseTo(buyer.gdp.M, 2);
  });
});
