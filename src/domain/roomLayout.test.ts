import { describe, expect, it } from 'vitest'
import { AISLE, NICHE_SLOTS, WALL_GAP, dropPlacement, footprint, resolvePlacements, roomGeometry, slotCenter } from './roomLayout'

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
  it('Serverraum: zwei Reihen mit Rückseite an der Wand, Gang dazwischen, Glasfront passt hinein', () => {
    const sr = geo.server
    expect(sr.x0).toBeLessThanOrEqual(sr.front.x0)
    expect(sr.x1).toBeGreaterThanOrEqual(sr.front.x1)
    expect(sr.z1).toBe(0)
    for (const n of [0, 1] as const) {
      expect(geo.slots[n]).toHaveLength(NICHE_SLOTS)
      for (const sp of geo.slots[n]) {
        const fp = footprint(slotCenter(sp, size), size)
        expect(fp[2]).toBeGreaterThan(sr.z0)
        expect(fp[3]).toBeLessThan(sr.z1)
        // Rückseite 6 cm vor der Wand
        if (n === 0) expect(fp[0] - sr.x0).toBeCloseTo(WALL_GAP)
        else expect(sr.x1 - fp[1]).toBeCloseTo(WALL_GAP)
      }
    }
    // Gang zwischen den Fronten mindestens AISLE breit
    const f0 = footprint(slotCenter(geo.slots[0][0], size), size)[1]
    const f1 = footprint(slotCenter(geo.slots[1][0], size), size)[0]
    expect(f1 - f0).toBeGreaterThanOrEqual(AISLE)
  })
})

import { STORAGE_SLOTS, freeStorageIndex, storageRectToWorld, storageToWorld } from './roomLayout'
describe('Speicherraum auf der Galerie', () => {
  const g = roomGeometry(racks, undefined, { zWall: 17, y: 3.8, height: 2.6 })
  const st = g.storage!
  it('liegt hinter der Rückwand, Öffnung mittig bei x = 0', () => {
    const a = storageToWorld(st, st.room.front.x0, 0)
    const b = storageToWorld(st, st.room.front.x1, 0)
    expect(a.x + b.x).toBeCloseTo(0)
    expect(a.z).toBeGreaterThan(17)
    const r = storageRectToWorld(st, [st.room.x0, st.room.x1, st.room.z0, st.room.z1])
    expect(r[2]).toBeGreaterThan(17)
    expect(r[0]).toBeLessThan(r[1])
  })
  it('stellt Schränke mit festem Speicherplatz in den Speicherraum (eine Reihe)', () => {
    const list = [{ id: 'a', ...size, placement: { mode: 'slot' as const, niche: 2 as const, index: 1 } }, { id: 'b', ...size }]
    const m = resolvePlacements(list, g, 0)
    expect(m.get('a')!.slot).toEqual({ niche: 2, index: 1 })
    expect(m.get('a')!.y).toBe(3.8)
    expect(m.get('a')!.z).toBeGreaterThan(17)
    expect(m.get('b')!.slot!.niche).not.toBe(2)
    expect(freeStorageIndex(m)).toBe(0)
    expect(st.slots).toHaveLength(STORAGE_SLOTS)
  })
  it('ohne Speicherraum fällt ein Speicherplatz auf automatische Aufstellung zurück', () => {
    const m = resolvePlacements([{ id: 'a', ...size, placement: { mode: 'slot' as const, niche: 2 as const, index: 1 } }], geo, 0)
    expect(m.get('a')!.slot!.niche).not.toBe(2)
  })
})
import { nextStorageIndex } from './roomLayout'
describe('In den Speicherraum', () => {
  it('nimmt den nächsten freien Platz, null wenn alle belegt', () => {
    const list = [0, 1, 2, 3].map((i) => ({ id: `s${i}`, placement: { mode: 'slot' as const, niche: 2 as const, index: i } }))
    expect(nextStorageIndex(list, 'x')).toBe(4)
    expect(nextStorageIndex([...list, { id: 's4', placement: { mode: 'slot' as const, niche: 2 as const, index: 4 } }], 'x')).toBeNull()
  })
})

import { dropStoragePlacement, storageSlotPlacement } from './roomLayout'
describe('Verschieben im Speicherraum (Fehler 2026-12-12)', () => {
  const g = roomGeometry(racks, undefined, { zWall: 17, y: 3.8, height: 2.6 })
  const st = g.storage!
  const size = racks[0]
  it('bleibt im Speicherraum und rastet auf dem nächsten freien Platz ein', () => {
    const own = storageSlotPlacement(st, 0, size)
    const target = storageSlotPlacement(st, 3, size)
    const p = dropStoragePlacement('a', { x: target.x + 0.1, z: target.z }, size, st, [{ id: 'a', p: own }])
    expect(p).toEqual({ mode: 'slot', niche: 2, index: 3 })
  })
  it('überspringt belegte Plätze', () => {
    const own = storageSlotPlacement(st, 0, size)
    const other = storageSlotPlacement(st, 3, size)
    const p = dropStoragePlacement('a', { x: other.x, z: other.z }, size, st, [{ id: 'a', p: own }, { id: 'b', p: other }])
    expect(p.mode === 'slot' && p.niche === 2 && p.index !== 3).toBe(true)
  })
  it('auch weit weg losgelassen kommt kein Speicherraum-Schrank nach unten', () => {
    const own = storageSlotPlacement(st, 2, size)
    const p = dropStoragePlacement('a', { x: -8, z: 3 }, size, st, [{ id: 'a', p: own }])
    expect(p.mode === 'slot' && p.niche === 2).toBe(true)
  })
})
