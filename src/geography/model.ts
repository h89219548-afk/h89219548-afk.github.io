import type { Geometry } from './geometry';

/** Names keyed by BCP-47 language tag; "und" when the source gives no language. */
export type LocalizedName = Readonly<Record<string, string>>;

export interface Provenance {
  source: string;
  sourceVersion?: string;
  license?: string;
  /** ISO 8601 */
  importedAt: string;
}

interface Base<T extends string> {
  /** Stable "<type>:<key>" identifier; never derived from a display name. */
  id: string;
  type: T;
  names: LocalizedName;
  parentId?: string;
  geometry?: Geometry;
  metadata?: Readonly<Record<string, string | number | boolean>>;
  provenance?: Provenance;
}

export interface GeographicCountry extends Base<'country'> { iso2?: string; iso3?: string }
export interface GeographicTerritory extends Base<'territory'> { iso2?: string; iso3?: string; sovereignId?: string }
export interface AdministrativeDivision extends Base<'division'> { countryId: string; level: number; iso3166_2?: string }
export interface GeographicRegion extends Base<'region'> { memberIds: string[] }
export interface GeographicCity extends Base<'city'> { countryId: string; divisionId?: string }
export interface GeographicIsland extends Base<'island'> { countryIds: string[] }
export interface GeographicWaterBody extends Base<'water'> { kind: 'ocean' | 'sea' | 'lake' | 'river' }
export interface GeographicBorder extends Base<'border'> { countryIds: [string, string]; status?: 'recognized' | 'disputed' }
export interface GeographicFeature extends Base<'feature'> { kind: string; waterBodyId?: string }

export type GeoEntity =
  | GeographicCountry | GeographicTerritory | AdministrativeDivision | GeographicRegion | GeographicCity
  | GeographicIsland | GeographicWaterBody | GeographicBorder | GeographicFeature;

export type GeoType = GeoEntity['type'];
export type EntityOf<T extends GeoType> = Extract<GeoEntity, { type: T }>;
