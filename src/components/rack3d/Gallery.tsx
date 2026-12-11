import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/*
 * Galerie (Empore) an der Rückwand des Studios: Stahlbetondecke mit grauen Bodenplatten wie im
 * Serverraum (vereinzelt rote Platten), Glasbrüstung mit Handlauf, schlanke Stahlstützen und eine Treppe mit frei auskragenden
 * Eichenstufen entlang der Lamellenwand. Darunter ein Holzpodest mit dem Büro, getragen von hellen
 * Betonpfeilern. Maße in Metern.
 */

import { DECK, GAL_Y, redTileMap, PILLAR, PODIUM_STEPS, PODIUM_TREAD, STAIR_W, STEPS, TREAD } from '../../domain/galleryLayout'
import type { GalleryGeo } from '../../domain/galleryLayout'

const TREAD_TONES = ['#8a6444', '#7d593b', '#94704e', '#836042']

/** Galerieboden: graue Platten 60 × 60 cm wie im Serverraum, vereinzelt rote Platten */
function useGalleryTileTexture(width: number, depth: number) {
  const tex = useMemo(() => {
    const cols = Math.max(1, Math.round(width / 0.6))
    const rows = Math.max(1, Math.round(depth / 0.6))
    const P = 64
    const c = document.createElement('canvas')
    c.width = cols * P
    c.height = rows * P
    const g = c.getContext('2d')!
    const red = redTileMap(cols, rows)
    let v = 99
    const rnd = () => { v = (v * 16807) % 2147483647; return v / 2147483647 }
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const x = k * P
      const y = r * P
      g.fillStyle = red[r][k] ? '#9a1620' : '#4a4d52'
      g.fillRect(x, y, P, P)
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(20,21,24,${rnd() * 0.25})`; g.fillRect(x + rnd() * P, y + rnd() * P, 1.5, 1.5) }
      g.strokeStyle = '#26282c'
      g.lineWidth = 1.5
      g.strokeRect(x + 0.75, y + 0.75, P - 1.5, P - 1.5)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [width, depth])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function useHerringboneTexture() {
  const tex = useMemo(() => {
    const W = 1024
    const H = 1024
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d')!
    const seed = { v: 4242 }
    const rnd = () => { seed.v = (seed.v * 16807) % 2147483647; return seed.v / 2147483647 }
    const cw = 128 // Spaltenbreite (Brettlänge projiziert)
    const ph = 42 // Brettbreite
    const rise = cw * 0.55
    const tones = ['#5b3b25', '#6a452b', '#764e31', '#523421', '#7f5737', '#634029']
    for (let k = 0; k < W / cw; k++) {
      const x0 = k * cw
      const dir = k % 2 ? 1 : -1
      for (let y = -2 * ph - rise; y < H + rise + ph; y += ph) {
        const tone = tones[Math.floor(rnd() * tones.length)]
        const yl = y
        const yr = y + dir * rise
        g.beginPath()
        g.moveTo(x0, yl)
        g.lineTo(x0 + cw, yr)
        g.lineTo(x0 + cw, yr + ph)
        g.lineTo(x0, yl + ph)
        g.closePath()
        g.fillStyle = tone
        g.fill()
        // Maserung
        g.save()
        g.clip()
        for (let i = 0; i < 9; i++) {
          const o = rnd() * ph
          g.strokeStyle = `rgba(${rnd() < 0.5 ? '30,18,10' : '150,110,70'},${0.12 + rnd() * 0.16})`
          g.lineWidth = 0.6 + rnd() * 1.2
          g.beginPath()
          g.moveTo(x0, yl + o)
          g.bezierCurveTo(x0 + cw * 0.3, yl + o + dir * rise * 0.3 + (rnd() - 0.5) * 4, x0 + cw * 0.7, yl + o + dir * rise * 0.7 + (rnd() - 0.5) * 4, x0 + cw, yr + o)
          g.stroke()
        }
        g.restore()
        // Fuge
        g.strokeStyle = 'rgba(20,12,6,.75)'
        g.lineWidth = 1.4
        g.stroke()
      }
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** Heller Sichtbeton mit Schalungsstößen und Ankerlöchern */
function useConcreteTexture() {
  const tex = useMemo(() => {
    const S = 256
    const c = document.createElement('canvas')
    c.width = S
    c.height = S * 2
    const g = c.getContext('2d')!
    const seed = { v: 777 }
    const rnd = () => { seed.v = (seed.v * 16807) % 2147483647; return seed.v / 2147483647 }
    g.fillStyle = '#c9c8c4'
    g.fillRect(0, 0, S, S * 2)
    for (let i = 0; i < 2600; i++) {
      const v = 180 + Math.floor(rnd() * 50)
      g.fillStyle = `rgba(${v},${v - 1},${v - 4},${0.12 + rnd() * 0.2})`
      const r = 1 + rnd() * 4
      g.fillRect(rnd() * S, rnd() * S * 2, r, r)
    }
    // Wolkige Flecken
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, y = rnd() * S * 2, r = 20 + rnd() * 50
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, `rgba(150,148,142,${0.06 + rnd() * 0.06})`)
      gr.addColorStop(1, 'rgba(150,148,142,0)')
      g.fillStyle = gr
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    // Schalungsstöße und Ankerlöcher
    g.strokeStyle = 'rgba(120,118,112,.35)'
    g.lineWidth = 1.2
    for (const y of [S * 0.66, S * 1.33]) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke() }
    g.fillStyle = 'rgba(95,93,88,.55)'
    for (const y of [S * 0.33, S, S * 1.66]) for (const x of [S * 0.25, S * 0.75]) { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill() }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

export function Gallery({ geo }: { geo: GalleryGeo }) {
  const wood = useHerringboneTexture()
  const concrete = useConcreteTexture()
  const { g0, z1, x0, x1, stair, podium } = geo
  const depth = z1 - g0
  const width = x1 - x0
  const deckTex = useGalleryTileTexture(width, depth)
  const podDepth = z1 - podium.zTop
  const podTex = useMemo(() => {
    const t = wood.clone()
    t.repeat.set(width / 1.6, podDepth / 1.6)
    t.needsUpdate = true
    return t
  }, [wood, width, podDepth])
  useEffect(() => () => podTex.dispose(), [podTex])
  const stepRise = podium.h / PODIUM_STEPS
  const pillarH = GAL_Y - DECK - podium.h
  const cx = (x0 + x1) / 2
  const cz = (g0 + z1) / 2
  const rail = 1.05
  // Brüstung: Öffnung an der Treppe
  const railSegs: [number, number][] = [[stair.x1, x1 - 0.05]]
  const downlights: [number, number][] = []
  for (let x = x0 + 1.4; x < x1 - 0.8; x += 2.4) for (let z = g0 + 1.2; z < z1 - 0.6; z += 2.2) downlights.push([x, z])
  return (
    <group>
      {/* Decke der Galerie mit Parkett */}
      <mesh position={[cx, GAL_Y - DECK / 2, cz]} castShadow receiveShadow>
        <boxGeometry args={[width, DECK, depth]} />
        <meshStandardMaterial color="#1c1a18" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, GAL_Y + 0.002, cz]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={deckTex} roughness={0.55} metalness={0} />
      </mesh>
      {/* Stirnseite in schwarzem Stahl, darunter warme LED-Linie */}
      <mesh position={[cx, GAL_Y - DECK / 2, g0 - 0.01]}>
        <boxGeometry args={[width, DECK + 0.02, 0.03]} />
        <meshStandardMaterial color="#0f0f10" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[cx, GAL_Y - DECK - 0.006, g0 + 0.06]}>
        <boxGeometry args={[width, 0.012, 0.02]} />
        <meshStandardMaterial color="#ffd9a8" emissive="#ffc98a" emissiveIntensity={4} toneMapped={false} />
      </mesh>
      {/* Einbauleuchten in der Untersicht */}
      {downlights.map(([x, z], i) => (
        <mesh key={i} position={[x, GAL_Y - DECK - 0.004, z]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.05, 18]} />
          <meshStandardMaterial color="#fff6e8" emissive="#fff0d8" emissiveIntensity={4} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {[x0 + width * 0.25, x0 + width * 0.75].map((x) => (
        <pointLight key={x} position={[x, GAL_Y - DECK - 0.3, cz]} intensity={2.2} distance={7} color="#ffdcb4" />
      ))}
      {/* Holzpodest (Büro) unter der Galerie über die ganze Breite, vorn durchgehende Stufen mit Lichtfugen */}
      <mesh position={[cx, podium.h / 2, (podium.zTop + z1) / 2]} receiveShadow castShadow>
        <boxGeometry args={[width, podium.h, podDepth]} />
        <meshStandardMaterial color="#3b2818" roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, podium.h + 0.002, (podium.zTop + z1) / 2]} receiveShadow>
        <planeGeometry args={[width, podDepth]} />
        <meshStandardMaterial map={podTex} roughness={0.45} />
      </mesh>
      {Array.from({ length: PODIUM_STEPS }, (_, i) => {
        // Stufe i: Oberkante (i+1)·Steigung, reicht von ihrer Vorderkante bis unter das Podest
        const zf = podium.z0 + i * PODIUM_TREAD
        const h = (i + 1) * stepRise
        const d = podium.zTop - zf
        return (
          <group key={i}>
            <mesh position={[cx, h / 2, zf + d / 2]} receiveShadow castShadow>
              <boxGeometry args={[width, h, d]} />
              <meshStandardMaterial color={i % 2 ? '#7d593b' : '#8a6444'} roughness={0.55} />
            </mesh>
            {/* dunkle Stoßkante und warme LED unter der Trittkante */}
            <mesh position={[cx, h - 0.012, zf + 0.004]}>
              <boxGeometry args={[width, 0.024, 0.01]} />
              <meshStandardMaterial color="#3a2516" roughness={0.6} />
            </mesh>
            <mesh position={[cx, h - stepRise + 0.012, zf - 0.002]}>
              <boxGeometry args={[width, 0.008, 0.006]} />
              <meshStandardMaterial color="#ffd9a8" emissive="#ffc98a" emissiveIntensity={2.4} toneMapped={false} />
            </mesh>
          </group>
        )
      })}
      {/* Betonpfeiler in hellem Sichtbeton, stehen auf dem Podest und tragen die Galerie */}
      {geo.columns.map((x) => (
        <group key={x} position={[x, podium.h, geo.columnZ]}>
          <mesh position={[0, pillarH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[PILLAR, pillarH, PILLAR]} />
            <meshStandardMaterial map={concrete} color="#e4e2de" roughness={0.88} />
          </mesh>
          {/* Schattenfuge am Fuß */}
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[PILLAR + 0.02, 0.04, PILLAR + 0.02]} />
            <meshStandardMaterial color="#8d8b86" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* Glasbrüstung mit Handlauf */}
      {railSegs.map(([a, b], i) => (
        <group key={i}>
          <mesh position={[(a + b) / 2, GAL_Y + rail / 2, g0 + 0.05]}>
            <boxGeometry args={[b - a, rail - 0.06, 0.016]} />
            <meshPhysicalMaterial color="#c8d8e0" transparent opacity={0.16} roughness={0.04} metalness={0.1} depthWrite={false} />
          </mesh>
          <mesh position={[(a + b) / 2, GAL_Y + rail, g0 + 0.05]}>
            <boxGeometry args={[b - a, 0.045, 0.06]} />
            <meshStandardMaterial color="#141415" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[(a + b) / 2, GAL_Y + 0.03, g0 + 0.05]}>
            <boxGeometry args={[b - a, 0.06, 0.05]} />
            <meshStandardMaterial color="#141415" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* Treppe: oberer Lauf an der Lamellenwand, Zwischenpodest, unterer Lauf 90° gedreht in den Raum */}
      <StairFlights geo={geo} concrete={concrete} />
    </group>
  )
}

/** Eine Eichenstufe mit Schattenfuge, dunkler Vorderkante und Lichtfuge darunter. dir: Laufrichtung (Vorderkante zeigt dorthin) */
function Tread({ x, y, z, along, tone }: { x: number; y: number; z: number; along: 'z' | 'x'; tone: string }) {
  const w = STAIR_W
  const d = TREAD - 0.022
  const size: [number, number, number] = along === 'z' ? [w, 0.08, d] : [d, 0.08, w]
  const nose: [number, number, number] = along === 'z' ? [w + 0.002, 0.082, 0.006] : [0.006, 0.082, w + 0.002]
  const led: [number, number, number] = along === 'z' ? [w - 0.1, 0.008, 0.01] : [0.01, 0.008, w - 0.1]
  // Vorderkante: beim oberen Lauf zur Galerie hin unten (−z), beim unteren Lauf Richtung +x
  const nz = along === 'z' ? -d / 2 : 0
  const nx = along === 'x' ? d / 2 : 0
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={tone} roughness={0.55} />
      </mesh>
      <mesh position={[nx, -0.04, nz]}>
        <boxGeometry args={nose} />
        <meshStandardMaterial color="#4a3020" roughness={0.6} />
      </mesh>
      <mesh position={[nx * 0.9, -0.075, nz * 0.9]}>
        <boxGeometry args={led} />
        <meshStandardMaterial color="#ffd9a8" emissive="#ffc98a" emissiveIntensity={2.5} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Glaswange mit Handlauf zwischen zwei Punkten (Höhe ist die Lauflinie) */
/**
 * Glasbrüstung entlang einer Treppenlinie: senkrechte Glasscheibe als Parallelogramm (Unterkante parallel
 * zur Stufenlinie, 0,95 m hoch) und Handlauf genau darüber. from/to = Punkte auf Stufenhöhe.
 */
function GlassRail({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const glass = useMemo(() => {
    const lo = 0.06
    const hi = 1.0
    const g = new THREE.BufferGeometry()
    const v = [
      from[0], from[1] + lo, from[2], to[0], to[1] + lo, to[2], to[0], to[1] + hi, to[2],
      from[0], from[1] + lo, from[2], to[0], to[1] + hi, to[2], from[0], from[1] + hi, from[2],
    ]
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    g.computeVertexNormals()
    return g
  }, [from, to])
  useEffect(() => () => glass.dispose(), [glass])
  // Handlauf: Box entlang der Linie, 1,02 m über den Stufen
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2]
  const run = Math.hypot(dx, dz)
  const len = Math.hypot(run, dy)
  const yaw = Math.atan2(dx, dz)
  const pitch = -Math.atan2(dy, run)
  const mid: [number, number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 1.02, (from[2] + to[2]) / 2]
  return (
    <group>
      <mesh geometry={glass} renderOrder={2}>
        <meshPhysicalMaterial color="#c8d8e0" transparent opacity={0.16} roughness={0.04} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <group position={mid} rotation={[0, yaw, 0]}>
        <mesh rotation={[pitch, 0, 0]}>
          <boxGeometry args={[0.06, 0.045, len]} />
          <meshStandardMaterial color="#141415" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
    </group>
  )
}

function StairFlights({ geo, concrete }: { geo: GalleryGeo; concrete: THREE.Texture }) {
  const s = geo.stair
  const n = STEPS / 2
  const rise = GAL_Y / STEPS
  const half = GAL_Y / 2
  const cx = (s.x0 + s.x1) / 2
  const pz = (s.zp + s.zl) / 2
  return (
    <group>
      {/* oberer Lauf: Stufe i liegt bei z = zl + (i+0.5)·Tritt, Höhe half + (i+1)·Steigung */}
      {Array.from({ length: n }, (_, i) => (
        <Tread key={`o${i}`} x={cx} y={half + (i + 1) * rise} z={s.zl + (i + 0.5) * TREAD} along="z" tone={TREAD_TONES[i % TREAD_TONES.length]} />
      ))}
      {/* Zwischenpodest auf halber Höhe, getragen von einem Betonpfeiler */}
      <mesh position={[cx, half - 0.06, pz]} castShadow receiveShadow>
        <boxGeometry args={[STAIR_W, 0.12, s.zl - s.zp]} />
        <meshStandardMaterial color="#7d593b" roughness={0.55} />
      </mesh>
      <mesh position={[cx, half - 0.125, s.zp + 0.004]}>
        <boxGeometry args={[STAIR_W - 0.1, 0.008, 0.01]} />
        <meshStandardMaterial color="#ffd9a8" emissive="#ffc98a" emissiveIntensity={2.5} toneMapped={false} />
      </mesh>
      <mesh position={[s.x1 - 0.25, (half - 0.12) / 2, s.zp + 0.25]} castShadow>
        <boxGeometry args={[0.34, half - 0.12, 0.34]} />
        <meshStandardMaterial map={concrete} color="#e4e2de" roughness={0.88} />
      </mesh>
      {/* unterer Lauf: 90° gedreht, führt vom Podest nach +x in den Raum hinunter */}
      {Array.from({ length: n }, (_, i) => (
        <Tread key={`u${i}`} x={s.x1 + (i + 0.5) * TREAD} y={half - i * rise} z={pz} along="x" tone={TREAD_TONES[(i + 1) % TREAD_TONES.length]} />
      ))}
      {/* Glaswangen: oberer Lauf zur Raumseite, Podest und unterer Lauf beidseitig */}
      <GlassRail from={[s.x1 + 0.02, half, s.zl]} to={[s.x1 + 0.02, GAL_Y, s.zt]} />
      <GlassRail from={[s.x0, half, s.zp - 0.02]} to={[s.x1, half, s.zp - 0.02]} />
      <GlassRail from={[s.x1, half, s.zp - 0.02]} to={[s.xe, 0, s.zp - 0.02]} />
      <GlassRail from={[s.x1, half, s.zl + 0.02]} to={[s.xe, 0, s.zl + 0.02]} />
    </group>
  )
}
