export interface MapConfig {
  styleUrl: string;
  /** True when no provider was configured and the public development source is used. */
  isDevelopmentSource: boolean;
  center: [number, number];
  zoom: number;
  minZoom: number;
  maxZoom: number;
}

/** OpenFreeMap public instance (OpenStreetMap data): no key, no SLA. */
export const DEVELOPMENT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function resolveMapConfig(env: { VITE_MAP_STYLE_URL?: string } = {}): MapConfig {
  const configured = env.VITE_MAP_STYLE_URL?.trim();
  if (configured && !/^(https:\/\/|\/)/.test(configured)) {
    throw new Error('VITE_MAP_STYLE_URL must start with https:// or /');
  }
  return {
    styleUrl: configured || DEVELOPMENT_STYLE_URL,
    isDevelopmentSource: !configured,
    center: [0, 20], zoom: 1, minZoom: 0, maxZoom: 18,
  };
}

export const ZOOM_LEVELS = [
  { id: 'global', label: 'عالمي', from: 0 },
  { id: 'continental', label: 'قاري', from: 2.5 },
  { id: 'regional', label: 'إقليمي', from: 4 },
  { id: 'country', label: 'دولة', from: 5.5 },
  { id: 'subnational', label: 'مناطق', from: 7.5 },
  { id: 'city', label: 'مدينة', from: 10 },
] as const;

export const zoomLevelFor = (zoom: number) => [...ZOOM_LEVELS].reverse().find((l) => zoom >= l.from) ?? ZOOM_LEVELS[0];
