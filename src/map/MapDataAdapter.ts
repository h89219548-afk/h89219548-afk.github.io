import { validateGeometry, type GeoEntity, type Geometry } from '../geography';

export interface MapFeature {
  type: 'Feature';
  geometry: Geometry;
  properties: { entityId: string; entityType: string; name: string };
}

export interface FeatureCollection { type: 'FeatureCollection'; features: MapFeature[] }

export const emptyCollection = (): FeatureCollection => ({ type: 'FeatureCollection', features: [] });

/** Country names in the interface language come from the platform, keyed by the record's ISO code. */
function regionName(e: GeoEntity, language: string): string | undefined {
  const code = e.type === 'country' || e.type === 'territory' ? e.iso2 : undefined;
  if (!code || !/^[A-Z]{2}$/.test(code) || typeof Intl.DisplayNames !== 'function') return undefined;
  return new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }).of(code);
}

export const displayName = (e: GeoEntity, language = (typeof document !== 'undefined' && document.documentElement.lang) || 'ar'): string =>
  e.names[language] ?? regionName(e, language) ?? e.names.en ?? e.names.und ?? Object.values(e.names)[0] ?? e.id;

/** Entities without valid geometry are reported, never drawn or filled in. */
export function toFeatureCollection(entities: readonly GeoEntity[]) {
  const collection = emptyCollection();
  const skipped: string[] = [];
  for (const e of entities) {
    if (!e.geometry || validateGeometry(e.geometry).length) {
      skipped.push(e.id);
      continue;
    }
    collection.features.push({
      type: 'Feature',
      geometry: e.geometry,
      properties: { entityId: e.id, entityType: e.type, name: displayName(e) },
    });
  }
  return { collection, skipped };
}
