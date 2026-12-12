import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { ServerRoom as ServerRoomGeo } from '../../domain/roomLayout'
import { DOOR_W, SERVER_H, WALL_GAP } from '../../domain/roomLayout'
import type { ServerRoomStatus } from '../../domain/serverRoom'
import type { DeviceStorage } from '../../domain/drives'

/*
 * Serverraum hinter der rechten Nische, dunkelgrau mit roten Akzenten: Glasfront mit Glastür (Klick öffnet/schließt), kurzes Wandstück
 * mit Curved-Monitor als Statusanzeige, innen Doppelboden, zwei Reihen am Kaltgang, Kabeltrassen,
 * LED-Lichtbänder und ein Umluftkühlgerät an der Stirnseite. Maße in Metern.
 */

const FRAME = '#111214'
const RED = '#ff2a3a'
const WALL_D = '#2e3034'
const CEIL_D = '#17181b'

function B({ p, s, c, r = 0.6, m = 0, shadow = true }: { p: [number, number, number]; s: [number, number, number]; c: string; r?: number; m?: number; shadow?: boolean }) {
  return (
    <mesh position={p} castShadow={shadow} receiveShadow={shadow}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={r} metalness={m} />
    </mesh>
  )
}

function Glow({ p, s, c = '#dbe8ff', i = 3 }: { p: [number, number, number]; s: [number, number, number]; c?: string; i?: number }) {
  return (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} emissive={c} emissiveIntensity={i} toneMapped={false} />
    </mesh>
  )
}

