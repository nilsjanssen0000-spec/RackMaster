import { describe, expect, it } from 'vitest'
import { GAL_Y, STEPS, TREAD, floorAt, galleryGeometry, galleryObstacles } from './galleryLayout'

describe('Galerie', () => {
  const g = galleryGeometry(-8, 8, 16)

  it('liegt 5,5 m tief an der Rückwand auf 3,8 m', () => {
    expect(GAL_Y).toBe(3.8)
    // Treppe steiler als 40°
    expect(Math.atan2(GAL_Y / STEPS, TREAD)).toBeGreaterThan((40 * Math.PI) / 180)
    expect(g.z1 - g.g0).toBeCloseTo(5.5)
  })

  it('Treppe steigt gleichmäßig bis zur Galeriehöhe', () => {
    const x = (g.stair.x0 + g.stair.x1) / 2
    expect(floorAt(g, x, g.stair.zb, 0)).toBe(0)
    expect(floorAt(g, x, (g.stair.zb + g.stair.zt) / 2, 0)).toBeCloseTo(GAL_Y / 2)
    expect(floorAt(g, x, g.stair.zt, 0)).toBeCloseTo(GAL_Y)
  })

  it('unter der Galerie bleibt man unten, oben bleibt man oben', () => {
    expect(floorAt(g, 0, g.g0 + 2, 0)).toBe(0)
    expect(floorAt(g, 0, g.g0 + 2, GAL_Y)).toBe(GAL_Y)
  })

  it('Stützen sind Hindernisse unten', () => {
    expect(galleryObstacles(g).ground).toHaveLength(g.columns.length)
  })
})
