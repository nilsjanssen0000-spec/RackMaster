import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { Box3, Vec3 } from '../../domain/cameraMath'
import { clampToBox, shortestAngle, maxDistanceInBox, orbitDirection, orbitFromPositions, smoothFactor, wheelPixels } from '../../domain/cameraMath'

/*
 * Eigene Orbit-Kamera für den Raum. Ziel: so flüssig wie möglich und ohne Wegdriften.
 * - Eingaben ändern nur Sollwerte (yaw, pitch, Abstand, Ziel); die Kamera folgt bildratenunabhängig geglättet.
 * - An Wänden rückt die Kamera näher ans Ziel (Abstand wird nur für die Darstellung gekürzt, der Sollwert bleibt).
 * - Linke Maustaste drehen, rechte Maustaste / Shift / mittlere Taste verschieben, Mausrad oder Trackpad-Pinch zoomen.
 * - Tastatur: W A S D (oder Pfeile) verschieben den Blickpunkt, Q/E drehen, Shift schneller.
 * - Beim Einhängen (Start, Ende des Laufmodus) schwenkt die Kamera weich in die zentrierte Grundansicht.
 */

interface Orbit { yaw: number; pitch: number; dist: number; target: Vec3 }

/** Grundansicht: frontal vor dem Ziel, leicht erhöht */
const HOME_VIEW = { yaw: 0, pitch: 0.2, dist: 5.2 }
const KEY_ROTATE = 1.5 // rad/s
const KEY_MOVE = 0.55 // Anteil des Abstands pro Sekunde

const PITCH_MIN = 0.03
const PITCH_MAX = 1.35
const ROTATE_SPEED = 0.0052 // rad pro Pixel
const TAU = 0.075 // Zeitkonstante der Glättung in s
const WALL_MARGIN = 0.3

