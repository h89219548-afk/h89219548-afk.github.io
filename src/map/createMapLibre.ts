import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { MapConfig } from './MapConfiguration';
import type { MapPort } from './types';

import { GAME_STYLE } from './gameStyle';
import { OFFLINE_MAP, offlineRtlPlugin, offlineStyle } from './offline';

const RTL_PLUGIN = 'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js';

/** The only module that depends on maplibre-gl. Wheel, pinch, drag and double-click zoom are on by default. */
export function createMapLibre(container: HTMLElement, config: MapConfig): MapPort {
  // Arabic labels need shaping; the plugin loads only when Arabic text is first drawn.
  if (maplibregl.getRTLTextPluginStatus?.() === 'unavailable') void Promise.resolve(maplibregl.setRTLTextPlugin(OFFLINE_MAP ? offlineRtlPlugin() : RTL_PLUGIN, true)).catch(() => {});
  const map = new maplibregl.Map({
    container,
    style: OFFLINE_MAP ? offlineStyle() : config.isDevelopmentSource ? GAME_STYLE : config.styleUrl,
    center: config.center,
    zoom: config.zoom,
    minZoom: config.minZoom,
    maxZoom: config.maxZoom,
    attributionControl: { compact: true },
  });
  return map as unknown as MapPort;
}

/** Switches the basemap's place names with the interface language. */
export function labelLanguage(map: { getLayer(id: string): unknown; setLayoutProperty(id: string, k: string, v: unknown): void } | undefined, lang: 'ar' | 'en') {
  for (const id of ['names', 'province-names']) {
    if (map?.getLayer(id)) map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', `name:${lang}`], ['get', `name_${lang}`], ['get', 'name']]);
  }
}