/** Doppelbodenplatten 60 × 60 cm, im Kaltgang gelocht */
function useTileTexture(perforated: boolean, repeat: [number, number]) {
  const tex = useMemo(() => {
    const S = 256
    const c = document.createElement('canvas')
    c.width = S
    c.height = S
    const g = c.getContext('2d')!
    g.fillStyle = perforated ? '#3a3d42' : '#4a4d52'
    g.fillRect(0, 0, S, S)
    g.strokeStyle = '#26282c'
    g.lineWidth = 3
    g.strokeRect(1.5, 1.5, S - 3, S - 3)
    if (perforated) {
      g.fillStyle = '#1c1d20'
      for (let y = 22; y < S - 16; y += 14) for (let x = 22; x < S - 16; x += 14) { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill() }
    } else {
      const seed = { v: 99 }
      const rnd = () => { seed.v = (seed.v * 16807) % 2147483647; return seed.v / 2147483647 }
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(20,21,24,${rnd() * 0.25})`; g.fillRect(rnd() * S, rnd() * S, 2, 2) }
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
    t.anisotropy = 8
    return t
  }, [perforated, repeat])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** Inhalt des Statusmonitors (neu gezeichnet, wenn sich eine Kennzahl ändert) */
function drawStatus(st: ServerRoomStatus, doorOpen: boolean, now: Date, title: string, cap?: DeviceStorage): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 600
  const g = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const bg = g.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#05070b')
  bg.addColorStop(1, '#0c1320')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  const col = st.level === 'error' ? '#ff4d5e' : st.level === 'warn' ? '#ffb340' : '#3ddc84'
  const label = st.level === 'error' ? `${st.errors} Fehler` : st.level === 'warn' ? `${st.warnings} Warnungen` : 'Alle Systeme normal'
  g.font = '600 34px system-ui, -apple-system, sans-serif'
  g.fillStyle = '#8fa3bf'
  g.fillText(`${title} · STATUS`, 70, 78)
  g.textAlign = 'right'
  g.fillStyle = doorOpen ? '#ffb340' : '#8fa3bf'
  g.fillText(doorOpen ? 'TÜR OFFEN' : 'TÜR GESCHLOSSEN', W - 70, 78)
  g.textAlign = 'left'
  g.beginPath()
  g.arc(92, 160, 20, 0, Math.PI * 2)
  g.fillStyle = col
  g.shadowColor = col
  g.shadowBlur = 30
  g.fill()
  g.shadowBlur = 0
  g.font = '700 64px system-ui, -apple-system, sans-serif'
  g.fillStyle = '#f2f5fa'
  g.fillText(label, 132, 182)
  // Uhrzeit und Datum rechts (Nils' Wunsch 2026-12-11)
  g.textAlign = 'right'
  g.font = '700 92px system-ui, -apple-system, sans-serif'
  g.fillStyle = '#f2f5fa'
  const clock = now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  g.fillText(clock, W - 70, 196)
  const clockW = g.measureText(clock).width
  g.font = '500 30px system-ui, -apple-system, sans-serif'
  g.fillStyle = '#8fa3bf'
  g.fillText(now.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }), W - 70 - clockW - 24, 190)
  g.textAlign = 'left'
  const fmtTB = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2).replace('.', ',')} PB` : `${(Math.round(v * 10) / 10).toLocaleString('de-DE')} TB`)
  const tiles: [string, string, number | null][] = cap ? [
    // Speicherraum: Kapazität und Auslastung der Laufwerke
    ['Nutzbar', fmtTB(cap.usableTB), cap.utilization],
    ['Belegt', fmtTB(cap.usedTB), null],
    ['Auslastung', cap.utilization === null ? '–' : `${Math.round(cap.utilization * 100)} %`, cap.utilization],
    ['Roh', fmtTB(cap.rawTB), null],
    ['HDD / SSD', `${cap.hdd} / ${cap.ssd}`, null],
    ['Schächte', `${cap.usedBays} / ${cap.bays}`, cap.bays ? cap.usedBays / cap.bays : null],
  ] : [
    ['Schränke', `${st.racks} / ${st.slots}`, st.slots ? st.racks / st.slots : null],
    ['Höheneinheiten', `${st.usedU} / ${st.totalU} HE`, st.totalU ? st.usedU / st.totalU : null],
    ['Leistung', `${(st.powerW / 1000).toFixed(1).replace('.', ',')} kW`, st.capacityW ? st.powerW / st.capacityW : null],
    ['Wärmelast', `${Math.round(st.heatBtuH).toLocaleString('de-DE')} BTU/h`, null],
    ['Geräte', `${st.devices}`, null],
    ['Gewicht', `${Math.round(st.weightKg).toLocaleString('de-DE')} kg`, null],
  ]
  const tw = (W - 140 - 5 * 24) / 6
  tiles.forEach(([k, v, frac], i) => {
    const x = 70 + i * (tw + 24)
    const y = 260
    g.fillStyle = 'rgba(255,255,255,0.05)'
    g.beginPath()
    g.roundRect(x, y, tw, 250, 22)
    g.fill()
    g.font = '500 28px system-ui, -apple-system, sans-serif'
    g.fillStyle = '#8fa3bf'
    g.fillText(k, x + 24, y + 54, tw - 48)
    g.font = '700 40px system-ui, -apple-system, sans-serif'
    g.fillStyle = '#f2f5fa'
    g.fillText(v, x + 24, y + 130, tw - 48)
    if (frac !== null) {
      g.fillStyle = 'rgba(255,255,255,0.1)'
      g.fillRect(x + 24, y + 180, tw - 48, 10)
      g.fillStyle = frac > 1 ? '#ffb340' : frac > 0.8 ? '#ffd27a' : '#e5323f'
      g.fillRect(x + 24, y + 180, (tw - 48) * Math.min(1, frac), 10)
    }
  })
  return canvas
}

const st0 = (key: string) => (JSON.parse(key) as { st: ServerRoomStatus }).st
const cap0 = (key: string) => (JSON.parse(key) as { cap?: DeviceStorage }).cap

/** aktuelle Zeit, minutengenau (für die Uhr auf dem Statusmonitor) */
function useMinute() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 60000))
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 60000)), 5000)
    return () => clearInterval(id)
  }, [])
  return now
}

function useStatusTexture(st: ServerRoomStatus, doorOpen: boolean, title: string, cap?: DeviceStorage) {
  const key = JSON.stringify({ st, cap })
  const minute = useMinute()
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(drawStatus(st0(key), doorOpen, new Date(minute * 60000), title, cap0(key)))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    // die Innenseite des Zylinders wird von hinten gesehen: Bild horizontal spiegeln
    t.wrapS = THREE.RepeatWrapping
    t.repeat.x = -1
    t.offset.x = 1
    return t
  }, [key, doorOpen, minute, title])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** Drehung des Monitors Richtung Tür (rad) */
