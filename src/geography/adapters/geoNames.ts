import type { GeoEntity } from '../model';
import type { SourceAdapter } from './types';

/**
 * GeoNames tab-separated dump (cities*.txt). Country ids come from a resolver so
 * that cities attach to already loaded countries by ISO alpha-2.
 */
export function geoNamesCities(countryId: (iso2: string) => string | undefined): SourceAdapter {
  return {
    id: 'geonames-cities',
    normalize(raw, provenance) {
      if (typeof raw !== 'string') throw new Error('GeoNames: expected text');
      return raw.split('\n').filter((row) => row.trim()).map((row, index): GeoEntity => {
        const c = row.split('\t');
        const [geonameId, name] = c;
        const country = countryId(c[8] ?? '');
        if (c.length < 19 || !geonameId || !name) throw new Error(`GeoNames: malformed row ${index + 1}`);
        if (!country) throw new Error(`GeoNames: unknown country "${c[8]}" at row ${index + 1}`);
        if (!c[4]?.trim() || !c[5]?.trim()) throw new Error(`GeoNames: no coordinates at row ${index + 1}`);
        return {
          id: `city:gn${geonameId}`,
          type: 'city',
          names: { und: name },
          countryId: country,
          geometry: { type: 'Point', coordinates: [Number(c[5]), Number(c[4])] },
          provenance,
        };
      });
    },
  };
}
