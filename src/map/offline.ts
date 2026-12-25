import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { computeBounds, type Geometry } from '../geography';
import { currentLang } from '../i18n';

/** Set only for the Android build: the map is drawn from bundled data, with no tile server. */
export const OFFLINE_MAP = import.meta.env.VITE_OFFLINE_MAP === '1';

const local = (path: string) => new URL('./', document.baseURI).href + path;

export const offlineStyle = (): StyleSpecification => ({
  version: 8,
  glyphs: local('fonts/{fontstack}/{range}.pbf'),
  sources: {},
  layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#08162e' } }],
});

export const offlineRtlPlugin = () => local('mapbox-gl-rtl-text.js');

interface Named { id: string; names: Record<string, string | undefined>; geometry?: Geometry }

/** One label per country, centred on its largest landmass. */
export function addCountryLabels(map: MapLibreMap, countries: readonly Named[]) {
  if (map.getSource('wd-labels')) return;
  const features = countries.flatMap((c) => {
    const g = c.geometry;
    const parts: Geometry[] = g?.type === 'MultiPolygon' ? g.coordinates.map((p) => ({ type: 'Polygon', coordinates: p }) as Geometry) : g?.type === 'Polygon' ? [g] : [];
    let best: { size: number; at: [number, number] } | undefined;
    for (const part of parts) {
      const [w, s, e, n] = computeBounds(part);
      const size = (e - w) * (n - s);
      if (!best || size > best.size) best = { size, at: [(w + e) / 2, (s + n) / 2] };
    }
    if (!best) return [];
    return [{ type: 'Feature' as const, properties: { 'name:ar': c.names.ar, 'name:en': c.names.en, name: c.names.en ?? c.names.und, size: best.size }, geometry: { type: 'Point' as const, coordinates: best.at } }];
  });
  map.addSource('wd-labels', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  map.addLayer({
    id: 'names', type: 'symbol', source: 'wd-labels',
    layout: {
      'text-field': ['coalesce', ['get', `name:${currentLang()}`], ['get', 'name']],
      'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 4, 14, 7, 18],
      // Large countries win when labels collide.
      'symbol-sort-key': ['-', 0, ['get', 'size']],
    },
    paint: { 'text-color': '#f2e6c8', 'text-halo-color': '#0b2230', 'text-halo-width': 2 },
  });
}
