import type { Rack, RoomPlacement } from './types'

/*
 * Aufstellung mehrerer Schränke im Studio ("Im Raum"). Zehn Stellplätze im Serverraum hinter der
 * rechten Nische (zwei Reihen am Kaltgang); Schränke können auch frei im Raum stehen.
 * Koordinaten in Metern: x quer (0 = Mitte der Stirnwand), z vom Nischengrund in den Raum.
 */

export const NICHE_SLOTS = 5
/** Innenkante der Nischen (Abstand von der Raummitte) */
export const NICHE_INNER = 1.9
/** Breite der beiden Wandnischen links und rechts der Pflanzenwand */
export const NICHE_W = 3.6
/** Mindestbreite des Gangs zwischen den Reihen */
export const AISLE = 1.2
/** Abstand Schrankrückseite – Wand im Serverraum (Schränke stehen an der Wand) */
export const WALL_GAP = 0.06
/** Lichte Höhe des Serverraums */
export const SERVER_H = 3.0
/** Breite der Glastür */
export const DOOR_W = 1.0

/**
 * Serverraum hinter der rechten Nische (z < 0). Die Nische ist der Eingang: kurzes Wandstück links
 * (mit Statusmonitor), Glasfront und Glastür. Dahinter zwei Reihen mit je NICHE_SLOTS Stellplätzen,
 * Rückseite an der linken bzw. rechten Wand, Fronten zum Gang in der Mitte.
 */
export interface ServerRoom {
  x0: number
  x1: number
  z0: number
  /** Vorderwand = Rückseite der Stirnwand */
  z1: number
  /** Mitte des Gangs zwischen den Reihen */
  aisleX: number
  door: { x0: number; x1: number }
  /** kurzes Wandstück links in der Nische (Statusmonitor) */
  wall: { x0: number; x1: number }
  /** Glasfront über die Nischenbreite */
  front: { x0: number; x1: number }
}

export interface RoomGeometry {
  /** Nischentiefe = Stirnwand-Vorderkante */
  nd: number
  /** Breite eines Stellplatzes */
  slotW: number
  /** Nischenbreite */
  nw: number
  /** Mitte der Nischen (0 = links, 1 = rechts) */
  nicheX: [number, number]
  server: ServerRoom
  /** Stellplätze je Reihe (0 = links vom Gang, Front nach +x; 1 = rechts, Front nach -x), Index 0 an der Tür */
  slots: [SlotPos[], SlotPos[]]
  bounds: { x0: number; x1: number; z1: number }
}

/** Stellplatz: Wand (x), an der die Rückseite steht, Mitte in z, Drehung; side −1 = linke Wand */
export interface SlotPos { wallX: number; z: number; rotDeg: number; side: -1 | 1 }

export interface RackSize { W: number; D: number }

export function roomGeometry(sizes: RackSize[], bounds = { x0: -10, x1: 10, len: 16 }): RoomGeometry {
  const maxW = Math.max(0.6, ...sizes.map((s) => s.W))
  const maxD = Math.max(0.43, ...sizes.map((s) => s.D))
  const nd = maxD + 0.12
  const slotW = maxW + 0.08
  const nw = NICHE_W
  const n0 = NICHE_INNER
  const wall = { x0: n0, x1: n0 + nw * 0.38 }
  const door = { x0: n0 + nw * 0.6, x1: n0 + nw * 0.6 + DOOR_W }
  // Raum mindestens so breit wie die Glasfront, sonst Schranktiefe beidseits plus Gang
  const x0 = n0 - 0.1
  const x1 = Math.max(n0 + nw + 0.1, x0 + 2 * (maxD + WALL_GAP) + AISLE)
  const aisleX = (x0 + x1) / 2
  const entry = 1.4
  const depth = entry + NICHE_SLOTS * slotW + 1.3
  const server: ServerRoom = { x0, x1, z0: -depth, z1: 0, aisleX, door, wall, front: { x0: n0, x1: n0 + nw } }
  const row = (side: -1 | 1): SlotPos[] => Array.from({ length: NICHE_SLOTS }, (_, k) => ({
    wallX: side < 0 ? x0 : x1,
    z: -entry - slotW / 2 - k * slotW,
    rotDeg: side < 0 ? 90 : 270,
    side,
  }))
  return {
    nd, slotW, nw,
    nicheX: [-(n0 + nw / 2), n0 + nw / 2],
    server,
    slots: [row(-1), row(1)],
    bounds: { x0: bounds.x0, x1: bounds.x1, z1: nd + bounds.len },
  }
}

/** Mitte eines Schranks auf einem Stellplatz (Rückseite an der Wand) */
export function slotCenter(sp: SlotPos, s: RackSize): { x: number; z: number; rotDeg: number } {
  return { x: sp.wallX - sp.side * (WALL_GAP + s.D / 2), z: sp.z, rotDeg: sp.rotDeg }
}

export interface ResolvedPlacement { x: number; z: number; rotDeg: number; slot?: { niche: 0 | 1; index: number } }

/**
 * Löst die Aufstellung aller Schränke auf. Schränke ohne Platz bekommen der Reihe nach den nächsten
 * freien Stellplatz im Serverraum, zuerst in der bevorzugten Reihe. Gibt es keinen freien Stellplatz
 * mehr, stehen sie in einer Reihe frei im Raum. (`niche` im gespeicherten Platz meint die Reihe.)
 */
export function resolvePlacements(racks: (Pick<Rack, 'id' | 'placement'> & RackSize)[], geo: RoomGeometry, preferNiche: 0 | 1 = 0): Map<string, ResolvedPlacement> {
  const out = new Map<string, ResolvedPlacement>()
  const taken = new Set<string>()
  const key = (n: number, i: number) => `${n}:${i}`
  const at = (n: 0 | 1, i: number, r: RackSize): ResolvedPlacement => ({ ...slotCenter(geo.slots[n][i], r), slot: { niche: n, index: i } })
  // feste Stellplätze zuerst, doppelte Belegung wird wie "ohne Platz" behandelt
  for (const r of racks) {
    const p = r.placement
    if (p?.mode === 'slot' && p.index >= 0 && p.index < NICHE_SLOTS && !taken.has(key(p.niche, p.index))) {
      taken.add(key(p.niche, p.index))
      out.set(r.id, at(p.niche, p.index, r))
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
      out.set(r.id, at(free[0], free[1], r))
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
    geo.slots[n].forEach((sp, i) => {
      const c = slotCenter(sp, size)
      const d = Math.hypot(at.x - c.x, at.z - c.z)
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
