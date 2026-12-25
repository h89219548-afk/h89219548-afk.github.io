import type { GeoRepository } from '../geography/repository';
import type { Geometry, Position } from '../geography/geometry';
import type { DiplomacySystem } from '../systems/diplomacy/DiplomacySystem';

export type DiplomacyLinkMode = 'all' | 'relations' | 'treaties' | 'alliances' | 'sanctions' | 'disputes' | 'missions' | 'organizations' | 'aid';
export interface DiplomacyLinkFeature {
  type: 'Feature';
  properties: { id: string; kind: Exclude<DiplomacyLinkMode, 'all'>; status: string; from: string; to: string; label: string };
  geometry: { type: 'LineString'; coordinates: Position[] };
}
export interface DiplomacyLinkCollection { type: 'FeatureCollection'; features: DiplomacyLinkFeature[] }

const validPosition = (p: Position): boolean => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;

function ringCentroid(ring: Position[]): { point: Position; area: number } | undefined {
  if (ring.length < 4 || !ring.every(validPosition)) return undefined;
  const base = ring[0]![0];
  const pts = ring.map(([lon, lat]) => {
    let x = lon;
    while (x - base > 180) x -= 360;
    while (x - base < -180) x += 360;
    return [x, lat] as const;
  });
  let twiceArea = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i]!, [x2, y2] = pts[i + 1]!;
    const cross = x1 * y2 - x2 * y1;
    twiceArea += cross; cx += (x1 + x2) * cross; cy += (y1 + y2) * cross;
  }
  if (Math.abs(twiceArea) < 1e-10) return undefined;
  let lon = cx / (3 * twiceArea);
  while (lon > 180) lon -= 360;
  while (lon < -180) lon += 360;
  const lat = cy / (3 * twiceArea);
  return Number.isFinite(lon) && Number.isFinite(lat) ? { point: [lon, lat], area: Math.abs(twiceArea / 2) } : undefined;
}

/** A geometry-derived label point. No guessed coordinates or external geocoding. */
export function geometryRepresentativePoint(geometry: Geometry): Position | undefined {
  if (geometry.type === 'Point') return validPosition(geometry.coordinates) ? geometry.coordinates : undefined;
  if (geometry.type === 'Polygon') return ringCentroid(geometry.coordinates[0] ?? [])?.point;
  if (geometry.type === 'MultiPolygon') {
    const candidates = geometry.coordinates.map(poly => ringCentroid(poly[0] ?? [])).filter((x): x is NonNullable<typeof x> => !!x);
    candidates.sort((a, b) => b.area - a.area);
    return candidates[0]?.point;
  }
  if (geometry.type === 'GeometryCollection') {
    for (const item of geometry.geometries) { const p = geometryRepresentativePoint(item); if (p) return p; }
    return undefined;
  }
  const points: Position[] = geometry.type === 'LineString' || geometry.type === 'MultiPoint'
    ? geometry.coordinates
    : geometry.type === 'MultiLineString' ? geometry.coordinates.flat()
    : [];
  if (!points.length) return undefined;
  const valid = points.filter(validPosition);
  if (!valid.length) return undefined;
  return [valid.reduce((s, p) => s + p[0], 0) / valid.length, valid.reduce((s, p) => s + p[1], 0) / valid.length];
}

function pairKey(a: string, b: string, kind: string, id = '') { return `${kind}|${[a, b].sort().join('|')}|${id}`; }

function buildCountryPoints(repository: GeoRepository): Map<string, Position> {
  const points = new Map<string, Position>();
  for (const entity of [...repository.view('country').all(), ...repository.view('territory').all()]) {
    if (entity.type === 'territory' && entity.sovereignId && points.has(entity.sovereignId)) continue;
    if (!entity.geometry) continue;
    const point = geometryRepresentativePoint(entity.geometry);
    if (point && !points.has(entity.id)) points.set(entity.id, point);
    if (entity.type === 'territory' && entity.sovereignId && point && !points.has(entity.sovereignId)) points.set(entity.sovereignId, point);
  }
  return points;
}

/** Creates a session-scoped builder; immutable geometry centroids are computed once, not on every diplomacy update. */
export function createDiplomacyLinkBuilder(repository: GeoRepository): (system: DiplomacySystem) => DiplomacyLinkCollection {
  const points = buildCountryPoints(repository);
  return (system) => buildDiplomacyLinkFeatures(repository, system, points);
}

/** Converts only recorded diplomatic state into map links; unknown/unmapped countries are omitted. */
export function buildDiplomacyLinkFeatures(repository: GeoRepository, system: DiplomacySystem, cachedPoints?: Map<string, Position>): DiplomacyLinkCollection {
  const points = cachedPoints ?? buildCountryPoints(repository);
  const features: DiplomacyLinkFeature[] = [];
  const seen = new Set<string>();
  const add = (a: string, b: string, kind: DiplomacyLinkFeature['properties']['kind'], status: string, id: string, label: string) => {
    if (!a || !b || a === b) return;
    const from = points.get(a), to = points.get(b);
    if (!from || !to) return;
    const key = pairKey(a, b, kind, id);
    if (seen.has(key)) return;
    seen.add(key);
    features.push({ type: 'Feature', properties: { id: key, kind, status, from: a, to: b, label }, geometry: { type: 'LineString', coordinates: [from, to] } });
  };
  for (const a of points.keys()) {
    for (const relation of system.partners(a)) {
      if (a < relation.other) add(a, relation.other, 'relations', relation.status, 'bilateral', `${relation.status}: trust ${Math.round(relation.trust)}, tension ${Math.round(relation.tension)}`);
    }
  }
  for (const treaty of system.allTreaties().filter(x => x.status === 'active')) for (let i = 0; i < treaty.signatories.length; i++) for (let j = i + 1; j < treaty.signatories.length; j++) add(treaty.signatories[i]!, treaty.signatories[j]!, 'treaties', treaty.status, treaty.id, treaty.name);
  for (const alliance of system.allAlliances().filter(x => x.status === 'active')) for (let i = 0; i < alliance.members.length; i++) for (let j = i + 1; j < alliance.members.length; j++) add(alliance.members[i]!, alliance.members[j]!, 'alliances', alliance.status, alliance.id, alliance.name);
  for (const sanction of system.allSanctions().filter(x => x.status === 'active' || x.status === 'review')) add(sanction.issuer, sanction.target, 'sanctions', sanction.status, sanction.id, sanction.scope);
  for (const dispute of system.allDisputes().filter(x => x.status !== 'resolved')) for (let i = 0; i < dispute.countries.length; i++) for (let j = i + 1; j < dispute.countries.length; j++) add(dispute.countries[i]!, dispute.countries[j]!, 'disputes', dispute.status, dispute.id, dispute.description);
  for (const mission of system.allMissions().filter(x => x.status === 'active')) add(mission.sender, mission.host, 'missions', mission.status, mission.id, mission.type);
  for (const organization of system.allOrganizations().filter(x => x.members.length > 1)) for (let i = 0; i < organization.members.length; i++) for (let j = i + 1; j < organization.members.length; j++) add(organization.members[i]!, organization.members[j]!, 'organizations', organization.provenance, organization.id, organization.name);
  for (const aid of system.allAid().filter(x => x.status === 'active')) add(aid.donor, aid.recipient, 'aid', aid.status, aid.id, `${aid.category} aid`);
  return { type: 'FeatureCollection', features };
}
