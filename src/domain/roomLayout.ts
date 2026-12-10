import type { Rack, RoomPlacement } from './types'

/*
 * Aufstellung mehrerer Schränke im Studio ("Im Raum"). Zwei Wandnischen links und rechts der
 * Pflanzenwand mit je NICHE_SLOTS Stellplätzen; Schränke können auch frei im Raum stehen.
 * Koordinaten in Metern: x quer (0 = Mitte der Stirnwand), z vom Nischengrund in den Raum.
 */

export const NICHE_SLOTS = 5
/** Innenkante der Nischen (Abstand von der Raummitte) */
export const NICHE_INNER = 1.9

export interface RoomGeometry {
  /** Nischentiefe = Stirnwand-Vorderkante */
  nd: number
  /** Breite eines Stellplatzes */
  slotW: number
  /** Nischenbreite */
  nw: number
  /** x der Stellplätze je Nische (0 = links, 1 = rechts), Index 0 an der Pflanzenwand */
  slotX: [number[], number[]]
  bounds: { x0: number; x1: number; z1: number }
}

export interface RackSize { W: number; D: number }

export function roomGeometry(sizes: RackSize[], bounds = { x0: -10, x1: 10, len: 16 }): RoomGeometry {
  const maxW = Math.max(0.6, ...sizes.map((s) => s.W))
  const maxD = Math.max(0.43, ...sizes.map((s) => s.D))
  const nd = maxD + 0.12
  const slotW = maxW + 0.08
  const nw = NICHE_SLOTS * slotW + 0.2
  const xs = (sign: number) => Array.from({ length: NICHE_SLOTS }, (_, k) => sign * (NICHE_INNER + 0.1 + slotW / 2 + k * slotW))
  return { nd, slotW, nw, slotX: [xs(-1), xs(1)], bounds: { x0: bounds.x0, x1: bounds.x1, z1: nd + bounds.len } }
}

export interface ResolvedPlacement { x: number; z: number; rotDeg: number; slot?: { niche: 0 | 1; index: number } }

/**
 * Löst die Aufstellung aller Schränke auf. Schränke ohne Platz bekommen der Reihe nach den nächsten
 * freien Stellplatz, zuerst in der bevorzugten Nische. Gibt es keinen freien Stellplatz mehr, stehen
 * sie in einer Reihe frei im Raum.
 */
export function resolvePlacements(racks: (Pick<Rack, 'id' | 'placement'> & RackSize)[], geo: RoomGeometry, preferNiche: 0 | 1 = 0): Map<string, ResolvedPlacement> {
  const out = new Map<string, ResolvedPlacement>()
  const taken = new Set<string>()
  const key = (n: number, i: number) => `${n}:${i}`
  // feste Stellplätze zuerst, doppelte Belegung wird wie "ohne Platz" behandelt
  for (const r of racks) {
    const p = r.placement
    if (p?.mode === 'slot' && p.index >= 0 && p.index < NICHE_SLOTS && !taken.has(key(p.niche, p.index))) {
      taken.add(key(p.niche, p.index))
      out.set(r.id, { x: geo.slotX[p.niche][p.index], z: r.D / 2 + 0.04, rotDeg: 0, slot: { niche: p.niche, index: p.index } })
    } else if (p?.mode === 'free') {
      out.set(r.id, { x: p.x, z: p.z, rotDeg: p.rotDeg })
    }
  }
  const order: [0 | 1, number][] = []
  for (const n of [preferNiche, (1 - preferNiche) as 0 | 1]) for (let i = 0; i < NICHE_SLOTS; i++) order.push([n, i])
  let extra = 0
  for (const r of racks) {
    if (out.has(r.id)) continue
    const free = order.find(([n, i]) => !taken.has(key(n, i)))
    if (free) {
      taken.add(key(free[0], free[1]))
      out.set(r.id, { x: geo.slotX[free[0]][free[1]], z: r.D / 2 + 0.04, rotDeg: 0, slot: { niche: free[0], index: free[1] } })
    } else {
      out.set(r.id, { x: -6 + (extra % 10) * 1.2, z: geo.nd + 2.5 + Math.floor(extra / 10) * 1.6, rotDeg: 0 })
      extra++
    }
  }
  return out
}

/** Grundfläche eines Schranks als achsparalleles Rechteck [xMin, xMax, zMin, zMax] */
export function footprint(p: { x: number; z: number; rotDeg: number }, s: RackSize): [number, number, number, number] {
  const turned = Math.round(((p.rotDeg % 180) + 180) % 180) === 90
  const hw = (turned ? s.D : s.W) / 2
  const hd = (turned ? s.W : s.D) / 2
  return [p.x - hw, p.x + hw, p.z - hd, p.z + hd]
}

const overlaps = (a: number[], b: number[]) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2]

/**
 * Ziel beim Loslassen eines verschobenen Schranks: in der Nähe eines freien Stellplatzes einrasten,
 * sonst frei im Raum (innerhalb der Wände, nicht in der Stirnwand). Bei Überschneidung mit einem
 * anderen Schrank gibt es eine Begründung statt eines Platzes.
 */
export function dropPlacement(
  rackId: string,
  at: { x: number; z: number },
  rotDeg: number,
  size: RackSize,
  geo: RoomGeometry,
  others: { id: string; p: ResolvedPlacement; size: RackSize }[],
  snap = 0.45,
): { ok: true; placement: RoomPlacement } | { ok: false; reason: string } {
  const busy = new Set(others.filter((o) => o.id !== rackId && o.p.slot).map((o) => `${o.p.slot!.niche}:${o.p.slot!.index}`))
  let best: { n: 0 | 1; i: number; d: number } | null = null
  for (const n of [0, 1] as const) {
    geo.slotX[n].forEach((sx, i) => {
      const d = Math.hypot(at.x - sx, at.z - (size.D / 2 + 0.04))
      if (!busy.has(`${n}:${i}`) && d < snap && (!best || d < best.d)) best = { n, i, d }
    })
  }
  if (best) {
    const b = best as { n: 0 | 1; i: number }
    return { ok: true, placement: { mode: 'slot', niche: b.n, index: b.i } }
  }
  const fp0 = footprint({ ...at, rotDeg }, size)
  const hw = (fp0[1] - fp0[0]) / 2
  const hd = (fp0[3] - fp0[2]) / 2
  const x = Math.min(geo.bounds.x1 - hw - 0.05, Math.max(geo.bounds.x0 + hw + 0.05, at.x))
  const z = Math.min(geo.bounds.z1 - hd - 0.05, Math.max(geo.nd + hd + 0.05, at.z))
  const fp = footprint({ x, z, rotDeg }, size)
  const hit = others.find((o) => o.id !== rackId && overlaps(fp, footprint(o.p, o.size)))
  if (hit) return { ok: false, reason: 'Dort steht schon ein anderer Schrank.' }
  return { ok: true, placement: { mode: 'free', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, rotDeg: ((Math.round(rotDeg) % 360) + 360) % 360 } }
}
