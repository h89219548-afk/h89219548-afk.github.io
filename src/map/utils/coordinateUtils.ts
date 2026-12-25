export interface LngLat { lng: number; lat: number }

/** Normalises longitude for world copies; returns undefined for unusable input. */
export function normalizeLngLat({ lng, lat }: LngLat): LngLat | undefined {
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90) return undefined;
  return { lng: ((((lng + 180) % 360) + 360) % 360) - 180, lat };
}

export const formatCoordinates = ({ lng, lat }: LngLat): string =>
  `${Math.abs(lat).toFixed(4)}°${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(4)}°${lng < 0 ? 'W' : 'E'}`;