const TURN = 0.4

/** Curved-Monitor (1800R) mit Wandarm. Ursprung = Wandpunkt, Bildschirm zeigt nach +z */
function CurvedMonitor({ position, st, doorOpen, title, cap }: { position: [number, number, number]; st: ServerRoomStatus; doorOpen: boolean; title: string; cap?: DeviceStorage }) {
  const tex = useStatusTexture(st, doorOpen, title, cap)
  const R = 1.8
  const w = 1.2
  const h = 0.45
  const th = w / R
  const zScreen = 0.2
  return (
    <group position={position}>
      {/* Wandarm: Platte, Arm, Gelenk */}
      <B p={[0, 0, 0.012]} s={[0.16, 0.22, 0.024]} c="#1a1b1e" m={0.6} r={0.35} />
      <B p={[0, 0, 0.1]} s={[0.05, 0.05, 0.16]} c="#1a1b1e" m={0.6} r={0.35} />
      {/* Bildschirm am Gelenk etwas zur Glastür gedreht (Nils' Wunsch 2026-12-11) */}
      <group position={[0, 0, 0.17]} rotation={[0, TURN, 0]}>
      <group position={[0, 0, -0.17]}>
      <B p={[0, 0, zScreen - 0.04]} s={[0.22, 0.16, 0.03]} c="#1a1b1e" m={0.6} r={0.35} />
      {/* Gehäuse (Rückseite) und Bildfläche: Zylindersegment, hohl zur Betrachterseite */}
      <mesh position={[0, 0, zScreen + R]}>
        <cylinderGeometry args={[R + 0.012, R + 0.012, h + 0.03, 48, 1, true, Math.PI - (th + 0.02) / 2, th + 0.02]} />
        <meshStandardMaterial color="#0c0d0f" metalness={0.5} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, zScreen + R]}>
        <cylinderGeometry args={[R, R, h, 64, 1, true, Math.PI - th / 2, th]} />
        <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
      </mesh>
      </group>
      </group>
    </group>
  )
}

/** Glastür, Drehpunkt an der linken Kante, öffnet in den Serverraum hinein */
function GlassDoor({ x0, h, open, onToggle }: { x0: number; h: number; open: boolean; onToggle: () => void }) {
  const leaf = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    const g = leaf.current
    if (!g) return
    const target = open ? -1.6 : 0
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target, 5, Math.min(dt, 0.1))
  })
  const w = DOOR_W - 0.02
  return (
    <group position={[x0 + 0.01, 0, -0.02]}>
      <group
        ref={leaf}
        onClick={(e) => {
          if (e.delta > 4 || e.nativeEvent.button !== 0) return
          e.stopPropagation()
          onToggle()
        }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <mesh position={[w / 2, h / 2, 0]}>
          <boxGeometry args={[w, h - 0.02, 0.02]} />
          <meshPhysicalMaterial color="#cfe0e8" transparent opacity={0.2} roughness={0.03} metalness={0.1} depthWrite={false} />
        </mesh>
        {/* schmaler Rahmen oben und unten, Stangengriff beidseitig */}
        <B p={[w / 2, 0.03, 0]} s={[w, 0.06, 0.035]} c={FRAME} m={0.7} r={0.3} />
        <B p={[w / 2, h - 0.03, 0]} s={[w, 0.06, 0.035]} c={FRAME} m={0.7} r={0.3} />
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <B p={[w - 0.12, 1.05, sd * 0.07]} s={[0.025, 0.9, 0.025]} c="#c9ccd1" m={0.9} r={0.2} shadow={false} />
            <B p={[w - 0.12, 0.65, sd * 0.04]} s={[0.02, 0.02, 0.06]} c="#c9ccd1" m={0.9} r={0.2} shadow={false} />
            <B p={[w - 0.12, 1.45, sd * 0.04]} s={[0.02, 0.02, 0.06]} c="#c9ccd1" m={0.9} r={0.2} shadow={false} />
          </group>
        ))}
      </group>
    </group>
  )
}

