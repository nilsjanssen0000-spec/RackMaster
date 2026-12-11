import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/*
 * Galerie (Empore) an der Rückwand des Studios: Stahlbetondecke auf 3,4 m mit Fischgrät-Parkett aus
 * Nussbaum, Glasbrüstung mit Handlauf, schlanke Stahlstützen und eine Treppe mit frei auskragenden
 * Eichenstufen entlang der Lamellenwand. Darunter ein Holzpodest mit dem Büro, getragen von hellen
 * Betonpfeilern. Maße in Metern.
 */

import { DECK, GAL_Y, PILLAR, PODIUM_STEPS, PODIUM_TREAD, STAIR_W, STEPS, TREAD } from '../../domain/galleryLayout'
import type { GalleryGeo } from '../../domain/galleryLayout'

const TREAD_TONES = ['#8a6444', '#7d593b', '#94704e', '#836042']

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
  const deckTex = useMemo(() => {
    const t = wood.clone()
    t.repeat.set(width / 1.6, depth / 1.6)
    t.needsUpdate = true
    return t
  }, [wood, width, depth])
  useEffect(() => () => deckTex.dispose(), [deckTex])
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
  const steps = Array.from({ length: STEPS }, (_, i) => i)
  const rise = GAL_Y / STEPS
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
        <meshStandardMaterial map={deckTex} roughness={0.42} metalness={0} />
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
      {/* Treppe: frei auskragende Eichenstufen an der Wand, Glaswange zur Raumseite */}
      {steps.map((i) => {
        const z = stair.zb + (i + 0.5) * TREAD
        const y = (i + 1) * rise
        return (
          <group key={i}>
            {/* einzelne Eichenstufe mit Schattenfuge zur nächsten, leicht wechselnder Farbton, dunkle Vorderkante */}
            <mesh position={[(stair.x0 + stair.x1) / 2, y - 0.04, z - 0.006]} castShadow receiveShadow>
              <boxGeometry args={[STAIR_W, 0.08, TREAD - 0.022]} />
              <meshStandardMaterial color={TREAD_TONES[i % TREAD_TONES.length]} roughness={0.55} />
            </mesh>
            <mesh position={[(stair.x0 + stair.x1) / 2, y - 0.04, z + TREAD / 2 - 0.018]}>
              <boxGeometry args={[STAIR_W + 0.002, 0.082, 0.006]} />
              <meshStandardMaterial color="#4a3020" roughness={0.6} />
            </mesh>
            <mesh position={[(stair.x0 + stair.x1) / 2, y - 0.075, z + TREAD / 2 - 0.03]}>
              <boxGeometry args={[STAIR_W - 0.1, 0.008, 0.01]} />
              <meshStandardMaterial color="#ffd9a8" emissive="#ffc98a" emissiveIntensity={2.5} toneMapped={false} />
            </mesh>
          </group>
        )
      })}
      {/* Glaswange und Handlauf entlang der Treppe */}
      {(() => {
        const len = Math.hypot(stair.zt - stair.zb, GAL_Y)
        const ang = Math.atan2(GAL_Y, stair.zt - stair.zb)
        const mid: [number, number, number] = [stair.x1 + 0.02, GAL_Y / 2 + 0.55, (stair.zb + stair.zt) / 2]
        return (
          <group position={mid} rotation={[-ang, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.016, 0.95, len]} />
              <meshPhysicalMaterial color="#c8d8e0" transparent opacity={0.16} roughness={0.04} depthWrite={false} />
            </mesh>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[0.06, 0.045, len]} />
              <meshStandardMaterial color="#141415" metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        )
      })()}
    </group>
  )
}
