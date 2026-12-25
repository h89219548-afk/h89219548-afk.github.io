import { computeBounds, type GeoRepository, type Geometry } from '../geography';
import { zoomLevelFor, type MapConfig } from './MapConfiguration';
import { displayName, emptyCollection, toFeatureCollection } from './MapDataAdapter';
import { OVERLAY_LAYERS } from './layers/definitions';
import { MapLayerManager } from './MapLayerManager';
import type { MapPort } from './types';
import { normalizeLngLat, type LngLat } from './utils/coordinateUtils';

export interface MapSnapshot {
  status: 'loading' | 'ready' | 'error';
  error?: string;
  warning?: string;
  zoomLevel: string;
  coordinates?: LngLat;
  selection?: { id?: string; name?: string };
  overlayCount: number;
  skippedCount: number;
}

const SELECTION = 'selection';

/** A country split by the antimeridian would fit as the whole globe; frame its largest part instead. */
export function focusGeometry(geometry: Geometry): Geometry {
  const [w, , e] = computeBounds(geometry);
  if (geometry.type !== 'MultiPolygon' || e - w <= 180) return geometry;
  const span = (p: (typeof geometry.coordinates)[number]) => { const [a, b, c, d] = computeBounds({ type: 'Polygon', coordinates: p }); return (c - a) * (d - b); };
  return { type: 'Polygon', coordinates: geometry.coordinates.reduce((a, b) => (span(b) > span(a) ? b : a)) };
}

export class MapController {
  readonly layers = new MapLayerManager();
  private map?: MapPort;
  private snapshot: MapSnapshot;
  private readonly listeners = new Set<() => void>();
  private cleanups: (() => void)[] = [];

  constructor(private readonly config: MapConfig, private readonly repository: GeoRepository) {
    OVERLAY_LAYERS.forEach((layer) => this.layers.register(layer));
    this.snapshot = this.initialSnapshot();
  }

  getSnapshot = (): MapSnapshot => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  mount(create: () => MapPort): void {
    if (this.map) return;
    this.publish(this.initialSnapshot());
    try {
      this.map = create();
    } catch (error) {
      this.publish({ status: 'error', error: error instanceof Error ? error.message : String(error) });
      return;
    }
    const map = this.map;
    this.listen(map, 'load', () => {
      this.layers.attach(map);
      this.attachSelection(map);
      this.publish({ status: 'ready', error: undefined });
      this.refresh();
    });
    this.listen(map, 'error', (event) => {
      const message = event?.error?.message ?? 'map error';
      // Before load the style itself failed; afterwards it is usually a single tile.
      this.publish(this.snapshot.status === 'ready' ? { warning: message } : { status: 'error', error: message });
    });
    this.listen(map, 'click', (event) => this.select(event.lngLat, event.point));
    this.listen(map, 'moveend', () => this.refresh());
  }

  /** Sends only the entities inside the viewport to the map. */
  refresh(): void {
    if (!this.map || this.snapshot.status !== 'ready') return;
    const b = this.map.getBounds();
    const west = b.getWest();
    const east = b.getEast();
    const wraps = east - west >= 360 || west < -180 || east > 180;
    const visible = this.repository.queryBounds([wraps ? -180 : west, Math.max(b.getSouth(), -90), wraps ? 180 : east, Math.min(b.getNorth(), 90)]);
    let overlayCount = 0;
    let skippedCount = 0;
    for (const layer of this.layers.list()) {
      const { collection, skipped } = toFeatureCollection(visible.filter((e) => layer.entityTypes.includes(e.type)));
      this.layers.setData(layer.id, collection);
      overlayCount += collection.features.length;
      skippedCount += skipped.length;
    }
    this.publish({ overlayCount, skippedCount, zoomLevel: zoomLevelFor(this.map.getZoom()).label });
  }

  select(lngLat: LngLat, point: unknown): void {
    if (!this.map || this.snapshot.status !== 'ready') return;
    const layers = this.layers.layerIds.filter((id) => this.map!.getLayer(id));
    const hit = this.map.queryRenderedFeatures(point, { layers }).at(0);
    const id = hit?.properties?.entityId;
    const entity = typeof id === 'string' ? this.repository.getById(id) : undefined;
    this.highlight(entity ? toFeatureCollection([entity]).collection : emptyCollection());
    this.publish({
      coordinates: normalizeLngLat(lngLat),
      selection: entity ? { id: entity.id, name: displayName(entity) } : {},
    });
  }

  /** Selects a record by id (search result or list) and moves to it when it has geometry. */
  focus(id: string): void {
    const entity = this.repository.getById(id);
    if (!entity) return;
    this.highlight(toFeatureCollection([entity]).collection);
    if (this.map && entity.geometry) {
      const [w, s, e, n] = computeBounds(focusGeometry(entity.geometry));
      this.map.fitBounds([[w, s], [e, n]], { padding: 32, maxZoom: 8 });
    }
    this.publish({ selection: { id, name: displayName(entity) }, coordinates: undefined });
  }

  clearSelection(): void {
    this.highlight(emptyCollection());
    this.publish({ selection: undefined, coordinates: undefined });
  }

  zoomIn(): void { this.map?.zoomIn(); }
  zoomOut(): void { this.map?.zoomOut(); }
  resetNorth(): void { this.map?.resetNorth(); }
  worldView(): void { this.map?.flyTo({ center: this.config.center, zoom: this.config.zoom, bearing: 0, pitch: 0 }); }

  /** North up, no tilt; position and zoom are kept. */
  resetCamera(): void { this.map?.resetNorth(); }

  setLayerVisible(id: string, visible: boolean): void {
    this.layers.setVisible(id, visible);
    this.publish({});
  }

  destroy(): void {
    this.cleanups.forEach((off) => off());
    this.cleanups = [];
    this.layers.detach();
    this.map?.remove();
    this.map = undefined;
  }

  private initialSnapshot(): MapSnapshot {
    return { status: 'loading', zoomLevel: zoomLevelFor(this.config.zoom).label, overlayCount: 0, skippedCount: 0 };
  }

  private listen(map: MapPort, event: string, handler: (event: any) => void): void {
    map.on(event, handler);
    this.cleanups.push(() => map.off(event, handler));
  }

  private attachSelection(map: MapPort): void {
    if (map.getSource(SELECTION)) return;
    map.addSource(SELECTION, { type: 'geojson', data: emptyCollection() });
    map.addLayer({ id: SELECTION, type: 'line', source: SELECTION, paint: { 'line-color': '#ffd27a', 'line-width': 3.5 } });
    map.addLayer({ id: `${SELECTION}-point`, type: 'circle', source: SELECTION, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#ffd27a', 'circle-radius': 8 } });
  }

  private highlight(data: unknown): void {
    (this.map?.getSource(SELECTION) as { setData(d: unknown): void } | undefined)?.setData(data);
  }

  private publish(patch: Partial<MapSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
