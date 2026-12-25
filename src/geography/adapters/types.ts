import type { GeoEntity, Provenance } from '../model';

/** Converts one source format into the internal model. Never fills gaps with invented data. */
export interface SourceAdapter {
  readonly id: string;
  normalize(raw: unknown, provenance: Provenance): GeoEntity[];
}
