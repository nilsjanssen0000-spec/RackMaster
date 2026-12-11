/*
 * Galerie (Empore) im Studio: Maße und Laufhöhen, UI-unabhängig. Maße in Metern.
 */

export const GAL_Y = 3.8
/** Galerie reicht bis etwa zur Lounge (Nils' Wunsch 2026-12-11) */
export const GAL_DEPTH = 8.5
export const DECK = 0.28
/** Stufen gesamt (zwei Läufe à STEPS/2 mit Podest dazwischen) */
export const STEPS = 20
export const TREAD = 0.2
/** doppelt so breit wie zuvor (Nils' Wunsch 2026-12-11) */
export const STAIR_W = 2.3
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
  /**
   * Viertelgewendelte Treppe: oberer Lauf an der Lamellenwand von der Galeriekante (zt) nach vorn bis zl,
   * Zwischenpodest auf halber Höhe (z von zp bis zl), unterer Lauf 90° gedreht in den Raum (x von x1 bis xe).
   */
  stair: { x0: number; x1: number; zt: number; zl: number; zp: number; xe: number }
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
    stair: { x0: sx0, x1: sx0 + STAIR_W, zt: g0, zl: g0 - (STEPS / 2) * TREAD, zp: g0 - (STEPS / 2) * TREAD - STAIR_W, xe: sx0 + STAIR_W + (STEPS / 2) * TREAD },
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

/** Höhe der Treppe (Läufe als Rampe, Podest eben) an (x, z), sonst null */
export function stairAt(g: GalleryGeo, x: number, z: number): number | null {
  const s = g.stair
  const half = GAL_Y / 2
  if (x >= s.x0 && x <= s.x1 && z >= s.zl && z <= s.zt + 0.05) return half + Math.min(1, Math.max(0, (z - s.zl) / (s.zt - s.zl))) * half
  if (x >= s.x0 && x <= s.x1 && z >= s.zp && z < s.zl) return half
  if (x > s.x1 && x <= s.xe && z >= s.zp && z <= s.zl) return half * (1 - Math.min(1, Math.max(0, (x - s.x1) / (s.xe - s.x1))))
  return null
}

/** Bodenhöhe beim Laufen: Treppe als Rampe, oben die Galerie (nur wenn man schon oben ist), unten das Podest */
export function floorAt(g: GalleryGeo, x: number, z: number, current: number): number {
  const s = stairAt(g, x, z)
  if (s !== null) return s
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


/** Galerieboden: welche 60-cm-Platten rot sind; selten (ca. 9 %), nie zwei nebeneinander oder diagonal benachbart */
export function redTileMap(cols: number, rows: number, seed = 7): boolean[][] {
  let v = seed
  const rnd = () => { v = (v * 16807) % 2147483647; return v / 2147483647 }
  const m = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false))
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const near = [[-1, -1], [-1, 0], [-1, 1], [0, -1]].some(([dr, dc]) => m[r + dr]?.[c + dc])
    if (!near && rnd() < 0.09) m[r][c] = true
  }
  return m
}
