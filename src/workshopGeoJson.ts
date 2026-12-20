import proj4 from 'proj4'
import type { GeoJsonFeatureCollection } from './types'

const SOURCE_CRS = 'EPSG:31256'
const TARGET_CRS = 'EPSG:4326'

// MGI / Austria GK East, with the MGI to WGS84 transformation listed for EPSG:31256.
proj4.defs(SOURCE_CRS, '+proj=tmerc +lat_0=0 +lon_0=16.3333333333333 +k=1 +x_0=0 +y_0=-5000000 +ellps=bessel +towgs84=577.326,90.129,463.919,5.137,1.474,5.297,2.4232 +units=m +no_defs +type=crs')

function transformCoordinates(value: unknown, depth: number): unknown {
  if (!Array.isArray(value)) throw new Error('Ungültige GeoJSON-Koordinaten')
  if (depth > 0) return value.map((part) => transformCoordinates(part, depth - 1))
  const [x, y, ...rest] = value as number[]
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Ungültiger GeoJSON-Punkt')
  const [lon, lat] = proj4(SOURCE_CRS, TARGET_CRS, [x, y])
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw new Error('GeoJSON-Koordinaten konnten nicht umgerechnet werden')
  return [lon, lat, ...rest]
}

const coordinateDepth: Record<string, number> = {
  Point: 0,
  MultiPoint: 1,
  LineString: 1,
  MultiLineString: 2,
  Polygon: 2,
  MultiPolygon: 3,
}

export function toWgs84(input: unknown): GeoJsonFeatureCollection {
  if (!input || typeof input !== 'object') throw new Error('Ungültige GeoJSON-Datei')
  const collection = input as GeoJsonFeatureCollection & { crs?: { properties?: { name?: string } } }
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
    throw new Error('GeoJSON FeatureCollection erwartet')
  }
  const crs = collection.crs?.properties?.name
  if (!crs || /(?:EPSG::|EPSG:)(?:4326)$/.test(crs)) return collection
  if (!/(?:EPSG::|EPSG:)(?:31256)$/.test(crs)) throw new Error('Unbekanntes Koordinatensystem: ' + crs)

  return {
    type: 'FeatureCollection',
    features: collection.features.map((feature) => {
      if (!feature.geometry) return feature
      const depth = coordinateDepth[feature.geometry.type]
      if (depth === undefined) throw new Error('Unbekannte Geometrie: ' + feature.geometry.type)
      return {
        ...feature,
        geometry: {
          ...feature.geometry,
          coordinates: transformCoordinates(feature.geometry.coordinates, depth),
        },
      }
    }),
  }
}
