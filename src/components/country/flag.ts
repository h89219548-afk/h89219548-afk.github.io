import type { GeoEntity } from '../../geography';

export const flagOf = (c: GeoEntity) => ('iso2' in c ? c.iso2 : '') ?? '';
