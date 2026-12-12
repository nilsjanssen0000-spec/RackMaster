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
  /** Speicherraum auf der Galerie (nur wenn beim Aufruf angegeben) */
  storage?: StorageRoom
}

/** Stellplätze im Speicherraum (eine Reihe) */
export const STORAGE_SLOTS = 5
/** Breite der Öffnung in der Galerie-Rückwand und Tiefe der kleinen Nische davor */
export const STORAGE_OPEN = 3.0
export const STORAGE_NICHE = 0.5

/**
 * Speicherraum hinter der Galerie-Rückwand (Nils' Wunsch 2026-12-12): aufgebaut wie der Serverraum,
 * aber mit nur einer Reihe. `room` und `slots` sind im lokalen Rahmen des Serverraums (Front bei z = 0,
 * Raum bei z < 0); `origin` legt ihn in die Welt: Welt = (origin.x − x, origin.y, origin.z − z), also um 180° gedreht.
 */
export interface StorageRoom {
  room: ServerRoom
  slots: SlotPos[]
  origin: { x: number; y: number; z: number }
  /** Rückwand der Galerie (Welt-z) */
  zWall: number
  height: number
}

/** lokaler Punkt im Speicherraum → Welt */
export function storageToWorld(st: StorageRoom, x: number, z: number, rotDeg = 0): { x: number; y: number; z: number; rotDeg: number } {
  return { x: st.origin.x - x, y: st.origin.y, z: st.origin.z - z, rotDeg: (rotDeg + 180) % 360 }
}

/** Rechteck im lokalen Rahmen [x0, x1, z0, z1] → Welt */
export function storageRectToWorld(st: StorageRoom, r: [number, number, number, number]): [number, number, number, number] {
  return [st.origin.x - r[1], st.origin.x - r[0], st.origin.z - r[3], st.origin.z - r[2]]
}

export function storageGeometry(maxW: number, maxD: number, at: { zWall: number; y: number; height: number }): StorageRoom {
  const slotW = maxW + 0.08
  const wall = { x0: 0, x1: STORAGE_OPEN * 0.42 }
  const door = { x0: STORAGE_OPEN * 0.6, x1: STORAGE_OPEN * 0.6 + DOOR_W }
  const x0 = -0.1
  const x1 = Math.max(STORAGE_OPEN + 0.1, x0 + maxD + WALL_GAP + AISLE + 0.4)
  // Gang zwischen Schrankfronten und gegenüberliegender Wand
  const aisleX = (x0 + WALL_GAP + maxD + x1) / 2
  const entry = 1.4
  const depth = entry + STORAGE_SLOTS * slotW + 1.3
  const room: ServerRoom = { x0, x1, z0: -depth, z1: 0, aisleX, door, wall, front: { x0: 0, x1: STORAGE_OPEN } }
  const slots: SlotPos[] = Array.from({ length: STORAGE_SLOTS }, (_, k) => ({ wallX: x0, z: -entry - slotW / 2 - k * slotW, rotDeg: 90, side: -1 }))
  return { room, slots, origin: { x: STORAGE_OPEN / 2, y: at.y, z: at.zWall + STORAGE_NICHE }, zWall: at.zWall, height: at.height }
}

/** Stellplatz: Wand (x), an der die Rückseite steht, Mitte in z, Drehung; side −1 = linke Wand */
export interface SlotPos { wallX: number; z: number; rotDeg: number; side: -1 | 1 }

export interface RackSize { W: number; D: number }

export function roomGeometry(sizes: RackSize[], bounds = { x0: -10, x1: 10, len: 16 }, upper?: { zWall: number; y: number; height: number }): RoomGeometry {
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
    storage: upper ? storageGeometry(maxW, maxD, upper) : undefined,
  }
}

/** Mitte eines Schranks auf einem Stellplatz (Rückseite an der Wand) */
export function slotCenter(sp: SlotPos, s: RackSize): { x: number; z: number; rotDeg: number } {
  return { x: sp.wallX - sp.side * (WALL_GAP + s.D / 2), z: sp.z, rotDeg: sp.rotDeg }
}

