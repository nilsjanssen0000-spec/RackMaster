import { describe, expect, it } from 'vitest'
import { AISLE, NICHE_SLOTS, dropPlacement, footprint, resolvePlacements, roomGeometry, slotCenter } from './roomLayout'

const size = { W: 0.6, D: 1.0 }
const racks = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, ...size }))
const geo = roomGeometry(racks)

describe('Aufstellung im Studio', () => {
  it('verteilt zehn Schränke auf die zwei Reihen im Serverraum, weitere frei', () => {
    const m = resolvePlacements(racks, geo, 1)
    expect(m.get('r0')!.slot).toEqual({ niche: 1, index: 0 })
    expect(m.get('r5')!.slot).toEqual({ niche: 0, index: 0 })
    expect([...m.values()].filter((p) => p.slot)).toHaveLength(10)
    expect(m.get('r10')!.slot).toBeUndefined()
    expect(m.get('r10')!.z).toBeGreaterThan(geo.nd)
  })
  it('hält feste Plätze und behandelt doppelte Belegung', () => {
    const list = [{ id: 'a', ...size, placement: { mode: 'slot' as const, niche: 0 as const, index: 2 } }, { id: 'b', ...size, placement: { mode: 'slot' as const, niche: 0 as const, index: 2 } }]
    const m = resolvePlacements(list, geo, 0)
    expect(m.get('a')!.slot).toEqual({ niche: 0, index: 2 })
    expect(m.get('b')!.slot).toEqual({ niche: 0, index: 0 })
  })
  it('rastet in der Nähe eines freien Stellplatzes ein und verhindert Überschneidungen', () => {
    const m = resolvePlacements(racks.slice(0, 2), geo, 0)
    const others = [...m.entries()].map(([id, p]) => ({ id, p, size }))
    const c = slotCenter(geo.slots[0][3], size)
    const near = dropPlacement('r0', { x: c.x + 0.1, z: c.z }, 0, size, geo, others)
    expect(near).toEqual({ ok: true, placement: { mode: 'slot', niche: 0, index: 3 } })
    const free = dropPlacement('r0', { x: 2, z: 6 }, 90, size, geo, others)
    expect(free.ok && free.placement.mode).toBe('free')
    const hit = dropPlacement('r1', { x: 2.2, z: 6 }, 0, size, geo, [...others, { id: 'r0', p: { x: 2, z: 6, rotDeg: 90 }, size }])
    expect(hit.ok).toBe(false)
  })
  it('dreht die Grundfläche bei 90°', () => {
    expect(footprint({ x: 0, z: 0, rotDeg: 90 }, size)).toEqual([-0.5, 0.5, -0.3, 0.3])
  })
  it('Serverraum: zwei Reihen mit Front am Kaltgang, Tür vor dem Gang', () => {
    const sr = geo.server
    expect(sr.aisleX).toBeCloseTo((sr.door.x0 + sr.door.x1) / 2)
    expect(sr.z1).toBe(0)
    for (const n of [0, 1] as const) {
      expect(geo.slots[n]).toHaveLength(NICHE_SLOTS)
      for (const sp of geo.slots[n]) {
        const fp = footprint(slotCenter(sp, size), size)
        // Schrank liegt im Raum und berührt den Gang nicht
        expect(fp[0]).toBeGreaterThan(sr.x0)
        expect(fp[1]).toBeLessThan(sr.x1)
        expect(fp[2]).toBeGreaterThan(sr.z0)
        expect(fp[3]).toBeLessThan(sr.z1)
        expect(n === 0 ? fp[1] : -fp[0]).toBeCloseTo(n === 0 ? sr.aisleX - AISLE / 2 : -(sr.aisleX + AISLE / 2))
      }
    }
  })
})
