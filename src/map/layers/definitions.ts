import type { GeoType } from '../../geography';

export interface LayerDefinition {
  id: string;
  title: string;
  /** Higher draws above. */
  order: number;
  entityTypes: readonly GeoType[];
  color: string;
  opacity: number;
  visible: boolean;
}

export const OVERLAY_LAYERS: readonly LayerDefinition[] = [
  { id: 'countries', title: 'حدود الدول', order: 10, entityTypes: ['country', 'territory'], color: '#d6b36a', opacity: 0.9, visible: true },
  { id: 'divisions', title: 'الحدود الإدارية', order: 20, entityTypes: ['division'], color: '#8fb8c9', opacity: 0.8, visible: true },
  { id: 'features', title: 'المعالم الجغرافية', order: 30, entityTypes: ['region', 'city', 'island', 'water', 'border', 'feature'], color: '#e8eef0', opacity: 0.9, visible: true },
];

/** Reserved for later phases; no data or behaviour yet. */
export const PLANNED_LAYERS = ['political', 'economic', 'military', 'diplomatic', 'population', 'resources', 'infrastructure'] as const;
