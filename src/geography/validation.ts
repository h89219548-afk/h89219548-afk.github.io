import { validateGeometry } from './geometry';
import type { GeoEntity, GeoType } from './model';

export interface ValidationIssue { id: string; message: string }

const TYPES: readonly GeoType[] = ['country', 'territory', 'division', 'region', 'city', 'island', 'water', 'border', 'feature'];

/** Format checks only; assignment in the official ISO 3166 list is not verified. */
export const isIso2 = (code: string) => /^[A-Z]{2}$/.test(code);
export const isIso3 = (code: string) => /^[A-Z]{3}$/.test(code);

export function validateEntity(e: GeoEntity): ValidationIssue[] {
  const issues: string[] = [];
  if (!TYPES.includes(e.type)) issues.push(`unknown type: ${e.type}`);
  if (!e.id || !new RegExp(`^${e.type}:[A-Za-z0-9._-]+$`).test(e.id)) issues.push('missing or malformed id');
  if (!Object.values(e.names ?? {}).some((n) => n.trim())) issues.push('at least one name is required');
  if (e.type === 'country' || e.type === 'territory') {
    if (e.iso2 !== undefined && !isIso2(e.iso2)) issues.push('invalid ISO alpha-2');
    if (e.iso3 !== undefined && !isIso3(e.iso3)) issues.push('invalid ISO alpha-3');
  }
  if (e.type === 'division') {
    if (e.iso3166_2 !== undefined && !/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(e.iso3166_2)) issues.push('invalid ISO 3166-2');
    if (!Number.isInteger(e.level) || e.level < 1) issues.push('level must be a positive integer');
  }
  if (e.type === 'border' && (e.countryIds.length !== 2 || e.countryIds[0] === e.countryIds[1])) {
    issues.push('a border needs two different countries');
  }
  if (e.geometry !== undefined) issues.push(...validateGeometry(e.geometry));
  return issues.map((message) => ({ id: e.id, message }));
}

type Reference = [id: string, allowed?: readonly GeoType[]];

export function referencesOf(e: GeoEntity): Reference[] {
  const refs: Reference[] = e.parentId ? [[e.parentId]] : [];
  const add = (id: string | undefined, ...allowed: GeoType[]) => {
    if (id !== undefined) refs.push([id, allowed]);
  };
  switch (e.type) {
    case 'territory': add(e.sovereignId, 'country'); break;
    case 'division': add(e.countryId, 'country', 'territory'); break;
    case 'city': add(e.countryId, 'country', 'territory'); add(e.divisionId, 'division'); break;
    case 'island': e.countryIds.forEach((id) => add(id, 'country', 'territory')); break;
    case 'border': e.countryIds.forEach((id) => add(id, 'country', 'territory')); break;
    case 'region': e.memberIds.forEach((id) => refs.push([id])); break;
    case 'feature': add(e.waterBodyId, 'water'); break;
  }
  return refs;
}

export function validateRelationships(
  batch: readonly GeoEntity[],
  resolve: (id: string) => GeoEntity | undefined,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const e of batch) {
    for (const [ref, allowed] of referencesOf(e)) {
      const target = resolve(ref);
      if (!target) issues.push({ id: e.id, message: `missing reference: ${ref}` });
      else if (allowed && !allowed.includes(target.type)) issues.push({ id: e.id, message: `wrong reference type: ${ref}` });
    }
    const seen = new Set([e.id]);
    for (let parent = e.parentId; parent; parent = resolve(parent)?.parentId) {
      if (seen.has(parent)) {
        issues.push({ id: e.id, message: 'parent cycle' });
        break;
      }
      seen.add(parent);
    }
  }
  return issues;
}
