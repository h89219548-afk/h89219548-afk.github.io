import type { StyleSpecification } from 'maplibre-gl';

/** Dark strategy-board look: land, sea, borders and country names only (no roads or cities). */
export const GAME_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { world: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#343b45' } },
    { id: 'sea', type: 'fill', source: 'world', 'source-layer': 'water', paint: { 'fill-color': '#08162e' } },
    { id: 'coast', type: 'line', source: 'world', 'source-layer': 'water', paint: { 'line-color': '#8ea6c9', 'line-width': 1, 'line-opacity': 0.55 } },
    { id: 'borders', type: 'line', source: 'world', 'source-layer': 'boundary',
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': '#e2d3ac', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.7, 6, 2.2] } },
    { id: 'provinces', type: 'line', source: 'world', 'source-layer': 'boundary', minzoom: 3.5,
      filter: ['all', ['in', ['get', 'admin_level'], ['literal', [3, 4]]], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': '#f2e6c8', 'line-width': 0.8, 'line-opacity': 0.6, 'line-dasharray': [3, 2] } },
    { id: 'province-names', type: 'symbol', source: 'world', 'source-layer': 'place', minzoom: 5,
      filter: ['in', ['get', 'class'], ['literal', ['state', 'province']]],
      layout: { 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 11 },
      paint: { 'text-color': '#f2e6c8', 'text-halo-color': '#0b2230', 'text-halo-width': 1 } },
    { id: 'names', type: 'symbol', source: 'world', 'source-layer': 'place',
      filter: ['==', ['get', 'class'], 'country'],
      layout: { 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 4, 14, 7, 18], 'text-transform': 'uppercase', 'text-letter-spacing': 0.08 },
      paint: { 'text-color': '#f2e6c8', 'text-halo-color': '#0b2230', 'text-halo-width': 2 } },
  ],
};
