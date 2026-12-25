// Synthetic fixtures (user-assigned ISO codes, trivial shapes). Not real-world data; never shipped.
import { describe, expect, test } from 'vitest';
import {
  DatasetRegistry, GeoDataLoader, GeoRepository, computeBounds, geoNamesCities, naturalEarthCountries,
  validateEntity, validateGeometry, type DatasetDescriptor, type GeoEntity, type SourceAdapter,
} from '../src/geography';

const country: GeoEntity = { id: 'country:XAA', type: 'country', iso2: 'XA', iso3: 'XAA', names: { en: 'Testland', ar: 'بِلاد' } };
const division: GeoEntity = { id: 'division:d1', type: 'division', countryId: 'country:XAA', level: 1, names: { en: 'D' } };
const city: GeoEntity = { id: 'city:c1', type: 'city', countryId: 'country:XAA', divisionId: 'division:d1', names: { en: 'C' }, geometry: { type: 'Point', coordinates: [1, 2] } };

const passthrough: SourceAdapter = { id: 'test', normalize: (raw) => raw as GeoEntity[] };
const dataset = (id: string, data: GeoEntity[], extra: Partial<DatasetDescriptor> = {}): DatasetDescriptor => ({
  id, source: { name: 'test' }, detail: 0, partition: 'world', adapter: passthrough, fetch: async () => data, ...extra,
});

describe('validation', () => {
  test('ids, names and ISO codes', () => {
    expect(validateEntity(country)).toEqual([]);
    expect(validateEntity({ ...country, id: '' })).toHaveLength(1);
    expect(validateEntity({ ...country, iso2: 'xaa', iso3: 'X1' })).toHaveLength(2);
    expect(validateEntity({ ...country, names: {} })).toHaveLength(1);
  });

  test('all GeoJSON types and bad coordinates', () => {
    const ring = [[0, 0], [1, 0], [1, 1], [0, 0]];
    const good = [
      { type: 'Point', coordinates: [180, -90] },
      { type: 'MultiPoint', coordinates: [[0, 0]] },
      { type: 'LineString', coordinates: [[0, 0], [1, 1]] },
      { type: 'MultiLineString', coordinates: [[[0, 0], [1, 1]]] },
      { type: 'Polygon', coordinates: [ring] },
      { type: 'MultiPolygon', coordinates: [[ring]] },
      { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [0, 0] }] },
    ];
    expect(good.flatMap((g) => validateGeometry(g))).toEqual([]);
    const bad = [
      { type: 'Point', coordinates: [181, 0] },
      { type: 'Point', coordinates: [0, NaN] },
      { type: 'Polygon', coordinates: [ring.slice(0, 3)] },
      { type: 'LineString', coordinates: [[0, 0]] },
      { type: 'Circle' },
    ];
    expect(bad.map((g) => validateGeometry(g).length)).toEqual([1, 1, 1, 1, 1]);
    expect(computeBounds({ type: 'Polygon', coordinates: [ring as [number, number][]] })).toEqual([0, 0, 1, 1]);
  });
});

describe('repository', () => {
  test('lookups, hierarchy, multilingual search, bounds, removal', () => {
    const repo = new GeoRepository();
    repo.addAll([city, division, country]);
    expect(repo.getByIso('xa')?.id).toBe('country:XAA');
    expect(repo.view('division').byParent('country:XAA').map((e) => e.id)).toEqual(['division:d1']);
    expect(repo.view('city').byParent('division:d1')).toHaveLength(1);
    expect(repo.search('بلاد')).toHaveLength(1);
    expect(repo.queryBounds([0, 0, 3, 3])).toHaveLength(1);
    expect(repo.view('country').getById('city:c1')).toBe(undefined);
    repo.remove(['city:c1']);
    expect(repo.size).toBe(2);
    expect(repo.queryBounds([0, 0, 3, 3])).toHaveLength(0);
  });

  test('rejects duplicates, missing or wrong references and cycles atomically', () => {
    const repo = new GeoRepository();
    repo.addAll([country]);
    expect(() => repo.addAll([country])).toThrow();
    expect(() => repo.addAll([{ ...country, id: 'country:other' }])).toThrow();
    expect(() => repo.addAll([division, { ...city, divisionId: 'division:none' }])).toThrow();
    expect(() => repo.addAll([{ ...city, divisionId: 'country:XAA' }])).toThrow();
    expect(() => repo.addAll([{ ...division, parentId: 'division:d1' }])).toThrow();
    expect(repo.size).toBe(1);
  });
});

