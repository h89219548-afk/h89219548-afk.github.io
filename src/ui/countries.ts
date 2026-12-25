import { flagOf } from '../components/country/flag';
import { computeBounds, type GeoRepository } from '../geography';
import { displayName } from '../map/MapDataAdapter';

export interface CountryRef { id: string; name: string; code?: string; center?: [number, number] }

export function countryList(repository: GeoRepository): CountryRef[] {
  return repository.view('country').all().map((c) => {
    const b = c.geometry && computeBounds(c.geometry);
    return { id: c.id, name: displayName(c), code: flagOf(c), center: b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] as [number, number] : undefined };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
