/*
 * Galerie (Empore) im Studio: Maße und Laufhöhen, UI-unabhängig. Maße in Metern.
 */

export const GAL_Y = 3.8
/** Galerie reicht bis etwa zur Lounge (Nils' Wunsch 2026-12-11) */
export const GAL_DEPTH = 8.5
export const DECK = 0.28
export const STEPS = 20
export const TREAD = 0.2
export const STAIR_W = 1.15
/** Holzpodest (Büro) unter der Galerie über die ganze Raumbreite */
export const PODIUM_H = 0.45
export const PODIUM_STEPS = 3
export const PODIUM_TREAD = 0.32
/** Betonpfeiler unter der Galeriekante */
export const PILLAR = 0.55

/** [xMin, xMax, zMin, zMax] */
export type Rect = [number, number, number, number]

export interface GalleryGeo {
  /** Vorderkante der Galerie (z) */
  g0: number
  z1: number
  x0: number
  x1: number
  stair: { x0: number; x1: number; zb: number; zt: number }
  /** Podest: Stufen von z0 bis zTop, oben eben bis z1 */
  podium: { z0: number; zTop: number; h: number }
  /** x-Positionen der Betonpfeiler */
  columns: number[]
  /** z-Mitte der Pfeiler */
  columnZ: number
}

export function galleryGeometry(x0: number, x1: number, zFront: number): GalleryGeo {
  const g0 = zFront - GAL_DEPTH
  const sx0 = x0 + 0.12
  return {
    g0,
    z1: zFront,
    x0,
    x1,
    stair: { x0: sx0, x1: sx0 + STAIR_W, zb: g0 - STEPS * TREAD, zt: g0 },
    podium: { z0: g0 - 0.2 - PODIUM_STEPS * PODIUM_TREAD, zTop: g0 - 0.2, h: PODIUM_H },
    columns: [-5.2, 0.4, 5.6],
    columnZ: g0 - 0.2 + PILLAR / 2 + 0.08,
  }
}

/** Höhe des Podests an der Stelle z (Stufen als gleichmäßige Rampe), 0 davor */
export function podiumAt(g: GalleryGeo, z: number): number {
  const p = g.podium
  if (z <= p.z0) return 0
  if (z >= p.zTop) return p.h
  return ((z - p.z0) / (p.zTop - p.z0)) * p.h
}

/** Bodenhöhe beim Laufen: Treppe als Rampe, oben die Galerie (nur wenn man schon oben ist), unten das Podest */
export function floorAt(g: GalleryGeo, x: number, z: number, current: number): number {
  const s = g.stair
  if (x >= s.x0 && x <= s.x1 && z >= s.zb && z <= s.zt + 0.05) {
    return Math.min(1, Math.max(0, (z - s.zb) / (s.zt - s.zb))) * GAL_Y
  }
  if (z > g.g0 && current > GAL_Y / 2) return GAL_Y
  return podiumAt(g, z)
}

/** Hindernisse unten: Betonpfeiler und Treppenseite; oben: Möbel auf der Galerie */
export function galleryObstacles(g: GalleryGeo): { ground: Rect[]; upper: Rect[] } {
  const h = PILLAR / 2
  const ground: Rect[] = g.columns.map((x) => [x - h, x + h, g.columnZ - h, g.columnZ + h])
  const upper: Rect[] = [
    // Bücherregal an der Rückwand (Werkstattmöbel kommen aus dem Studio-Layout dazu)
    [-1.6, 1.6, g.z1 - 0.45, g.z1],
  ]
  return { ground, upper }
}