export function CameraRig({ bounds, initialTarget, focus, enabled, minDist = 0.9, maxDist = 14 }: {
  bounds: Box3
  initialTarget: Vec3
  /** Neues Ziel, auf das die Kamera weich schwenkt (z. B. der aktive Schrank) */
  focus?: { key: string; target: Vec3 }
  /** false: Gesten werden ignoriert (z. B. während ein Schrank gezogen wird) */
  enabled: boolean
  minDist?: number
  maxDist?: number
}) {
  const get = useThree((s) => s.get)
  const goal = useRef<Orbit | null>(null)
  const cur = useRef<Orbit | null>(null)
  const enabledRef = useRef(enabled)
  const boundsRef = useRef(bounds)
  const limits = useRef({ minDist, maxDist })
  const initial = useRef(initialTarget)
  // größter Abstand, den die Wände für die Sollrichtung erlauben (gegen eine „tote Zone“ beim Hineinzoomen)
  const room = useRef(Infinity)
  const keys = useRef<Record<string, boolean>>({})
  useEffect(() => {
    enabledRef.current = enabled
    boundsRef.current = bounds
    limits.current = { minDist, maxDist }
  })

  // Startzustand aus der aktuellen Kamera ableiten (auch nach dem Laufmodus)
  useEffect(() => {
    const { camera } = get()
    const t = clampToBox(initial.current, boundsRef.current, 0.2)
    const o = orbitFromPositions([camera.position.x, camera.position.y, camera.position.z], t)
    const start: Orbit = {
      yaw: o.yaw,
      pitch: Math.min(PITCH_MAX, Math.max(PITCH_MIN, o.pitch)),
      dist: Math.min(limits.current.maxDist, Math.max(limits.current.minDist, o.dist)),
      target: t,
    }
    // Ziel ist immer die zentrierte Grundansicht; yaw auf den kürzesten Weg von der aktuellen Richtung legen
    const homeYaw = start.yaw + shortestAngle(HOME_VIEW.yaw - start.yaw)
    goal.current = { yaw: homeYaw, pitch: HOME_VIEW.pitch, dist: HOME_VIEW.dist, target: [...t] as Vec3 }
    cur.current = { ...start, target: [...t] as Vec3 }
    // nur beim Einhängen; spätere Zieländerungen laufen über focus
  }, [get])

  // weicher Schwenk auf ein neues Ziel
  const lastFocus = useRef<string | undefined>(focus?.key)
  const focusKey = focus?.key
  const focusTarget = focus?.target
  useEffect(() => {
    if (!focusKey || !focusTarget || focusKey === lastFocus.current) return
    lastFocus.current = focusKey
    if (goal.current) goal.current.target = clampToBox(focusTarget, boundsRef.current, 0.2)
  }, [focusKey, focusTarget])

  // Eingaben
  useEffect(() => {
    const el = get().gl.domElement
    let gesture: { id: number; mode: 'orbit' | 'pan'; x: number; y: number } | null = null
    const pointers = new Set<number>()

    const down = (e: PointerEvent) => {
      pointers.add(e.pointerId)
      if (pointers.size > 1 || !enabledRef.current) { gesture = null; return }
      const pan = e.button === 2 || e.button === 1 || e.shiftKey || (e.button === 0 && e.ctrlKey)
      if (e.button !== 0 && !pan) return
      gesture = { id: e.pointerId, mode: pan ? 'pan' : 'orbit', x: e.clientX, y: e.clientY }
    }
    const move = (e: PointerEvent) => {
      const g = goal.current
      if (!gesture || e.pointerId !== gesture.id || !g) return
      if (!enabledRef.current) { gesture = null; return }
      const dx = e.clientX - gesture.x
      const dy = e.clientY - gesture.y
      gesture.x = e.clientX
      gesture.y = e.clientY
      if (gesture.mode === 'orbit') {
        g.yaw -= dx * ROTATE_SPEED
        g.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, g.pitch + dy * ROTATE_SPEED))
      } else {
        // Verschieben auf dem Boden, Tempo passend zum Abstand
        const s = Math.max(0.6, g.dist) * 0.0016
        const rx = Math.cos(g.yaw), rz = -Math.sin(g.yaw)
        const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw)
        const t: Vec3 = [g.target[0] - rx * dx * s + fx * dy * s, g.target[1], g.target[2] - rz * dx * s + fz * dy * s]
        g.target = clampToBox(t, boundsRef.current, 0.2)
      }
    }
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (gesture && e.pointerId === gesture.id) gesture = null
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const g = goal.current
      if (!g || !enabledRef.current) return
      // Trackpad-Pinch kommt als Rad mit Strg; feiner dosiert als ein Mausrad-Klick
      const px = Math.max(-120, Math.min(120, wheelPixels(e.deltaY, e.deltaMode)))
      const k = e.ctrlKey ? 0.012 : 0.0016
      const { minDist: lo, maxDist: hi } = limits.current
      const from = Math.min(g.dist, Math.max(lo, room.current))
      g.dist = Math.min(hi, Math.max(lo, from * Math.exp(px * k)))
    }
    const menu = (e: Event) => e.preventDefault()
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)
    const keyDown = (e: KeyboardEvent) => {
      if (isField(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      if (!CAM_KEYS.has(e.code) && e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') return
      keys.current[e.code] = true
      if (e.code.startsWith('Arrow')) e.preventDefault()
    }
    const keyUp = (e: KeyboardEvent) => { keys.current[e.code] = false }
    const blur = () => { keys.current = {} }

    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('contextmenu', menu)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', blur)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('contextmenu', menu)
    }
  }, [get])

  useFrame((state, dt) => {
    const g = goal.current
    const c = cur.current
    if (!g || !c) return
    const kk = keys.current
    if (enabledRef.current) {
      const t = Math.min(dt, 0.1)
      const fast = kk.ShiftLeft || kk.ShiftRight ? 2.2 : 1
      if (kk.KeyQ) g.yaw += t * KEY_ROTATE * fast
      if (kk.KeyE) g.yaw -= t * KEY_ROTATE * fast
      const f = (kk.KeyW || kk.ArrowUp ? 1 : 0) - (kk.KeyS || kk.ArrowDown ? 1 : 0)
      const r = (kk.KeyD || kk.ArrowRight ? 1 : 0) - (kk.KeyA || kk.ArrowLeft ? 1 : 0)
      if (f || r) {
        const step = Math.max(1, Math.min(g.dist, room.current)) * KEY_MOVE * fast * t / Math.hypot(f, r)
        const sy = Math.sin(g.yaw), cy = Math.cos(g.yaw)
        // vorwärts = Blickrichtung auf dem Boden, rechts = quer dazu
        const t2: Vec3 = [g.target[0] + (-sy * f + cy * r) * step, g.target[1], g.target[2] + (-cy * f - sy * r) * step]
        g.target = clampToBox(t2, boundsRef.current, 0.2)
      }
    }
    room.current = maxDistanceInBox(g.target, orbitDirection(g.yaw, g.pitch), boundsRef.current, WALL_MARGIN)
    const k = smoothFactor(Math.min(dt, 0.1), TAU)
    c.yaw += (g.yaw - c.yaw) * k
    c.pitch += (g.pitch - c.pitch) * k
    c.dist += (g.dist - c.dist) * k
    c.target = [
      c.target[0] + (g.target[0] - c.target[0]) * k,
      c.target[1] + (g.target[1] - c.target[1]) * k,
      c.target[2] + (g.target[2] - c.target[2]) * k,
    ]
    const dir = orbitDirection(c.yaw, c.pitch)
    const d = Math.max(0.05, Math.min(c.dist, maxDistanceInBox(c.target, dir, boundsRef.current, WALL_MARGIN)))
    const cam = state.camera
    cam.position.set(c.target[0] + dir[0] * d, c.target[1] + dir[1] * d, c.target[2] + dir[2] * d)
    cam.lookAt(c.target[0], c.target[1], c.target[2])
  })

  return null
}

const CAM_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
