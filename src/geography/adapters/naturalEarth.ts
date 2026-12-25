import { isRecord, type Geometry } from '../geometry';
import type { GeoEntity } from '../model';
import { isIso2, isIso3 } from '../validation';
import type { SourceAdapter } from './types';

/** Natural Earth Admin 0 countries, GeoJSON. Missing ISO codes are "-99" in the source. */
export const naturalEarthCountries: SourceAdapter = {
  id: 'natural-earth-admin0',
  normalize(raw, provenance) {
    if (!isRecord(raw) || raw.type !== 'FeatureCollection' || !Array.isArray(raw.features)) {
      throw new Error('Natural Earth: expected a FeatureCollection');
    }
    return raw.features.map((feature, index): GeoEntity => {
      const p = isRecord(feature) && isRecord(feature.properties) ? feature.properties : undefined;
      if (!p || !isRecord(feature)) throw new Error(`Natural Earth: feature ${index} has no properties`);
      const text = (key: string) => (typeof p[key] === 'string' && p[key] !== '-99' ? (p[key] as string) : undefined);
      const key = text('ADM0_A3');
      if (!key) throw new Error(`Natural Earth: feature ${index} has no ADM0_A3`);
      const names: Record<string, string> = {};
      for (const [lang, field] of [['en', 'NAME_EN'], ['ar', 'NAME_AR'], ['und', 'NAME']] as const) {
        const name = text(field);
        if (name) names[lang] = name;
      }
      const a2 = text('ISO_A2');
      // Natural Earth stores -99 in ISO_A2 for some countries (France, Norway).
      const iso2 = a2 && isIso2(a2) ? a2 : text('ISO_A2_EH');
      const iso3 = text('ISO_A3');
      const type = text('TYPE') === 'Dependency' ? 'territory' : 'country';
      return {
        id: `${type}:${key}`,
        type,
        names,
        ...(iso2 && isIso2(iso2) && { iso2 }),
        ...(iso3 && isIso3(iso3) && { iso3 }),
        geometry: feature.geometry as Geometry,
        provenance,
      };
    });
  },
};
