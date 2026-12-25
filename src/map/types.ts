/** The subset of maplibre-gl's Map that the engine uses. Keeps engine logic testable. */
export interface MapPort {
  on(event: string, handler: (event: any) => void): unknown;
  off(event: string, handler: (event: any) => void): unknown;
  addSource(id: string, source: object): unknown;
  getSource(id: string): unknown;
  removeSource(id: string): unknown;
  addLayer(layer: any, beforeId?: string): unknown;
  getLayer(id: string): unknown;
  removeLayer(id: string): unknown;
  moveLayer(id: string): unknown;
  setLayoutProperty(layer: string, name: string, value: unknown): unknown;
  setPaintProperty(layer: string, name: string, value: unknown): unknown;
  queryRenderedFeatures(point: unknown, options?: { layers?: string[] }): { properties: Record<string, unknown> | null }[];
  getBounds(): { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number };
  getZoom(): number;
  fitBounds(bounds: [[number, number], [number, number]], options: { padding: number; maxZoom: number }): unknown;
  zoomIn(): unknown;
  zoomOut(): unknown;
  flyTo(options: { center: [number, number]; zoom: number; bearing: number; pitch: number }): unknown;
  resetNorth(): unknown;
  remove(): void;
}
