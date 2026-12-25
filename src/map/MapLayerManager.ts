import { emptyCollection, type FeatureCollection } from './MapDataAdapter';
import type { LayerDefinition } from './layers/definitions';
import type { MapPort } from './types';

type Item = LayerDefinition & { data: FeatureCollection };

const KINDS = [
  { suffix: 'fill', type: 'fill', geometry: 'Polygon', paint: 'fill-opacity', scale: 0.15 },
  { suffix: 'line', type: 'line', geometry: null, paint: 'line-opacity', scale: 1 },
  { suffix: 'point', type: 'circle', geometry: 'Point', paint: 'circle-opacity', scale: 1 },
] as const;

export class MapLayerManager {
  private readonly items = new Map<string, Item>();
  private map?: MapPort;

  register(definition: LayerDefinition): void {
    if (this.items.has(definition.id)) throw new Error(`Layer already registered: ${definition.id}`);
    this.items.set(definition.id, { ...definition, data: emptyCollection() });
    if (this.map) this.attach(this.map);
  }

  /** Call once the style has loaded. Safe to call again. */
  attach(map: MapPort): void {
    this.map = map;
    for (const item of this.sorted()) {
      if (!map.getSource(item.id)) map.addSource(item.id, { type: 'geojson', data: item.data });
      for (const kind of KINDS) {
        const id = `${item.id}-${kind.suffix}`;
        if (map.getLayer(id)) continue;
        const color = `${kind.type}-color`;
        map.addLayer({
          id, type: kind.type, source: item.id,
          ...(kind.geometry && { filter: ['==', ['geometry-type'], kind.geometry] }),
          layout: { visibility: item.visible ? 'visible' : 'none' },
          paint: { [color]: item.color, [kind.paint]: item.opacity * kind.scale },
        });
      }
    }
    this.restack();
  }

  setVisible(id: string, visible: boolean): void {
    this.item(id).visible = visible;
    this.eachLayer(id, (layer) => this.map!.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none'));
  }

  setOpacity(id: string, opacity: number): void {
    const item = this.item(id);
    item.opacity = Math.min(1, Math.max(0, opacity));
    this.eachLayer(id, (layer, kind) => this.map!.setPaintProperty(layer, kind.paint, item.opacity * kind.scale));
  }

  setOrder(id: string, order: number): void {
    this.item(id).order = order;
    this.restack();
  }

  setData(id: string, data: FeatureCollection): void {
    this.item(id).data = data;
    (this.map?.getSource(id) as { setData(d: unknown): void } | undefined)?.setData(data);
  }

  list(): readonly Item[] { return this.sorted(); }

  get layerIds(): string[] {
    return this.sorted().flatMap((i) => KINDS.map((k) => `${i.id}-${k.suffix}`));
  }

  detach(): void { this.map = undefined; }

  private sorted() { return [...this.items.values()].sort((a, b) => a.order - b.order); }

  private restack(): void {
    if (!this.map) return;
    for (const id of this.layerIds) if (this.map.getLayer(id)) this.map.moveLayer(id);
  }

  private eachLayer(id: string, action: (layer: string, kind: (typeof KINDS)[number]) => void): void {
    if (!this.map) return;
    for (const kind of KINDS) {
      const layer = `${id}-${kind.suffix}`;
      if (this.map.getLayer(layer)) action(layer, kind);
    }
  }

  private item(id: string): Item {
    const item = this.items.get(id);
    if (!item) throw new Error(`Unknown layer: ${id}`);
    return item;
  }
}