export interface ResolvedPlacement { x: number; z: number; rotDeg: number; slot?: { niche: 0 | 1 | 2; index: number }; /** Bodenhöhe (Speicherraum auf der Galerie) */ y?: number }

/** Mitte eines Schranks auf einem Speicherraum-Stellplatz, in Weltkoordinaten */
export function storageSlotPlacement(st: StorageRoom, index: number, s: RackSize): ResolvedPlacement {
  const c = slotCenter(st.slots[index], s)
  const w = storageToWorld(st, c.x, c.z, c.rotDeg)
  return { x: w.x, z: w.z, rotDeg: w.rotDeg, y: w.y, slot: { niche: 2, index } }
}

/** erster freier Stellplatz im Speicherraum oder null */
export function freeStorageIndex(places: Map<string, ResolvedPlacement>, exceptId?: string): number | null {
  const busy = new Set([...places.entries()].filter(([id, p]) => id !== exceptId && p.slot?.niche === 2).map(([, p]) => p.slot!.index))
  for (let i = 0; i < STORAGE_SLOTS; i++) if (!busy.has(i)) return i
  return null
}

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
    if (p?.mode === 'slot' && p.niche === 2) {
      // Speicherraum: nur wenn vorhanden und der Platz frei ist, sonst automatisch wie ohne Platz
      if (geo.storage && p.index >= 0 && p.index < STORAGE_SLOTS && !taken.has(key(2, p.index))) {
        taken.add(key(2, p.index))
        out.set(r.id, storageSlotPlacement(geo.storage, p.index, r))
      }
    } else if (p?.mode === 'slot' && p.index >= 0 && p.index < NICHE_SLOTS && !taken.has(key(p.niche, p.index))) {
      taken.add(key(p.niche, p.index))
      out.set(r.id, at(p.niche as 0 | 1, p.index, r))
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
  const busy = new Set(others.filter((o) => o.id !== rackId && o.p.slot && o.p.slot.niche !== 2).map((o) => `${o.p.slot!.niche}:${o.p.slot!.index}`))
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
  const hit = others.find((o) => o.id !== rackId && !o.p.y && overlaps(fp, footprint(o.p, o.size)))
  if (hit) return { ok: false, reason: 'Dort steht schon ein anderer Schrank.' }
  return { ok: true, placement: { mode: 'free', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, rotDeg: ((Math.round(rotDeg) % 360) + 360) % 360 } }
}

/** nächster freier Speicherraum-Platz nach den gespeicherten Plätzen (für „In den Speicherraum“), null wenn voll */
export function nextStorageIndex(racks: Pick<Rack, 'id' | 'placement'>[], rackId: string): number | null {
  const busy = new Set(racks.filter((r) => r.id !== rackId && r.placement?.mode === 'slot' && r.placement.niche === 2).map((r) => (r.placement as { index: number }).index))
  for (let i = 0; i < STORAGE_SLOTS; i++) if (!busy.has(i)) return i
  return null
}

/**
 * Loslassen eines Schranks aus dem Speicherraum im Verschiebe-Modus: er bleibt im Speicherraum und rastet auf
 * dem nächsten freien Stellplatz ein (Fehler 2026-12-12: vorher landete er per dropPlacement im Erdgeschoss).
 * Nach unten kommt er nur über „In den Serverraum“.
 */
export function dropStoragePlacement(
  rackId: string,
  at: { x: number; z: number },
  size: RackSize,
  st: StorageRoom,
  others: { id: string; p: ResolvedPlacement }[],
): RoomPlacement {
  const busy = new Set(others.filter((o) => o.id !== rackId && o.p.slot?.niche === 2).map((o) => o.p.slot!.index))
  let best = -1
  let bestD = Infinity
  for (let i = 0; i < STORAGE_SLOTS; i++) {
    if (busy.has(i)) continue
    const c = storageSlotPlacement(st, i, size)
    const d = Math.hypot(at.x - c.x, at.z - c.z)
    if (d < bestD) { bestD = d; best = i }
  }
  const own = others.find((o) => o.id === rackId)?.p.slot
  return { mode: 'slot', niche: 2, index: best >= 0 ? best : own?.niche === 2 ? own.index : 0 }
}
