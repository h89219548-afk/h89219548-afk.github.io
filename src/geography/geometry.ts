/** GeoJSON (RFC 7946) geometry in WGS84: [longitude, latitude, altitude?]. */
export type Position = [number, number] | [number, number, number];

export type Geometry =
  | { type: 'Point'; coordinates: Position }
  | { type: 'MultiPoint'; coordinates: Position[] }
  | { type: 'LineString'; coordinates: Position[] }
  | { type: 'MultiLineString'; coordinates: Position[][] }
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] }
  | { type: 'GeometryCollection'; geometries: Geometry[] };

export type BoundingBox = [west: number, south: number, east: number, north: number];

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isPosition = (v: unknown): boolean => {
  if (!Array.isArray(v) || v.length < 2 || v.length > 3 || !v.every((n) => Number.isFinite(n))) return false;
  const [lon, lat] = v as number[];
  return Math.abs(lon!) <= 180 && Math.abs(lat!) <= 90;
};

const list = (v: unknown, min: number, item: (x: unknown) => boolean): boolean =>
  Array.isArray(v) && v.length >= min && v.every(item);

const line = (v: unknown) => list(v, 2, isPosition);

const ring = (v: unknown) => {
  if (!list(v, 4, isPosition)) return false;
  const points = v as number[][];
  return points[0]!.join() === points[points.length - 1]!.join();
};

const polygon = (v: unknown) => list(v, 1, ring);

const checks: Record<string, (c: unknown) => boolean> = {
  Point: isPosition,
  MultiPoint: (c) => list(c, 1, isPosition),
  LineString: line,
  MultiLineString: (c) => list(c, 1, line),
  Polygon: polygon,
  MultiPolygon: (c) => list(c, 1, polygon),
};

/** Returns a list of problems; empty means valid. */
export function validateGeometry(value: unknown, depth = 0): string[] {
  if (!isRecord(value) || typeof value.type !== 'string') return ['geometry must be an object with a type'];
  if (value.type === 'GeometryCollection') {
    if (depth > 4) return ['GeometryCollection nested too deeply'];
    if (!Array.isArray(value.geometries)) return ['GeometryCollection needs geometries'];
    return value.geometries.flatMap((g) => validateGeometry(g, depth + 1));
  }
  const check = Object.hasOwn(checks, value.type) ? checks[value.type] : undefined;
  if (!check) return [`unknown geometry type: ${value.type}`];
  return check(value.coordinates) ? [] : [`invalid coordinates for ${value.type}`];
}

function positions(g: Geometry): Position[] {
  if (g.type === 'GeometryCollection') return g.geometries.flatMap(positions);
  const flatten = (v: unknown[]): Position[] =>
    typeof v[0] === 'number' ? [v as Position] : (v as unknown[][]).flatMap(flatten);
  return flatten(g.coordinates);
}

/** Simple bounds; geometries crossing the antimeridian yield a world-wide box. */
export function computeBounds(geometry: Geometry): BoundingBox {
  const box: BoundingBox = [180, 90, -180, -90];
  for (const [lon, lat] of positions(geometry)) {
    box[0] = Math.min(box[0], lon);
    box[1] = Math.min(box[1], lat);
    box[2] = Math.max(box[2], lon);
    box[3] = Math.max(box[3], lat);
  }
  return box;
}
