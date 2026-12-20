import { describe, expect, it } from 'vitest'
import { categories, initialVisibleCategoryIds, layerIdForFeature, mapLayers, mapSources } from './layers'

describe('workshop data layers', () => {
  it('filters the source data by the six workshop topics', () => {
    expect(categories.map((category) => category.label)).toEqual([
      'Verkehr',
      'Kultur, Spiel und Sport',
      'Begrünung und Wasser',
      'Sitzen',
      'Infrastruktur',
      'Zitate',
    ])
    const topicBySource: Record<string, string> = {
      'green-points': 'green', 'green-polygons': 'green',
      'infrastructure-points': 'infrastructure',
      'culture-points': 'culture', 'culture-polygons': 'culture',
      seats: 'seats',
      'traffic-lines': 'traffic', 'traffic-polygons': 'traffic', 'traffic-points': 'traffic',
      quotes: 'quotes',
    }
    expect(mapLayers.every((layer) => layer.categoryId === topicBySource[layer.sourceId])).toBe(true)
  })

  it('uses the ten GeoJSON files and gives each display layer a valid source and category', () => {
    expect(mapSources).toHaveLength(10)
    expect(new Set(mapSources.map((source) => source.url)).size).toBe(10)
    expect(mapSources.every((source) => source.url.startsWith(`${import.meta.env.BASE_URL}data/`))).toBe(true)
    expect(new Set(mapLayers.map((layer) => layer.id)).size).toBe(mapLayers.length)
    expect(mapLayers.every((layer) => mapSources.some((source) => source.id === layer.sourceId))).toBe(true)
    expect(mapLayers.every((layer) => categories.some((category) => category.id === layer.categoryId))).toBe(true)
    expect([...initialVisibleCategoryIds]).toEqual(categories.map((category) => category.id))
  })

  it('keeps bicycle parking out of the car parking category', () => {
    expect(layerIdForFeature('traffic-points', { Kategorie2: 'Parken', Kategorie3: 'Fahrrad' })).toBe('bike-parking')
    expect(layerIdForFeature('traffic-points', { Kategorie2: 'Parken', Kategorie3: 'Behindertenparkplatz' })).toBe('parking-point')
    expect(layerIdForFeature('traffic-polygons', { Kategorie2: 'Parken', Kategorie3: 'Ladezone' })).toBe('loading')
  })

  it('separates culture, play, water, and quotes', () => {
    expect(layerIdForFeature('culture-points', { Kategorie2: 'Einhorn' })).toBe('unicorn')
    expect(layerIdForFeature('culture-points', { Kategorie2: 'Kultur' })).toBe('culture-place')
    expect(layerIdForFeature('culture-points', { Kategorie2: null })).toBe('play-sport')
    expect(layerIdForFeature('green-points', { Kategorie2: 'Wasser' })).toBe('drinking')
    expect(layerIdForFeature('quotes', {})).toBe('quote')
  })

  it('has a fitting emoji for each point layer', () => {
    expect(mapLayers.filter((layer) => layer.geometry === 'point').every((layer) => Boolean(layer.emoji))).toBe(true)
  })
})
