/*
 * Master-Eckschreibtisch (Nils' Wunsch 2026-12-11): großer geschwungener U-Tisch in der Ecke
 * Rückwand/Glasfront, offen zur Ecke, Sitzplatz innen mit Blick in den Raum.
 * Winkel in der Ebene: Richtung (cos θ, sin θ) = (x, z); 270° zeigt in den Raum (-z).
 */
export const MASTER = {
  /** Abstand des Mittelpunkts von der Rückwand und x-Lage (Nils 2026-12-12: weiter weg von der Glasfront, ca. 1,4 m Gang) */
  cx: 6.6,
  back: 1.85,
  rIn: 1.15,
  rOut: 2.0,
  /** Bogen von a0 (an der Rückwand) bis a1 (zur Glasfront), Grad */
  a0: 120,
  a1: 345,
  top: 0.76,
}

export const deg = (a: number) => (a * Math.PI) / 180

/** Punkt auf dem Bogen relativ zum Mittelpunkt und Drehung, mit der ein nach +z blickendes Objekt zur Mitte zeigt */
export function onArc(aDeg: number, r: number): { x: number; z: number; rot: number } {
  const a = deg(aDeg)
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, rot: Math.atan2(-Math.cos(a), -Math.sin(a)) }
}

/** Blickrichtung des Stuhls (Mitte des Bogens) */
export const MASTER_FACING = (MASTER.a0 + MASTER.a1) / 2

/** Stuhlposition relativ zum Mittelpunkt */
export function masterChair() {
  const p = onArc(MASTER_FACING, 0.35)
  return { x: p.x, z: p.z, rot: Math.atan2(Math.cos(deg(MASTER_FACING)), Math.sin(deg(MASTER_FACING))) }
}

/** Kollisionsrechtecke [xMin, xMax, zMin, zMax] für den Tisch (Bogen in 15°-Stücken) und den Stuhl, in Weltkoordinaten */
export function masterDeskRects(cx: number, cz: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = []
  const step = 15
  for (let a = MASTER.a0; a < MASTER.a1; a += step) {
    const b = Math.min(a + step, MASTER.a1)
    const pts = [a, b].flatMap((t) => [MASTER.rIn - 0.03, MASTER.rOut + 0.03].map((r) => onArc(t, r)))
    out.push([cx + Math.min(...pts.map((p) => p.x)), cx + Math.max(...pts.map((p) => p.x)), cz + Math.min(...pts.map((p) => p.z)), cz + Math.max(...pts.map((p) => p.z))])
  }
  const c = masterChair()
  out.push([cx + c.x - 0.3, cx + c.x + 0.3, cz + c.z - 0.3, cz + c.z + 0.3])
  return out
}
