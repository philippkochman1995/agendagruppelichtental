import type { MapCategory, MapLayer } from './types'

// Local snapshot of https://github.com/GeorgBuba/qgis_daten (16 December 2026).
// Serving these files with the app keeps the map available if GitHub is slow or unreachable.
const local = (file: string) => `${import.meta.env.BASE_URL}data/${file}.geojson`

export const mapSources = [
  { id: 'green-points', url: local('Begruenung_Wasser_Point') },
  { id: 'green-polygons', url: local('Begruenung_Wasser_Polygon') },
  { id: 'infrastructure-points', url: local('Infrastruktur_point') },
  { id: 'culture-points', url: local('Kultur_Spiel_Sport_Point') },
  { id: 'culture-polygons', url: local('Kultur_Spiel_Sport_Polygon') },
  { id: 'seats', url: local('Sitzen_point') },
  { id: 'traffic-lines', url: local('Verkehr_Linie') },
  { id: 'traffic-polygons', url: local('Verkehr_Polygon') },
  { id: 'traffic-points', url: local('Verkehr_point') },
  { id: 'quotes', url: local('Zitat_point') },
] as const

export type MapSourceId = (typeof mapSources)[number]['id']

export const categories: MapCategory[] = [
  { id: 'traffic', label: 'Verkehr', shortLabel: 'Verkehr', description: 'Fußwege, Radfahren, Parken und Ladezonen', color: '#4b7bd8', glyph: 'road', emoji: '🚲', initiallyVisible: true },
  { id: 'culture', label: 'Kultur, Spiel und Sport', shortLabel: 'Kultur', description: 'Kulturorte, Spiel und Sport', color: '#ff55b8', glyph: 'star', emoji: '🎭', initiallyVisible: true },
  { id: 'green', label: 'Begrünung und Wasser', shortLabel: 'Grün', description: 'Bäume, Grünflächen und Wasser', color: '#31a846', glyph: 'leaf', emoji: '🌳', initiallyVisible: true },
  { id: 'seats', label: 'Sitzen', shortLabel: 'Sitzen', description: 'Sitzgelegenheiten', color: '#f28c23', glyph: 'bench', emoji: '🪑', initiallyVisible: true },
  { id: 'infrastructure', label: 'Infrastruktur', shortLabel: 'Infrastruktur', description: 'Nahversorgung und Müllentsorgung', color: '#8c6a4d', glyph: 'shop', emoji: '🏪', initiallyVisible: true },
  { id: 'quotes', label: 'Zitate', shortLabel: 'Zitate', description: 'Stimmen aus den Workshops', color: '#e9bc3e', glyph: 'quote', emoji: '💬', initiallyVisible: true },
]

