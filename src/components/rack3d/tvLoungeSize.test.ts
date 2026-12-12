import { describe, expect, it } from 'vitest'
import { TV_LOUNGE, tvLoungeRects } from './tvLoungeSize'
import { MASTER, masterDeskRects } from './masterDeskSize'

const overlap = (a: number[], b: number[]) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3]

describe('TV-Ecke', () => {
  it('steht frei zwischen Doppelarbeitsplatz und Master-Eckschreibtisch', () => {
    const zWall = 17
    const tv = tvLoungeRects(zWall)
    const master = masterDeskRects(MASTER.cx, zWall - MASTER.back)
    for (const r of tv) for (const m of master) expect(overlap(r, m)).toBe(false)
    // Doppelarbeitsplatz bei x −4,2 mit 2,6 m Breite
    expect(TV_LOUNGE.cx - TV_LOUNGE.couch.w / 2).toBeGreaterThan(-4.2 + 1.3 + 0.8)
  })
  it('Fernseher hängt über dem Lowboard und Couch hat Abstand zum Tisch', () => {
    expect(TV_LOUNGE.tv.bottom).toBeGreaterThan(TV_LOUNGE.lowboard.h + 0.2)
    expect(TV_LOUNGE.couch.z - TV_LOUNGE.couch.d / 2 - (TV_LOUNGE.table.z + TV_LOUNGE.table.d / 2)).toBeGreaterThan(0.3)
  })
})
