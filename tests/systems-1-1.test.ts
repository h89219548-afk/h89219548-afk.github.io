import { describe, expect, test } from 'vitest';
import { Engine } from '../src/core/engine/Engine';
import { SaveManager } from '../src/core/save/SaveManager';
import { MemoryStorage } from '../src/core/save/storage';
import { ActiveCountryManager } from '../src/core/player/CountryControl';
import { GeoRepository } from '../src/geography';
import { focusGeometry } from '../src/map/MapController';
import { displayName } from '../src/map/MapDataAdapter';
import { chronicle } from '../src/systems/chronicle/ChronicleSystem';
import { development, PROJECTS } from '../src/systems/development/DevelopmentSystem';
import { diplomacy } from '../src/systems/diplomacy/DiplomacySystem';
import { economy, SCENARIO } from '../src/systems/economy/EconomySystem';
import { intelligence, MISSION_DAYS } from '../src/systems/intelligence/IntelligenceSystem';
import { military } from '../src/systems/military/MilitarySystem';
import { politics } from '../src/systems/politics/PoliticalSystem';
import { territory } from '../src/systems/territory/TerritorySystem';
import { trade } from '../src/systems/trade/TradeSystem';

const A = 'country:AAA', B = 'country:BBB';
const repo = new GeoRepository();
repo.addAll([{ id: A, type: 'country', names: { en: 'Aland' } }, { id: B, type: 'country', names: { en: 'Bland' } }]);

function world() {
  for (const s of [economy, politics, territory, military, trade, diplomacy, development, intelligence, chronicle]) s.resetState();
  const engine = new Engine({ logSink: () => {} });
  const active = new ActiveCountryManager(repo, engine.state, engine.events);
  for (const s of [active, economy, politics, territory, military, trade, diplomacy, development, intelligence, chronicle]) engine.register(s);
  chronicle.player = () => active.countryId;
  engine.systems.initAll();
  active.take(A);
  economy.initialize([A, B], SCENARIO);
  politics.initializeCountries([{ id: A }, { id: B }], 0, '2026-01-01');
  const run = (days: number) => { for (let i = 0; i < days; i++) engine.step(1000); };
  return { engine, active, run };
}
const trading = () => trade.sign({ a: A, b: B, from: [0, 0], to: [1, 1] });

describe('economy additions', () => {
  test('charges spend the treasury before borrowing', () => {
    world();
    const s = economy.get(A)!;
    s.debt = 0; s.treasury = s.gdp.nominal;
    economy.charge(A, 0.25);
    expect(s.debt).toBe(0);
    expect(s.treasury).toBeCloseTo(s.gdp.nominal * 0.75, 0);
    economy.charge(A, 1);
    expect(s.treasury).toBe(0);
    expect(s.debt).toBeCloseTo(s.gdp.nominal * 0.25, 0);
  });
  test('monthly history records the chart series', () => {
    const { run } = world();
    run(62);
    const h = economy.get(A)!.history.at(-1)!;
    expect([h.revenue, h.expenditure, h.defense, h.imports, h.exports, h.capacity].every(Number.isFinite)).toBe(true);
  });
});

describe('diplomacy', () => {
  test('pacts need relations, sanctions cancel trade and block new deals', () => {
    world();
    expect(diplomacy.propose(A, B, 'alliance')).toBe('rejected');
    diplomacy.mission(A, B);
    expect(diplomacy.propose(A, B, 'nonAggression')).toBe('accepted');
    expect(diplomacy.peaceful(B, A)).toBe(true);
    expect(trading()).toBe(true);
    diplomacy.sanction(A, B);
    expect(trade.all()).toHaveLength(0);
    expect(diplomacy.peaceful(A, B)).toBe(false);
    expect(trading()).toBe(false);
    diplomacy.lift(A, B);
    expect(trading()).toBe(true);
  });
  test('sanctions drag the target economy', () => {
    const { run } = world();
    diplomacy.sanction(A, B);
    run(59);
    const target = economy.get(B)!.capacity, author = economy.get(A)!.capacity;
    expect(target).toBeLessThan(author);
  });
});