export function ServerRoom({ room, nh, wallColor, doorOpen, onToggleDoor, status, rows = 2, height = SERVER_H, title = 'SERVERRAUM', capacity }: {
  /** Speicherraum: Kapazität und Auslastung auf dem Statusmonitor */
  capacity?: DeviceStorage
  /** Grundriss im lokalen Rahmen (Front bei z = 0, Raum bei z < 0) */
  room: ServerRoomGeo
  /** 2 Reihen (Serverraum) oder 1 Reihe an der linken Wand (Speicherraum) */
  rows?: 1 | 2
  /** lichte Raumhöhe */
  height?: number
  /** Überschrift auf dem Statusmonitor */
  title?: string
  /** Höhe der Nische = Höhe der Glasfront */
  nh: number
  wallColor: string
  doorOpen: boolean
  onToggleDoor: () => void
  status: ServerRoomStatus
}) {
  const sr = room
  const w = sr.x1 - sr.x0
  const d = sr.z1 - sr.z0
  const cx = (sr.x0 + sr.x1) / 2
  const cz = (sr.z0 + sr.z1) / 2
  const aisleLen = d - 0.3
  const floorRep = useMemo<[number, number]>(() => [w / 0.6, d / 0.6], [w, d])
  const aisleRep = useMemo<[number, number]>(() => [2, aisleLen / 0.6], [aisleLen])
  const floor = useTileTexture(false, floorRep)
  const aisle = useTileTexture(true, aisleRep)
  const H = height
  // Glasfelder der Front: zwischen Wandstück und Tür sowie rechts der Tür
  const panes: [number, number][] = [[sr.wall.x1, sr.door.x0], [sr.door.x1, sr.front.x1]]
  const mullions = [sr.wall.x1, sr.door.x0, sr.door.x1, sr.front.x1]
  // Mitte der beiden Schrankreihen (Rückseite an der Wand, typische Tiefe 1 m)
  const rowXs = rows === 2 ? [sr.x0 + WALL_GAP + 0.5, sr.x1 - WALL_GAP - 0.5] : [sr.x0 + WALL_GAP + 0.5]
  return (
    <group>
      {/* Boden, Wände, Decke */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.001, cz]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={floor} roughness={0.55} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[sr.aisleX, 0.003, sr.z0 + 0.15 + aisleLen / 2]} receiveShadow>
        <planeGeometry args={[1.2, aisleLen]} />
        <meshStandardMaterial map={aisle} roughness={0.5} />
      </mesh>
      <B p={[cx, H / 2, sr.z0 - 0.05]} s={[w + 0.2, H, 0.1]} c={WALL_D} r={0.85} />
      <B p={[sr.x0 - 0.05, H / 2, cz]} s={[0.1, H, d]} c={WALL_D} r={0.85} />
      <B p={[sr.x1 + 0.05, H / 2, cz]} s={[0.1, H, d]} c={WALL_D} r={0.85} />
      <B p={[cx, H + 0.05, cz]} s={[w + 0.2, 0.1, d + 0.1]} c={CEIL_D} r={0.9} />
      {/* rote Akzente: Lichtfugen am Boden entlang der Wände und unter der Decke */}
      <Glow p={[sr.x0 + 0.005, 0.04, cz]} s={[0.01, 0.02, d]} c={RED} i={3} />
      <Glow p={[sr.x1 - 0.005, 0.04, cz]} s={[0.01, 0.02, d]} c={RED} i={3} />
      <Glow p={[cx, 0.04, sr.z0 + 0.005]} s={[w, 0.02, 0.01]} c={RED} i={3} />
      <Glow p={[sr.x0 + 0.005, H - 0.06, cz]} s={[0.01, 0.015, d]} c={RED} i={4} />
      <Glow p={[sr.x1 - 0.005, H - 0.06, cz]} s={[0.01, 0.015, d]} c={RED} i={4} />
      <Glow p={[cx, H - 0.06, sr.z0 + 0.005]} s={[w, 0.015, 0.01]} c={RED} i={4} />
      <pointLight position={[cx, 0.4, sr.z0 + 0.4]} intensity={1.2} distance={3.5} color={RED} />
      {/* LED-Lichtbänder über Gang und Reihen */}
      {[sr.aisleX, ...rowXs].map((x, i) => (
        <Glow key={i} p={[x, H - 0.015, cz]} s={[i === 0 ? 0.06 : 0.04, 0.02, d - 0.6]} i={i === 0 ? 3.2 : 2.2} />
      ))}
      <pointLight position={[sr.aisleX, H - 0.4, sr.z0 + d * 0.3]} intensity={4} distance={7} color="#e6eeff" />
      <pointLight position={[sr.aisleX, H - 0.4, sr.z0 + d * 0.75]} intensity={4} distance={7} color="#e6eeff" />
      {/* Kabeltrassen über beiden Reihen */}
      {rowXs.map((x) => (
        <group key={x}>
          <B p={[x, H - 0.45, cz - 0.2]} s={[0.5, 0.012, d - 1.2]} c="#2b2d31" m={0.6} r={0.4} shadow={false} />
          {[-1, 1].map((sd) => <B key={sd} p={[x + sd * 0.25, H - 0.4, cz - 0.2]} s={[0.012, 0.1, d - 1.2]} c="#2b2d31" m={0.6} r={0.4} shadow={false} />)}
          {/* Kabelbündel in der Trasse */}
          {[-0.12, 0, 0.12].map((o, k) => <B key={k} p={[x + o, H - 0.415, cz - 0.2]} s={[0.07, 0.05, d - 1.25]} c={['#b3121f', '#3a3c40', '#1f1f22'][k]} r={0.7} shadow={false} />)}
        </group>
      ))}
      {/* Umluftkühlgerät an der Stirnseite, Kaltluft in den Gang */}
      <group position={[sr.aisleX, 0, sr.z0 + 0.45]}>
        <B p={[0, 1.05, 0]} s={[1.6, 2.1, 0.8]} c="#25272b" r={0.45} m={0.3} />
        {Array.from({ length: 12 }, (_, k) => <B key={k} p={[0, 0.35 + k * 0.1, 0.402]} s={[1.4, 0.025, 0.01]} c="#121315" shadow={false} />)}
        <Glow p={[0, 2.06, 0.405]} s={[1.5, 0.012, 0.006]} c={RED} i={4} />
        <Glow p={[0.55, 1.75, 0.405]} s={[0.24, 0.12, 0.006]} c={RED} i={1.6} />
      </group>
      {/* Front zur Nische: kurzes Wandstück links (mit Statusmonitor), Glasfelder, Glastür */}
      <mesh position={[(sr.wall.x0 + sr.wall.x1) / 2, nh / 2, -0.03]} castShadow receiveShadow>
        <boxGeometry args={[sr.wall.x1 - sr.wall.x0, nh, 0.14]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>
      {panes.map(([a, b], i) => (
        <mesh key={i} position={[(a + b) / 2, nh / 2, -0.02]}>
          <boxGeometry args={[b - a, nh, 0.016]} />
          <meshPhysicalMaterial color="#cfe0e8" transparent opacity={0.16} roughness={0.03} metalness={0.1} depthWrite={false} />
        </mesh>
      ))}
      {mullions.map((x, i) => <B key={i} p={[x, nh / 2, -0.02]} s={[0.045, nh, 0.06]} c={FRAME} m={0.7} r={0.3} />)}
      <B p={[(sr.wall.x1 + sr.front.x1) / 2, nh - 0.025, -0.02]} s={[sr.front.x1 - sr.wall.x1, 0.05, 0.06]} c={FRAME} m={0.7} r={0.3} />
      <B p={[(sr.wall.x1 + sr.front.x1) / 2, 0.015, -0.02]} s={[sr.front.x1 - sr.wall.x1, 0.03, 0.06]} c={FRAME} m={0.7} r={0.3} />
      <GlassDoor x0={sr.door.x0} h={nh - 0.05} open={doorOpen} onToggle={onToggleDoor} />
      <CurvedMonitor position={[(sr.wall.x0 + sr.wall.x1) / 2, 1.6, 0.04]} st={status} doorOpen={doorOpen} title={title} cap={capacity} />
    </group>
  )
}
