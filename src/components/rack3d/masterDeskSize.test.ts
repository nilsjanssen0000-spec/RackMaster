import { describe, expect, it } from 'vitest'
import { MASTER, masterChair, masterDeskRects, onArc } from './masterDeskSize'

describe('Master-Eckschreibtisch', () => {
  it('bleibt vor Rückwand und Glasfront', () => {
    const zFront = 17.12
    const cz = zFront - MASTER.back
    for (let a = MASTER.a0; a <= MASTER.a1; a += 5) {
      const p = onArc(a, MASTER.rOut)
      expect(cz + p.z).toBeLessThan(zFront - 0.05)
      expect(MASTER.cx + p.x).toBeLessThan(10 - 1.2)
    }
  })
  it('Objekte auf dem Bogen blicken zur Mitte', () => {
    const p = onArc(270, 1.5)
    expect(p.z).toBeCloseTo(-1.5)
    // nach +z blickendes Objekt bei 270° muss nicht gedreht werden
    expect(Math.abs(p.rot)).toBeCloseTo(0)
  })
  it('Stuhl steht im U, nicht im Tisch', () => {
    const c = masterChair()
    expect(Math.hypot(c.x, c.z)).toBeLessThan(MASTER.rIn - 0.4)
    expect(masterDeskRects(0, 0).length).toBeGreaterThan(10)
  })
})
