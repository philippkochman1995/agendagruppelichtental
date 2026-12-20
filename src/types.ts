export type CategoryId =
  | 'traffic'
  | 'culture'
  | 'green'
  | 'seats'
  | 'infrastructure'
  | 'quotes'

export type GeometryKind = 'point' | 'line' | 'polygon'

export interface MapCategory {
  id: CategoryId
  label: string
  shortLabel: string
  description: string
  color: string
  glyph: string
  emoji: string
  initiallyVisible: boolean
}

export interface MapLayer {
  id: string
  label: string
  categoryId: CategoryId
  sourceId: string
  geometry: GeometryKind
  emoji?: string
}

export interface FeatureSummary {
  layerId: string
  layerLabel: string
  categoryId: CategoryId
  featureId: string
  properties: Record<string, unknown>
  zoneName?: string
}

export interface DemoDetail {
  title: string
  description: string
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    id?: string | number
    geometry: { type: string; coordinates: unknown } | null
    properties?: Record<string, unknown>
  }>
}

export type Geometry = { type: string; coordinates?: unknown }
export type FeatureCollection = GeoJsonFeatureCollection
