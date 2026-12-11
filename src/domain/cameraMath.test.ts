import { describe, expect, it } from 'vitest'
import { clampToBox, maxDistanceInBox, orbitDirection, orbitFromPositions, shortestAngle, smoothFactor, wheelPixels } from './cameraMath'

const box = { x0: -10, x1: 10, y0: 0, y1: 6, z0: 0, z1: 16 }

describe('Orbit-Kamera', () => {
  it('Richtung und Positionen sind zueinander konsistent', () => {
    const o = orbitFromPositions([3, 4, 8], [0, 1, 4])
    const d = orbitDirection(o.yaw, o.pitch)
    expect(d[0] * o.dist).toBeCloseTo(3)
    expect(d[1] * o.dist).toBeCloseTo(3)
    expect(d[2] * o.dist).toBeCloseTo(4)
  })

  it('kürzt den Abstand an der Wand statt die Kamera zu verschieben', () => {
    // Blick nach +z vom Ziel z=14: Wand bei 16, Rand 0,3 → höchstens 1,7 m
    expect(maxDistanceInBox([0, 1, 14], [0, 0, 1], box, 0.3)).toBeCloseTo(1.7)
    // schräg: x-Wand begrenzt zuerst
    expect(maxDistanceInBox([9, 1, 8], [Math.SQRT1_2, 0, Math.SQRT1_2], box, 0)).toBeCloseTo(Math.SQRT2)
    // Decke
    expect(maxDistanceInBox([0, 5, 8], [0, 1, 0], box, 0.5)).toBeCloseTo(0.5)
  })

  it('Ziel bleibt im Raum', () => {
    expect(clampToBox([20, -1, 8], box, 0.5)).toEqual([9.5, 0.5, 8])
  })

  it('Glättung hängt nicht von der Bildrate ab', () => {
    const a = 1 - (1 - smoothFactor(1 / 120, 0.08)) ** 2
    expect(a).toBeCloseTo(smoothFactor(1 / 60, 0.08))
  })

  it('normalisiert Mausrad-Einheiten', () => {
    expect(wheelPixels(3, 1)).toBe(48)
    expect(wheelPixels(10, 0)).toBe(10)
  })
  it('wählt den kürzesten Drehweg', () => {
    expect(shortestAngle(0.5)).toBeCloseTo(0.5)
    expect(shortestAngle(2 * Math.PI - 0.3)).toBeCloseTo(-0.3)
    expect(shortestAngle(-5 * Math.PI + 0.1)).toBeCloseTo(-Math.PI + 0.1)
  })
})
