import { describe, expect, it } from 'vitest'
import { garageSteps } from '../trafficTour'
import { carOverlapsExistingParkExtension, carOverlapsPedestrianZone, lowerLeftGarageFootprint } from './garageScene'

describe('Reznicekgasse garage footprint', () => {
  it('keeps only the southwest part of a building while preserving a drawable ring', () => {
    const [ring] = lowerLeftGarageFootprint([[[0, 0], [20, 0], [20, 10], [0, 10], [0, 0]]])
    expect(ring.length).toBeGreaterThanOrEqual(3)
    expect(ring.every(([x, y]) => x >= 0 && x <= 10 && y >= 0 && y <= 5)).toBe(true)
  })
})

describe('cars beside pedestrian zones', () => {
  it('clears cars whose body reaches a pedestrian zone', () => {
    expect(carOverlapsPedestrianZone({ x: -120, y: 232, angle: 0 })).toBe(true)
    expect(carOverlapsPedestrianZone({ x: -120, y: 245, angle: 0 })).toBe(false)
  })

  it('keeps the three car sharing locations outside pedestrian zones', () => {
    for (const [x, y] of [[-63, -141], [30, 172], [-6, 120]]) {
      expect(carOverlapsPedestrianZone({ x, y, angle: 0 })).toBe(false)
    }
  })
})

it('keeps the existing park extension beside the church free of parked cars', () => {
  expect(carOverlapsExistingParkExtension({ x: -1, y: 22.3, angle: 0.28 })).toBe(true)
  expect(carOverlapsExistingParkExtension({ x: -35.6, y: 24.7, angle: 1.84 })).toBe(false)
})

it('keeps the car sharing slide before the specialised parking slide', () => {
  expect(garageSteps.map((step) => step.stage)).toEqual(['start', 'station', 'garage', 'sharing', 'loading'])
})