/** Every source feature belongs to exactly one display layer. */
export const mapLayers: MapLayer[] = [
  { id: 'greening', label: 'Begrünung', sourceId: 'green-points', categoryId: 'green', geometry: 'point', emoji: '🌳' },
  { id: 'drinking', label: 'Wasser & Abkühlung', sourceId: 'green-points', categoryId: 'green', geometry: 'point', emoji: '🚰' },
  { id: 'surface', label: 'Grünfläche', sourceId: 'green-polygons', categoryId: 'green', geometry: 'polygon' },
  { id: 'water-area', label: 'Wasserfläche', sourceId: 'green-polygons', categoryId: 'green', geometry: 'polygon' },
  { id: 'ground-use', label: 'Gastronomie & Nahversorgung', sourceId: 'infrastructure-points', categoryId: 'infrastructure', geometry: 'point', emoji: '🏪' },
  { id: 'waste', label: 'Müll & Recycling', sourceId: 'infrastructure-points', categoryId: 'infrastructure', geometry: 'point', emoji: '🗑️' },
  { id: 'unicorn', label: 'Einhorn', sourceId: 'culture-points', categoryId: 'culture', geometry: 'point', emoji: '🦄' },
  { id: 'culture-place', label: 'Kulturort', sourceId: 'culture-points', categoryId: 'culture', geometry: 'point', emoji: '🎭' },
  { id: 'play-sport', label: 'Spiel & Sport', sourceId: 'culture-points', categoryId: 'culture', geometry: 'point', emoji: '⚽' },
  { id: 'culture-area', label: 'Kulturfläche', sourceId: 'culture-polygons', categoryId: 'culture', geometry: 'polygon' },
  { id: 'stay', label: 'Spiel- & Aufenthaltsfläche', sourceId: 'culture-polygons', categoryId: 'culture', geometry: 'polygon' },
  { id: 'seat', label: 'Sitzgelegenheit', sourceId: 'seats', categoryId: 'seats', geometry: 'point', emoji: '🪑' },
  { id: 'bike-link', label: 'Radverbindung', sourceId: 'traffic-lines', categoryId: 'traffic', geometry: 'line' },
  { id: 'walking-link', label: 'Gehverbindung', sourceId: 'traffic-lines', categoryId: 'traffic', geometry: 'line' },
  { id: 'traffic-calming-line', label: 'Verkehrsberuhigung', sourceId: 'traffic-lines', categoryId: 'traffic', geometry: 'line' },
  { id: 'pedestrian-area', label: 'Fußgänger:innen', sourceId: 'traffic-polygons', categoryId: 'traffic', geometry: 'polygon' },
  { id: 'parking-space', label: 'Parkfläche', sourceId: 'traffic-polygons', categoryId: 'traffic', geometry: 'polygon' },
  { id: 'loading', label: 'Ladezone', sourceId: 'traffic-polygons', categoryId: 'traffic', geometry: 'polygon' },
  { id: 'bike-parking', label: 'Fahrrad & Radabstellplatz', sourceId: 'traffic-points', categoryId: 'traffic', geometry: 'point', emoji: '🚲' },
  { id: 'traffic-calming', label: 'Verkehrsberuhigung & Fußweg', sourceId: 'traffic-points', categoryId: 'traffic', geometry: 'point', emoji: '🚸' },
  { id: 'parking-point', label: 'Parken', sourceId: 'traffic-points', categoryId: 'traffic', geometry: 'point', emoji: '🅿️' },
  { id: 'quote', label: 'Grätzl-Zitat', sourceId: 'quotes', categoryId: 'quotes', geometry: 'point', emoji: '💬' },
]

export function layerIdForFeature(sourceId: MapSourceId, properties: Record<string, unknown>): string {
  const category = String(properties.Kategorie2 ?? '').trim()
  const detail = String(properties.Kategorie3 ?? '').trim()
  switch (sourceId) {
    case 'green-points': return category === 'Wasser' ? 'drinking' : 'greening'
    case 'green-polygons': return category === 'Wasser' ? 'water-area' : 'surface'
    case 'infrastructure-points': return category === 'Müll' ? 'waste' : 'ground-use'
    case 'culture-points':
      return category === 'Einhorn' ? 'unicorn' : category === 'Kultur' ? 'culture-place' : 'play-sport'
    case 'culture-polygons': return category === 'Kultur' ? 'culture-area' : 'stay'
    case 'seats': return 'seat'
    case 'traffic-lines':
      return category === 'Fahrrad' ? 'bike-link' : category === 'Verkehrsberuhigung' ? 'traffic-calming-line' : 'walking-link'
    case 'traffic-polygons':
      return category !== 'Parken' ? 'pedestrian-area' : detail === 'Ladezone' ? 'loading' : 'parking-space'
    case 'traffic-points':
      return detail === 'Fahrrad' || category === 'Fahrrad' ? 'bike-parking'
        : category === 'Parken' || category === 'PKW' ? 'parking-point' : 'traffic-calming'
    case 'quotes': return 'quote'
  }
}

export const initialVisibleCategoryIds = new Set(
  categories.filter((category) => category.initiallyVisible).map((category) => category.id),
)