describe('adapters', () => {
  const provenance = { source: 'test', importedAt: '2026-01-01' };

  test('Natural Earth omits missing ISO codes and keeps provenance', () => {
    const [entity] = naturalEarthCountries.normalize({
      type: 'FeatureCollection',
      features: [{ properties: { ADM0_A3: 'XAA', ISO_A2: '-99', NAME_EN: 'T' }, geometry: { type: 'Point', coordinates: [0, 0] } }],
    }, provenance);
    expect(entity).toEqual({ id: 'country:XAA', type: 'country', names: { en: 'T' }, geometry: { type: 'Point', coordinates: [0, 0] }, provenance });
    expect(() => naturalEarthCountries.normalize({}, provenance)).toThrow();
  });

  test('GeoNames maps rows and rejects unknown countries', () => {
    const row = ['7', 'C', 'C', '', '2', '1', 'P', 'PPL', 'XA', ...Array(10).fill('')].join('\t');
    const [entity] = geoNamesCities(() => 'country:XAA').normalize(row, provenance);
    expect(entity?.geometry).toEqual({ type: 'Point', coordinates: [1, 2] });
    expect(() => geoNamesCities(() => undefined).normalize(row, provenance)).toThrow();
  });
});

describe('registry and loader', () => {
  const setup = (max = 8) => {
    const registry = new DatasetRegistry();
    const repo = new GeoRepository();
    return { registry, repo, loader: new GeoDataLoader(registry, repo, max) };
  };

  test('registration and availability', () => {
    const { registry } = setup();
    registry.register(dataset('a', [], { fetch: undefined }));
    expect(registry.stateOf('a').available).toBe(false);
    expect(() => registry.register(dataset('a', []))).toThrow();
  });

  test('loads dependencies once and caches', async () => {
    const { registry, repo, loader } = setup();
    let calls = 0;
    registry.register(dataset('base', [], { fetch: async () => { calls += 1; return [country]; } }));
    registry.register(dataset('more', [division], { requires: ['base'] }));
    await Promise.all([loader.load('more'), loader.load('base')]);
    await loader.load('base');
    expect(calls).toBe(1);
    expect(repo.size).toBe(2);
    expect(registry.stateOf('more').validation).toBe('valid');
  });

  test('evicts unused datasets but never a required one', async () => {
    const { registry, repo, loader } = setup(2);
    registry.register(dataset('base', [country]));
    registry.register(dataset('more', [division], { requires: ['base'] }));
    registry.register(dataset('other', [{ id: 'water:w', type: 'water', kind: 'sea', names: { en: 'W' } }]));
    await loader.load('more');
    await loader.load('other');
    expect(loader.isCached('base')).toBe(true);
    expect(loader.isCached('more')).toBe(false);
    expect(repo.size).toBe(2);
  });

  test('reports failures, allows retry, detects cycles', async () => {
    const { registry, repo, loader } = setup();
    let fail = true;
    registry.register(dataset('flaky', [], { fetch: async () => { if (fail) throw new Error('offline'); return [country]; } }));
    await expect(loader.load('flaky')).rejects.toThrow();
    expect(registry.stateOf('flaky').loading).toBe('error');
    fail = false;
    await loader.load('flaky');
    expect(repo.size).toBe(1);
    registry.register(dataset('bad', [division, division]));
    await expect(loader.load('bad')).rejects.toThrow();
    expect(registry.stateOf('bad').validation).toBe('invalid');
    registry.register(dataset('x', [], { requires: ['y'] }));
    registry.register(dataset('y', [], { requires: ['x'] }));
    await expect(loader.load('x')).rejects.toThrow();
  });
});
