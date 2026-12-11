/*
 * Mathematik der Orbit-Kamera im Raum, UI-unabhängig.
 * Kugelkoordinaten um einen Zielpunkt: yaw (um die Hochachse), pitch (Höhenwinkel über der Waagrechten), Abstand.
 */

export type Vec3 = [number, number, number]

export interface Box3 {
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
}

/** Einheitsvektor vom Ziel zur Kamera */
export function orbitDirection(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch)
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c]
}

/** yaw/pitch/Abstand aus Kamera- und Zielposition */
export function orbitFromPositions(camera: Vec3, target: Vec3): { yaw: number; pitch: number; dist: number } {
  const dx = camera[0] - target[0]
  const dy = camera[1] - target[1]
  const dz = camera[2] - target[2]
  const dist = Math.hypot(dx, dy, dz) || 1
  return { yaw: Math.atan2(dx, dz), pitch: Math.asin(Math.max(-1, Math.min(1, dy / dist))), dist }
}

export function clampToBox(p: Vec3, b: Box3, margin = 0): Vec3 {
  const c = (v: number, a: number, z: number) => Math.min(z - margin, Math.max(a + margin, v))
  return [c(p[0], b.x0, b.x1), c(p[1], b.y0, b.y1), c(p[2], b.z0, b.z1)]
}

/**
 * Größter Abstand entlang dir, bei dem die Kamera noch margin vor den Wänden bleibt.
 * Die Kamera rückt so an Wänden näher ans Ziel, statt seitlich weggeschoben zu werden (kein Wegdriften).
 */
export function maxDistanceInBox(origin: Vec3, dir: Vec3, b: Box3, margin: number): number {
  let t = Infinity
  const lo = [b.x0 + margin, b.y0 + margin, b.z0 + margin]
  const hi = [b.x1 - margin, b.y1 - margin, b.z1 - margin]
  for (let i = 0; i < 3; i++) {
    const d = dir[i]
    if (d > 1e-9) t = Math.min(t, (hi[i] - origin[i]) / d)
    else if (d < -1e-9) t = Math.min(t, (lo[i] - origin[i]) / d)
  }
  return Math.max(0, t)
}

/** Bildratenunabhängiger Glättungsfaktor (0..1) für eine Zeitkonstante in Sekunden */
export function smoothFactor(dt: number, tau: number): number {
  return 1 - Math.exp(-Math.max(0, dt) / tau)
}

/** Mausrad/Trackpad-Delta in Pixel normalisieren (Zeilen- und Seitenmodus) */
export function wheelPixels(deltaY: number, deltaMode: number): number {
  return deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY
}

/** Winkeldifferenz d in den Bereich [-π, π] bringen (kürzester Drehweg) */
export function shortestAngle(d: number): number {
  return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI
}
