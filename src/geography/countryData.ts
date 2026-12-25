import type { GeoEntity } from './model';
import type { GeoRepository } from './repository';

type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
const pending = new WeakMap<GeoRepository, Map<string, Promise<void>>>();

/** Loads a JSON batch once per repository; a failed load can be retried. */
function load(repo: GeoRepository, url: string, fetcher: Fetcher): Promise<void> {
  const cache = pending.get(repo) ?? new Map<string, Promise<void>>();
  pending.set(repo, cache);
  let task = cache.get(url);
  if (!task) {
    task = fetcher(url).then(async (res) => {
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      repo.addAll((await res.json()) as GeoEntity[]);
    });
    cache.set(url, task);
    task.catch(() => cache.delete(url));
  }
  return task;
}

export const loadCountries = (repo: GeoRepository, fetcher: Fetcher = fetch) => load(repo, `${import.meta.env.BASE_URL}data/countries.json`, fetcher);

/** Countries without records have no file; report that as zero, not as an error. */
export const loadDivisions = (repo: GeoRepository, iso2: string, fetcher?: Fetcher) => loadOptional(repo, 'divisions', iso2, fetcher);
export const loadCities = (repo: GeoRepository, iso2: string, fetcher?: Fetcher) => loadOptional(repo, 'cities', iso2, fetcher);

async function loadOptional(repo: GeoRepository, kind: 'divisions' | 'cities', iso2: string, fetcher: Fetcher = fetch): Promise<void> {
  if (!/^[A-Z]{2}$/.test(iso2)) return;
  await load(repo, `${import.meta.env.BASE_URL}data/${kind}/${iso2}.json`, async (url) => {
    const res = await fetcher(url);
    // Dev servers answer unknown paths with index.html, so a non-JSON 200 also means "no file".
    return { ok: res.ok || res.status === 404, status: res.status, json: () => (res.ok ? res.json().catch(() => []) : Promise.resolve([])) };
  });
}

export function searchCountries(repo: GeoRepository, query: string, limit = 8): GeoEntity[] {
  const code = query.trim().toUpperCase();
  const exact = /^[A-Z]{2,3}$/.test(code) ? repo.getByIso(code) : undefined;
  const found = repo.search(query, { type: 'country', limit });
  return exact ? [exact, ...found.filter((e) => e.id !== exact.id)].slice(0, limit) : found;
}
