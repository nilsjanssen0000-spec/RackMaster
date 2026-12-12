/*
 * TV-Ecke im Büro an der Rückwand (Nils' Wunsch 2026-12-12): Flatscreen an der Wand, Lowboard darunter,
 * Couch mit Blick zur Wand, Couchtisch dazwischen. Lokaler Rahmen: Ursprung an der Wand, Raum in −z.
 */
export const TV_LOUNGE = {
  /** x-Mitte in Weltkoordinaten (zwischen Doppelarbeitsplatz und Master-Eckschreibtisch) */
  cx: 1.85,
  /** 85"-Fernseher (16:9), Unterkante über dem Podest */
  tv: { w: 1.9, h: 1.08, d: 0.035, bottom: 0.95 },
  lowboard: { w: 2.2, h: 0.42, d: 0.42 },
  couch: { w: 2.9, d: 1.0, seatH: 0.42, backH: 0.8, z: 3.35 },
  table: { w: 1.25, d: 0.7, h: 0.36, z: 2.15 },
  rug: { w: 3.4, d: 2.6, z: 2.55 },
}

/** Kollisionsrechtecke [xMin, xMax, zMin, zMax] in Weltkoordinaten; zWall = Rückwand */
export function tvLoungeRects(zWall: number): [number, number, number, number][] {
  const { cx, lowboard: lb, couch: c, table: t } = TV_LOUNGE
  return [
    [cx - lb.w / 2 - 0.02, cx + lb.w / 2 + 0.02, zWall - lb.d - 0.04, zWall],
    [cx - c.w / 2 - 0.02, cx + c.w / 2 + 0.02, zWall - c.z - c.d / 2 - 0.02, zWall - c.z + c.d / 2 + 0.02],
    [cx - t.w / 2 - 0.02, cx + t.w / 2 + 0.02, zWall - t.z - t.d / 2 - 0.02, zWall - t.z + t.d / 2 + 0.02],
  ]
}
