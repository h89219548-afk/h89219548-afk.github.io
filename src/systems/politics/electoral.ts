/** Sourced electoral data imported from public/data/electoral.json. Nothing here is generated. */
export interface ElectoralCountry {
  countryId: string; source: string; date: string;
  regions?: Array<{ id: string; population: number }>;
  districts?: Array<{ id: string; regionId: string; seats: number }>;
}
const store = new Map<string, ElectoralCountry>();
const positive = (n: number) => Number.isFinite(n) && n > 0;

/** Replaces the imported data. Records without a source or with invalid numbers are rejected. */
export function setElectoralData(records: unknown): number {
  store.clear();
  if (!Array.isArray(records)) return 0;
  for (const r of records as ElectoralCountry[]) {
    if (!r?.countryId || !r.source?.trim() || !r.date) continue;
    if (r.regions?.some(x => !x.id || !positive(x.population))) continue;
    if (r.districts?.some(x => !x.id || !x.regionId || !Number.isInteger(x.seats) || x.seats < 1)) continue;
    store.set(r.countryId, r);
  }
  return store.size;
}
export const electoralData = (countryId: string) => store.get(countryId);
export async function loadElectoralData(): Promise<void> {
  try { const res = await fetch(`${import.meta.env.BASE_URL}data/electoral.json`); if (res.ok) setElectoralData(await res.json()); } catch { /* optional file */ }
}
