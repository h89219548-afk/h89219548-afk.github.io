import type { GeoRepository } from '../../geography';
import { displayName } from '../../map/MapDataAdapter';

/** Children of parentId (first level for a country); a query searches all levels. */
export function listDivisions(repo: GeoRepository, countryId: string, parentId: string, query: string) {
  const view = repo.view('division');
  const all = view.byParent(countryId).filter((d) => d.countryId === countryId);
  const needle = query.trim().toLowerCase();
  if (needle) return all.filter((d) => Object.values(d.names).some((n) => n.toLowerCase().includes(needle)));
  return parentId === countryId ? all.filter((d) => d.level === 1) : view.byParent(parentId).filter((d) => displayName(d));
}
