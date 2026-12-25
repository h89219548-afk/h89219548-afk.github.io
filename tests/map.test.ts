import { describe, expect, test } from 'vitest';
import { GeoRepository, type GeoEntity } from '../src/geography';
import { DEVELOPMENT_STYLE_URL, resolveMapConfig, zoomLevelFor } from '../src/map/MapConfiguration';
import { MapController } from '../src/map/MapController';
import { toFeatureCollection } from '../src/map/MapDataAdapter';
import { MapLayerManager } from '../src/map/MapLayerManager';
import { OVERLAY_LAYERS } from '../src/map/layers/definitions';
import type { MapPort } from '../src/map/types';
import { normalizeLngLat } from '../src/map/utils/coordinateUtils';
import { mapQualityProfile, resolveMapQuality } from '../src/map/performance';

// Synthetic fixture, not real geography.
const entity: GeoEntity = { id: 'country:XAA', type: 'country', names: { en: 'Testland' }, geometry: { type: 'Point', coordinates: [1, 2] } };

function fakeMap() {
  const handlers = new Map<string, (e?: unknown) => void>();
  const sources = new Map<string, { data: any; setData(d: unknown): void }>();
  const layers = new Map<string, any>();
  const log = { removed: 0, hit: '' };
  const map: MapPort = {
    on: (name, handler) => handlers.set(name, handler),
    off: (name) => handlers.delete(name),
    addSource: (id) => sources.set(id, { data: null, setData(d) { this.data = d; } }),
    getSource: (id) => sources.get(id),
    removeSource: (id) => sources.delete(id),
    addLayer: (layer) => layers.set(layer.id, layer),
    getLayer: (id) => layers.get(id),
    removeLayer: (id) => layers.delete(id),
    moveLayer: () => {},
    setLayoutProperty: (id, key, value) => { layers.get(id).layout = { [key]: value }; },
    setPaintProperty: (id, key, value) => { layers.get(id).paint[key] = value; },
    queryRenderedFeatures: () => (log.hit ? [{ properties: { entityId: log.hit } }] : []),
    getBounds: () => ({ getWest: () => -10, getSouth: () => -10, getEast: () => 10, getNorth: () => 10 }),
    getZoom: () => 6,
    fitBounds: () => {}, zoomIn: () => {}, zoomOut: () => {}, flyTo: () => {}, resetNorth: () => {},
    remove: () => { log.removed += 1; },
  };
  return { map, handlers, sources, layers, log, fire: (name: string, e?: unknown) => handlers.get(name)?.(e) };
}

const setup = () => {
  const repository = new GeoRepository();
  repository.addAll([entity]);
  const fake = fakeMap();
  const controller = new MapController(resolveMapConfig(), repository);
  controller.mount(() => fake.map);
  return { controller, fake };
};

describe('adaptive map quality', () => {
  test('automatic profile uses conservative device capability hints', () => {
    expect(resolveMapQuality('automatic', { deviceMemory: 2, hardwareConcurrency: 8 })).toBe('low');
    expect(resolveMapQuality('automatic', { deviceMemory: 8, hardwareConcurrency: 2 })).toBe('low');
    expect(resolveMapQuality('automatic', { deviceMemory: 8, hardwareConcurrency: 12 })).toBe('medium');
    expect(resolveMapQuality('high', { deviceMemory: 1, hardwareConcurrency: 1 })).toBe('high');
  });
  test('quality changes map presentation only', () => {
    expect(mapQualityProfile('low')).toEqual({ showProvinceLines: false, showProvinceLabels: false });
    expect(mapQualityProfile('medium')).toEqual({ showProvinceLines: true, showProvinceLabels: false });
    expect(mapQualityProfile('high')).toEqual({ showProvinceLines: true, showProvinceLabels: true });
  });
});

describe('configuration and utilities', () => {
  test('provider configuration and zoom levels', () => {
    expect(resolveMapConfig().styleUrl).toBe(DEVELOPMENT_STYLE_URL);
    expect(resolveMapConfig({ VITE_MAP_STYLE_URL: 'https://example.test/s.json' }).isDevelopmentSource).toBe(false);
    expect(() => resolveMapConfig({ VITE_MAP_STYLE_URL: 'http://x' })).toThrow();
    expect([0, 3, 4, 6, 8, 12].map((z) => zoomLevelFor(z).id)).toEqual(['global', 'continental', 'regional', 'country', 'subnational', 'city']);
  });

  test('coordinates', () => {
    expect(normalizeLngLat({ lng: 190, lat: 10 })).toEqual({ lng: -170, lat: 10 });
    expect(normalizeLngLat({ lng: 0, lat: 91 })).toBe(undefined);
  });

  test('adapter skips missing and invalid geometry', () => {
    const result = toFeatureCollection([entity, { ...entity, id: 'a', geometry: undefined }, { ...entity, id: 'b', geometry: { type: 'Point', coordinates: [999, 0] } }]);
    expect(result.collection.features).toHaveLength(1);
    expect(result.skipped).toEqual(['a', 'b']);
  });
});

describe('layers', () => {
  test('registration, visibility, opacity', () => {
    const manager = new MapLayerManager();
    manager.register(OVERLAY_LAYERS[0]!);
    expect(() => manager.register(OVERLAY_LAYERS[0]!)).toThrow();
    const fake = fakeMap();
    manager.attach(fake.map);
    manager.setVisible('countries', false);
    manager.setOpacity('countries', 5);
    expect(fake.layers.get('countries-line').layout.visibility).toBe('none');
    expect(fake.layers.get('countries-line').paint['line-opacity']).toBe(1);
  });
});

describe('controller', () => {
  test('load, viewport data, selection and clearing', () => {
    const { controller, fake } = setup();
    fake.fire('load');
    expect(controller.getSnapshot().status).toBe('ready');
    expect(controller.getSnapshot().overlayCount).toBe(1);
    fake.log.hit = entity.id;
    fake.fire('click', { lngLat: { lng: 1, lat: 2 }, point: {} });
    expect(controller.getSnapshot().selection).toEqual({ id: entity.id, name: 'Testland' });
    expect(fake.sources.get('selection')!.data.features).toHaveLength(1);
    fake.log.hit = '';
    fake.fire('click', { lngLat: { lng: 5, lat: 5 }, point: {} });
    expect(controller.getSnapshot().selection).toEqual({});
    controller.clearSelection();
    expect(controller.getSnapshot().selection).toBe(undefined);
  });

  test('errors before and after load', () => {
    const failed = setup();
    failed.fake.fire('error', { error: new Error('style') });
    expect(failed.controller.getSnapshot().status).toBe('error');
    const ok = setup();
    ok.fake.fire('load');
    ok.fake.fire('error', { error: new Error('tile') });
    expect(ok.controller.getSnapshot().status).toBe('ready');
    const broken = new MapController(resolveMapConfig(), new GeoRepository());
    broken.mount(() => { throw new Error('no WebGL'); });
    expect(broken.getSnapshot().error).toBe('no WebGL');
  });

  test('cleanup removes listeners and the map once', () => {
    const { controller, fake } = setup();
    controller.destroy();
    controller.destroy();
    expect(fake.handlers.size).toBe(0);
    expect(fake.log.removed).toBe(1);
  });
});
