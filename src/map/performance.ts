export type MapQuality = 'automatic' | 'low' | 'medium' | 'high';
export type EffectiveMapQuality = Exclude<MapQuality, 'automatic'>;

export interface DeviceCapabilities {
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

/** Conservative automatic profile for constrained mobile browsers. */
export function resolveMapQuality(requested: MapQuality, device: DeviceCapabilities = {}): EffectiveMapQuality {
  if (requested !== 'automatic') return requested;
  if ((device.deviceMemory !== undefined && device.deviceMemory <= 4) ||
      (device.hardwareConcurrency !== undefined && device.hardwareConcurrency <= 4)) return 'low';
  return 'medium';
}

/** Presentation-only profile. It never changes simulation frequency or game rules. */
export function mapQualityProfile(quality: EffectiveMapQuality) {
  return {
    showProvinceLines: quality !== 'low',
    showProvinceLabels: quality === 'high',
  } as const;
}
