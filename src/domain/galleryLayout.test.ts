import { describe, expect, it } from 'vitest'
import { GAL_DEPTH, GAL_Y, PODIUM_H, STEPS, TREAD, floorAt, galleryGeometry, galleryObstacles, redTileMap } from './galleryLayout'

describe('Galerie', () => {
  const g = galleryGeometry(-8, 8, 16)

  it('liegt 8,5 m tief an der Rückwand auf 3,8 m', () => {
    expect(GAL_Y).toBe(3.8)
    // Treppe steiler als 40°
    expect(Math.atan2(GAL_Y / STEPS, TREAD)).toBeGreaterThan((40 * Math.PI) / 180)
    expect(g.z1 - g.g0).toBeCloseTo(GAL_DEPTH)
    expect(GAL_DEPTH).toBe(8.5)
  })

  it('Treppe: doppelt breit, Podest auf halber Höhe, unterer Lauf 90° in den Raum', () => {
    const s = g.stair
    expect(s.x1 - s.x0).toBeCloseTo(2.3)
    const mx = (s.x0 + s.x1) / 2
    const mz = (s.zp + s.zl) / 2
    expect(floorAt(g, mx, s.zt, GAL_Y)).toBeCloseTo(GAL_Y)
    expect(floorAt(g, mx, (s.zl + s.zt) / 2, GAL_Y)).toBeCloseTo(GAL_Y * 0.75)
    expect(floorAt(g, mx, mz, GAL_Y / 2)).toBeCloseTo(GAL_Y / 2)
    expect(floorAt(g, (s.x1 + s.xe) / 2, mz, 1)).toBeCloseTo(GAL_Y / 4)
    expect(floorAt(g, s.xe + 0.1, mz, 0)).toBe(0)
    // gleichmäßig: keine Stufe höher als 0,45 m zwischen zwei Punkten im Abstand einer Trittbreite
    for (let x = s.x1; x < s.xe; x += TREAD) expect(Math.abs(floorAt(g, x, mz, 1) - floorAt(g, x + TREAD, mz, 1))).toBeLessThan(0.45)
  })

  it('unter der Galerie steht man auf dem Podest, oben bleibt man oben', () => {
    expect(floorAt(g, 0, g.g0 + 2, 0)).toBe(PODIUM_H)
    expect(floorAt(g, 0, g.podium.z0 - 0.1, 0)).toBe(0)
    // Stufen als flache Rampe: kein Sprung über 0,45 m
    expect(floorAt(g, 0, (g.podium.z0 + g.podium.zTop) / 2, 0)).toBeCloseTo(PODIUM_H / 2)
    expect(floorAt(g, 0, g.g0 + 2, GAL_Y)).toBe(GAL_Y)
  })

  it('Betonpfeiler sind Hindernisse unten und stehen auf dem Podest', () => {
    expect(galleryObstacles(g).ground).toHaveLength(g.columns.length)
    for (const [, , z0] of galleryObstacles(g).ground) expect(z0).toBeGreaterThanOrEqual(g.podium.zTop)
  })
})

describe('redTileMap', () => {
  it('setzt vereinzelt rote Platten, nie benachbart', () => {
    const m = redTileMap(34, 14)
    const reds = m.flat().filter(Boolean).length
    expect(reds).toBeGreaterThan(5)
    expect(reds).toBeLessThan(60)
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue
      for (const [dr, dc] of [[0, 1], [1, -1], [1, 0], [1, 1]]) expect(m[r + dr]?.[c + dc] ?? false).toBe(false)
    }
  })
  it('ist deterministisch', () => {
    expect(redTileMap(10, 5)).toEqual(redTileMap(10, 5))
  })
})
