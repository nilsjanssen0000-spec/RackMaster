/*
 * Galerie (Empore) im Studio: Maße und Laufhöhen, UI-unabhängig. Maße in Metern.
 */

export const GAL_Y = 3.4
export const GAL_DEPTH = 5.5
export const DECK = 0.28
export const STEPS = 18
export const TREAD = 0.28
export const STAIR_W = 1.15

/** [xMin, xMax, zMin, zMax] */
export type Rect = [number, number, number, number]

export interface GalleryGeo {
  /** Vorderkante der Galerie (z) */
  g0: number
  z1: number
  x0: number
  x1: number
  stair: { x0: number; x1: number; zb: number; zt: number }
  columns: number[]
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
    columns: [-5.2, 0.4, 5.6],
  }
}

/** Bodenhöhe beim Laufen: Treppe als Rampe, oben die Galerie (nur wenn man schon oben ist) */
export function floorAt(g: GalleryGeo, x: number, z: number, current: number): number {
  const s = g.stair
  if (x >= s.x0 && x <= s.x1 && z >= s.zb && z <= s.zt + 0.05) {
    return Math.min(1, Math.max(0, (z - s.zb) / (s.zt - s.zb))) * GAL_Y
  }
  if (z > g.g0 && current > GAL_Y / 2) return GAL_Y
  return 0
}

/** Hindernisse unten: Stützen und Treppenseite; oben: Möbel auf der Galerie */
export function galleryObstacles(g: GalleryGeo): { ground: Rect[]; upper: Rect[] } {
  const ground: Rect[] = g.columns.map((x) => [x - 0.09, x + 0.09, g.g0 + 0.06, g.g0 + 0.24])
  const upper: Rect[] = [
    // Sofa-Ecke, Bücherregal, Pflanzen
    [-7.4, -4.6, g.z1 - 2.0, g.z1 - 0.2],
    [-1.6, 1.6, g.z1 - 0.45, g.z1],
    [3.0, 7.2, g.z1 - 2.4, g.z1 - 0.3],
  ]
  return { ground, upper }
}