describe('projects, intelligence, forces', () => {
  test('a project takes its days, then changes the economy and is logged', () => {
    const { run } = world();
    const roads = PROJECTS.find((p) => p.id === 'roads')!;
    expect(development.start(A, 'roads')).toBe(true);
    expect(development.start(A, 'roads')).toBe(false);
    run(roads.days - 1);
    expect(development.level(A, 'roads')).toBe(0);
    const before = economy.get(A)!.capacity;
    run(1);
    expect(development.level(A, 'roads')).toBe(1);
    expect(economy.get(A)!.capacity).toBeGreaterThan(before);
    expect(chronicle.all().some((e) => e.category === 'infrastructure')).toBe(true);
  });
  test('an intelligence report arrives after the mission time', () => {
    const { run } = world();
    military.build(B, 'air');
    intelligence.launch(A, B);
    run(MISSION_DAYS);
    expect(intelligence.reports(A)).toHaveLength(1);
    expect(intelligence.reports(A)[0]!.air).toBe(1);
  });
  test('air support lowers the units needed to occupy', () => {
    world();
    military.recruit(A, [0, 0]);
    military.move(1, B, [0.1, 0.1]);
    military.update(); military.update();
    expect(military.attack(A, B, B)).toBe(false);
    military.build(A, 'air'); military.build(A, 'air');
    expect(military.attack(A, B, B)).toBe(true);
  });
});

describe('events', () => {
  test('come from real changes, order newest first and track read state', () => {
    world();
    territory.annex(B, A, '2026-02-01');
    diplomacy.mission(A, B);
    const [newest] = chronicle.all();
    expect(newest!.category).toBe('diplomacy');
    expect(chronicle.all().some((e) => e.category === 'crisis')).toBe(true);
    const unread = chronicle.unread;
    chronicle.markRead(newest!.id);
    expect(chronicle.unread).toBe(unread - 1);
    chronicle.markRead();
    expect(chronicle.unread).toBe(0);
    const count = chronicle.all().length;
    territory.release(B, '2026-03-01');
    expect(chronicle.all()).toHaveLength(count + 1);
  });
});

describe('save and load', () => {
  test('restores the new systems without duplicating events; old saves still load', async () => {
    const { engine, active } = world();
    diplomacy.mission(A, B);
    development.start(A, 'rail');
    military.build(A, 'navy');
    intelligence.launch(A, B);
    const saves = new SaveManager(new MemoryStorage(), engine, active, '1.1.0');
    const data = await saves.save('one', 'one');
    const count = chronicle.all().length;
    for (const s of [diplomacy, development, military, intelligence]) s.resetState();
    await saves.load('one');
    expect(diplomacy.get(A, B).score).toBe(12);
    expect(development.active(A)).toHaveLength(1);
    expect(military.forces(A).navy).toBe(1);
    expect(intelligence.pending(A)).toHaveLength(1);
    expect(chronicle.all()).toHaveLength(count);
    for (const id of ['diplomacy', 'development', 'intelligence', 'chronicle']) delete data.systems[id];
    const storage = new MemoryStorage();
    await storage.put('old', JSON.stringify({ ...data, id: 'old' }));
    await new SaveManager(storage, engine, active, '1.1.0').load('old');
    expect(diplomacy.get(A, B).score).toBe(0);
  });
});

describe('map', () => {
  test('a country across the antimeridian is framed by its largest part', () => {
    const square = (x: number, size: number) => [[[x, 0], [x + size, 0], [x + size, size], [x, size], [x, 0]]];
    const out = focusGeometry({ type: 'MultiPolygon', coordinates: [square(-180, 5), square(100, 40)] } as never);
    expect(out.type).toBe('Polygon');
  });
  test('country names follow the interface language from the ISO code', () => {
    const fr = { id: 'country:FRA', type: 'country' as const, names: { en: 'France' }, iso2: 'FR' };
    expect(displayName(fr, 'ar')).toBe('فرنسا');
    expect(displayName(fr, 'en')).toBe('France');
  });
});
