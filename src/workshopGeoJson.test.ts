import { describe, expect, it } from 'vitest'
import { toWgs84 } from './workshopGeoJson'

const crs = { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::31256' } }

describe('workshop GeoJSON', () => {
  it('reprojects Austrian grid coordinates into the map near Lichtental', () => {
    const data = toWgs84({
      type: 'FeatureCollection', crs,
      features: [{
        type: 'Feature', properties: { fid: 1 },
        geometry: { type: 'Point', coordinates: [2006.718572972439, 343289.83527952834] },
      }],
    })
    const [lon, lat] = data.features[0].geometry!.coordinates as [number, number]
    expect(lon).toBeCloseTo(16.359142, 5)
    expect(lat).toBeCloseTo(48.227993, 5)
  })

  it('reprojects every point in a nested polygon', () => {
    const data = toWgs84({
      type: 'FeatureCollection', crs,
      features: [{
        type: 'Feature', properties: {},
        geometry: { type: 'MultiPolygon', coordinates: [[[[2000, 343000], [2010, 343000], [2000, 343000]]]] },
      }],
    })
    const ring = data.features[0].geometry!.coordinates as number[][][][]
    expect(ring[0][0]).toHaveLength(3)
    expect(ring[0][0][0][0]).toBeGreaterThan(16)
    expect(ring[0][0][0][1]).toBeGreaterThan(48)
  })

  it('rejects unknown coordinate systems instead of placing features incorrectly', () => {
    expect(() => toWgs84({ type: 'FeatureCollection', crs: { properties: { name: 'EPSG:3857' } }, features: [] })).toThrow(/Koordinatensystem/)
  })
})
