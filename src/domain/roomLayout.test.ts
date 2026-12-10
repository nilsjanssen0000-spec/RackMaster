import { describe, expect, it } from 'vitest'
import { dropPlacement, footprint, resolvePlacements, roomGeometry } from './roomLayout'

const size = { W: 0.6, D: 1.0 }
const racks = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, ...size }))
const geo = roomGeometry(racks)

describe('Aufstellung im Studio', () => {
  it('verteilt zehn Schränke auf die Stellplätze beider Nischen, weitere frei', () => {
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
    const near = dropPlacement('r0', { x: geo.slotX[0][3] + 0.1, z: 0.6 }, 0, size, geo, others)
    expect(near).toEqual({ ok: true, placement: { mode: 'slot', niche: 0, index: 3 } })
    const free = dropPlacement('r0', { x: 2, z: 6 }, 90, size, geo, others)
    expect(free.ok && free.placement.mode).toBe('free')
    const hit = dropPlacement('r1', { x: 2.2, z: 6 }, 0, size, geo, [...others, { id: 'r0', p: { x: 2, z: 6, rotDeg: 90 }, size }])
    expect(hit.ok).toBe(false)
  })
  it('dreht die Grundfläche bei 90°', () => {
    expect(footprint({ x: 0, z: 0, rotDeg: 90 }, size)).toEqual([-0.5, 0.5, -0.3, 0.3])
  })
})
