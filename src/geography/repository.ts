import { computeBounds, type BoundingBox } from './geometry';
import type { EntityOf, GeoEntity, GeoType } from './model';
import { validateEntity, validateRelationships, type ValidationIssue } from './validation';

export class GeoValidationError extends Error {
  constructor(readonly issues: ValidationIssue[]) {
    super(`Geographic validation failed: ${issues.slice(0, 3).map((i) => `${i.id} ${i.message}`).join('; ')}`);
  }
}

const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim();

/** In-memory indexed store. Writes are atomic: a bad batch changes nothing. */
export class GeoRepository {
  private readonly byId = new Map<string, GeoEntity>();
  private readonly byIso = new Map<string, string>();
  private readonly children = new Map<string, Set<string>>();
  /** Geometry bounds are immutable after insertion; cache them to avoid walking every vertex on each map pan. */
  private readonly boundsById = new Map<string, ReturnType<typeof computeBounds>>();

  addAll(batch: readonly GeoEntity[]): void {
    const pending = new Map<string, GeoEntity>();
    const codes = new Set<string>();
    const issues: ValidationIssue[] = [];
    for (const e of batch) {
      issues.push(...validateEntity(e));
      if (this.byId.has(e.id) || pending.has(e.id)) issues.push({ id: e.id, message: 'duplicate id' });
      for (const code of isoCodes(e)) {
        if (this.byIso.has(code) || codes.has(code)) issues.push({ id: e.id, message: `duplicate ISO code ${code}` });
        codes.add(code);
      }
      pending.set(e.id, e);
    }
    if (!issues.length) issues.push(...validateRelationships(batch, (id) => pending.get(id) ?? this.byId.get(id)));
    if (issues.length) throw new GeoValidationError(issues);

    for (const e of batch) {
      this.byId.set(e.id, e);
      if (e.geometry) this.boundsById.set(e.id, computeBounds(e.geometry));
      isoCodes(e).forEach((code) => this.byIso.set(code, e.id));
      for (const parent of parentsOf(e)) {
        const set = this.children.get(parent) ?? new Set<string>();
        this.children.set(parent, set.add(e.id));
      }
    }
  }

  /** Callers must remove dependants first (GeoDataLoader guarantees this). */
  remove(ids: Iterable<string>): void {
    for (const id of ids) {
      const e = this.byId.get(id);
      if (!e) continue;
      this.byId.delete(id);
      this.boundsById.delete(id);
      isoCodes(e).forEach((code) => this.byIso.delete(code));
      parentsOf(e).forEach((parent) => this.children.get(parent)?.delete(id));
    }
  }

  getById(id: string): GeoEntity | undefined { return this.byId.get(id); }

  getByIso(code: string): GeoEntity | undefined {
    const id = this.byIso.get(code.toUpperCase());
    return id === undefined ? undefined : this.byId.get(id);
  }

  childrenOf(parentId: string): GeoEntity[] {
    return [...(this.children.get(parentId) ?? [])].flatMap((id) => this.byId.get(id) ?? []);
  }

  ofType<T extends GeoType>(type: T): EntityOf<T>[] {
    return [...this.byId.values()].filter((e): e is EntityOf<T> => e.type === type);
  }

  search(query: string, { type, limit = 20 }: { type?: GeoType; limit?: number } = {}): GeoEntity[] {
    const needle = normalize(query);
    const found: GeoEntity[] = [];
    if (!needle) return found;
    for (const e of this.byId.values()) {
      if (found.length >= limit) break;
      if ((!type || e.type === type) && Object.values(e.names).some((n) => normalize(n).includes(needle))) found.push(e);
    }
    return found;
  }

  /** Linear scan; the single place to plug in a spatial index later. */
  queryBounds([w, s, e, n]: BoundingBox): GeoEntity[] {
    return [...this.byId.values()].filter((entity) => {
      if (!entity.geometry) return false;
      const bounds = this.boundsById.get(entity.id);
      if (!bounds) return false;
      const [west, south, east, north] = bounds;
      return west <= e && east >= w && south <= n && north >= s;
    });
  }

  /** Typed view over one entity type (countries, divisions, cities, borders, features). */
  view<T extends GeoType>(type: T) {
    const is = (e: GeoEntity | undefined): e is EntityOf<T> => e?.type === type;
    return {
      getById: (id: string) => { const e = this.getById(id); return is(e) ? e : undefined; },
      byParent: (parentId: string) => this.childrenOf(parentId).filter(is),
      search: (query: string) => this.search(query, { type }),
      all: () => this.ofType(type),
    };
  }

  get size(): number { return this.byId.size; }
}

function isoCodes(e: GeoEntity): string[] {
  if (e.type === 'division') return e.iso3166_2 ? [e.iso3166_2] : [];
  if (e.type !== 'country' && e.type !== 'territory') return [];
  return [e.iso2, e.iso3].filter((c): c is string => !!c);
}

/** Explicit parent plus the natural containment links. */
function parentsOf(e: GeoEntity): Set<string> {
  const ids = [e.parentId];
  if (e.type === 'division') ids.push(e.countryId);
  if (e.type === 'city') ids.push(e.countryId, e.divisionId);
  if (e.type === 'island' || e.type === 'border') ids.push(...e.countryIds);
  return new Set(ids.filter((id): id is string => !!id));
}
