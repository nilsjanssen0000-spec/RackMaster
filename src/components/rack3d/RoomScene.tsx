import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { RoomSettings } from '../../store/useRackStore'
import type { RackModelProps } from './RackModel'
import { RackModel } from './RackModel'
import { rackDimensions } from './geometry'
import { PlantWall, USM_DEPTH, USM_ELEMENT_W, UsmSideboard } from './StudioFurniture'

/*
 * Modelliertes Studio (Maße in Metern), angelehnt an Nils' Vorlage: dunkle Holzlamellen, rote
 * LED-Deckenkante, Traversen mit Moving Heads, Pflanzenbild an der Stirnwand, Arbeitsplätze mit
 * Monitoren, Lounge-Sessel, glänzender Boden und eine Glasfront zum Garten.
 *
 * Die Stirnwand steht bei z = ND (Nischentiefe) und zeigt nach +z. Links und rechts vom Pflanzenbild
 * sind zwei Wandnischen bis z = 0; in einer davon steht bzw. hängt der Schrank.
 * Die linke Wand (x = X0) trägt die Holzlamellen, rechts (x = X1) ist die Glasfront zum Garten.
 */
const ROOM_H = 6.4
const X0 = -10
const X1 = 10
const ROOM_LEN = 16

const WALL = '#d8d0c6'
const SLAT = '#2a211b'
const WALNUT = '#3b2a20'
const RED = '#ff2a3a'
const WARM = '#ffb066'
const CEIL = '#221e1b'
/** Höhe der Traversen (abgehängt von der hohen Hallendecke) */
const TRUSS_Y = 4.4
/** Augenhöhe im Laufmodus */
export const EYE_H = 1.65

/** deterministischer Zufall, damit Pflanzen und Garten bei jedem Rendern gleich aussehen */
function seeded(seed: number) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Abendhimmel für die Kuppel über dem Garten */
function useSkyTexture() {
  return useMemo(() => canvasTex(512, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, '#060b1c')
    sky.addColorStop(0.3, '#121c3e')
    sky.addColorStop(0.44, '#36365f')
    sky.addColorStop(0.5, '#a5607a')
    sky.addColorStop(0.53, '#e39367')
    sky.addColorStop(0.56, '#2a2a30')
    sky.addColorStop(1, '#0c0d0e')
    g.fillStyle = sky
    g.fillRect(0, 0, 512, 512)
    const rnd = seeded(11)
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`
      g.fillRect(rnd() * 512, rnd() * 200, 1, 1)
    }
  }), [])
}

/** Pflanzenbild (Moos und Blüten) für die Stirnwand */
function usePlantArtTexture() {
  return useMemo(() => canvasTex(1024, 560, (g) => {
    g.fillStyle = '#16301a'
    g.fillRect(0, 0, 1024, 560)
    const rnd = seeded(77)
    const greens = ['#1f5a2a', '#2f7a33', '#4f9a3a', '#7fbf4a', '#215c3d', '#3f8f5f', '#9ccf5a']
    for (let i = 0; i < 900; i++) {
      g.save()
      g.translate(rnd() * 1024, rnd() * 560)
      g.rotate(rnd() * Math.PI)
      g.fillStyle = greens[Math.floor(rnd() * greens.length)]
      g.beginPath()
      g.ellipse(0, 0, 8 + rnd() * 34, 3 + rnd() * 10, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
    const blooms = ['#e0245e', '#ff6a1a', '#ffc23f', '#8e44ad', '#c2185b', '#ff3d7f', '#b34dff', '#ff8c42']
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 1024
      const y = rnd() * 560
      const r = 14 + rnd() * 30
      const col = blooms[Math.floor(rnd() * blooms.length)]
      const petals = 6 + Math.floor(rnd() * 6)
      for (let k = 0; k < petals; k++) {
        const a = (k / petals) * Math.PI * 2
        g.fillStyle = col
        g.beginPath()
        g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.22, a, 0, Math.PI * 2)
        g.fill()
      }
      g.fillStyle = '#ffe08a'
      g.beginPath()
      g.arc(x, y, r * 0.18, 0, Math.PI * 2)
      g.fill()
    }
    const vig = g.createRadialGradient(512, 280, 200, 512, 280, 620)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(0,0,0,.35)')
    g.fillStyle = vig
    g.fillRect(0, 0, 1024, 560)
  }), [])
}

/** Bildschirminhalte: Farbverlauf, Code-Editor, Diagramm */
function useScreenTextures() {
  return useMemo(() => {
    const wave = canvasTex(512, 300, (g) => {
      const bg = g.createLinearGradient(0, 0, 512, 300)
      bg.addColorStop(0, '#1b1446'); bg.addColorStop(0.5, '#6b2fa8'); bg.addColorStop(1, '#ff7a4d')
      g.fillStyle = bg; g.fillRect(0, 0, 512, 300)
      for (let k = 0; k < 5; k++) {
        g.fillStyle = `rgba(255,${120 + k * 25},${180 - k * 20},${0.18 + k * 0.05})`
        g.beginPath(); g.moveTo(0, 300)
        for (let x = 0; x <= 512; x += 8) g.lineTo(x, 150 + k * 22 + Math.sin(x * 0.012 + k) * 40)
        g.lineTo(512, 300); g.fill()
      }
    })
    const code = canvasTex(512, 300, (g) => {
      g.fillStyle = '#14161c'; g.fillRect(0, 0, 512, 300)
      g.fillStyle = '#1d2029'; g.fillRect(0, 0, 90, 300)
      const rnd = seeded(5)
      const cols = ['#c678dd', '#61afef', '#98c379', '#e5c07b', '#e06c75', '#abb2bf']
      for (let y = 12; y < 290; y += 11) {
        let x = 100 + Math.floor(rnd() * 4) * 14
        const n = 2 + Math.floor(rnd() * 5)
        for (let k = 0; k < n; k++) {
          const w = 14 + rnd() * 60
          g.fillStyle = cols[Math.floor(rnd() * cols.length)]
          g.fillRect(x, y, w, 5)
          x += w + 6
        }
        g.fillStyle = '#3a3f4b'; g.fillRect(12, y, 40 + rnd() * 30, 4)
      }
    })
    const chart = canvasTex(512, 300, (g) => {
      g.fillStyle = '#0f1218'; g.fillRect(0, 0, 512, 300)
      g.strokeStyle = '#232a36'
      for (let y = 40; y < 300; y += 40) { g.beginPath(); g.moveTo(20, y); g.lineTo(492, y); g.stroke() }
      const line = (col: string, ph: number) => {
        g.strokeStyle = col; g.lineWidth = 3; g.beginPath()
        for (let x = 20; x <= 492; x += 6) g.lineTo(x, 170 + Math.sin(x * 0.02 + ph) * 50 + Math.sin(x * 0.07 + ph) * 15)
        g.stroke()
      }
      line('#5b7cfa', 0); line('#34c37a', 2); line('#ff7a59', 4)
    })
    return { wave, code, chart }
  }, [])
}

/** Eichendielen, rustikal, graubraun (lange Dielen in z-Richtung); eine Kachel = 4 × 4 m */
function useOakFloorTexture(size: [number, number]) {
  return useMemo(() => {
    const N = 2048
    const tex = canvasTex(N, N, (g) => {
      const rnd = seeded(2024)
      const cols = 20 // Dielenbreite 20 cm
      const pw = N / cols
      const tones = ['#55504a', '#4b4641', '#5d5650', '#433e3a', '#5a534b', '#504a44', '#635b53']
      for (let c = 0; c < cols; c++) {
        let y = -rnd() * N * 0.5
        while (y < N) {
          const len = N * (0.42 + rnd() * 0.25)
          const x = c * pw
          g.fillStyle = tones[Math.floor(rnd() * tones.length)]
          g.fillRect(x, y, pw, len)
          // Maserung: feine, leicht wellige Längslinien
          for (let k = 0; k < 26; k++) {
            const gx = x + rnd() * pw
            const dark = rnd() > 0.45
            g.strokeStyle = dark ? `rgba(30,22,16,${0.12 + rnd() * 0.25})` : `rgba(190,170,150,${0.05 + rnd() * 0.1})`
            g.lineWidth = 0.6 + rnd() * 1.6
            g.beginPath()
            g.moveTo(gx, y)
            const ph = rnd() * 6
            for (let t = 0; t <= len; t += 24) g.lineTo(gx + Math.sin(t * 0.01 + ph) * 3 + Math.sin(t * 0.045 + ph) * 1.2, y + t)
            g.stroke()
          }
          // Äste und Risse (rustikal)
          if (rnd() > 0.55) {
            const kx = x + pw * (0.25 + rnd() * 0.5)
            const ky = y + len * rnd()
            g.fillStyle = 'rgba(28,20,14,.7)'
            g.beginPath(); g.ellipse(kx, ky, 3 + rnd() * 5, 7 + rnd() * 12, 0, 0, Math.PI * 2); g.fill()
            g.strokeStyle = 'rgba(28,20,14,.35)'; g.lineWidth = 1
            for (let r = 1; r < 4; r++) { g.beginPath(); g.ellipse(kx, ky, (3 + r * 4), (9 + r * 9), 0, 0, Math.PI * 2); g.stroke() }
          }
          if (rnd() > 0.7) { g.fillStyle = 'rgba(25,18,12,.5)'; g.fillRect(x + rnd() * pw, y + rnd() * len, 1.5, 40 + rnd() * 120) }
          // Fugen
          g.fillStyle = 'rgba(20,14,10,.85)'
          g.fillRect(x, y, pw, 2)
          g.fillRect(x, y, 2, len)
          y += len
        }
      }
    })
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(size[0] / 4, size[1] / 4)
    return tex
  }, [size])
}

/** leicht strukturierter Putz */
function useNoiseTexture(base: string, amount: number, repeat: number) {
  return useMemo(() => {
    const tex = canvasTex(256, 256, (g) => {
      g.fillStyle = base
      g.fillRect(0, 0, 256, 256)
      const rnd = seeded(7)
      for (let i = 0; i < 9000; i++) {
        const v = Math.floor(rnd() * 255)
        g.fillStyle = `rgba(${v},${v},${v},${amount})`
        g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2)
      }
    })
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat, repeat)
    return tex
  }, [base, amount, repeat])
}

/** Leuchtstreifen (LED) */
function Strip({ position, size, color = WARM, intensity = 3 }: { position: [number, number, number]; size: [number, number, number]; color?: string; intensity?: number }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} />
    </mesh>
  )
}

function Box({ position, size, color, roughness = 0.6, metalness = 0, rotation, shadow = true }: { position: [number, number, number]; size: [number, number, number]; color: string; roughness?: number; metalness?: number; rotation?: [number, number, number]; shadow?: boolean }) {
  return (
    <mesh position={position} rotation={rotation} castShadow={shadow} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </mesh>
  )
}

/** Topfpflanze mit breiten Blättern */
function Plant({ position, height = 1.3, pot = '#3a3734', leaves = 11, seed = 1, scale = 1 }: { position: [number, number, number]; height?: number; pot?: string; leaves?: number; seed?: number; scale?: number }) {
  const items = useMemo(() => {
    const rnd = seeded(seed * 9973)
    return Array.from({ length: leaves }, (_, i) => {
      const a = (i / leaves) * Math.PI * 2 + rnd() * 0.6
      return { a, tilt: 0.35 + rnd() * 0.55, h: height * (0.55 + rnd() * 0.45), len: 0.28 + rnd() * 0.18, c: rnd() > 0.5 ? '#3f6b2e' : '#557f36' }
    })
  }, [height, leaves, seed])
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.17, 0.5, 32]} />
        <meshStandardMaterial color={pot} roughness={0.5} metalness={0.2} />
      </mesh>
      {items.map((l, i) => (
        <group key={i} position={[0, 0.45, 0]} rotation={[0, l.a, 0]}>
          <mesh position={[0, l.h / 2, 0]} rotation={[l.tilt * 0.35, 0, 0]}>
            <cylinderGeometry args={[0.008, 0.012, l.h, 6]} />
            <meshStandardMaterial color="#4d6b34" />
          </mesh>
          <mesh position={[0, l.h, l.h * 0.17]} rotation={[l.tilt, 0, 0]} scale={[0.12, 0.012, l.len]} castShadow>
            <sphereGeometry args={[1, 16, 8]} />
            <meshStandardMaterial color={l.c} roughness={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Hängepflanze für Regale */
function Hanging({ position }: { position: [number, number, number] }) {
  const leaves = useMemo(() => {
    const rnd = seeded(position[2] * 1000 + 3)
    return Array.from({ length: 26 }, () => [(rnd() - 0.5) * 0.35, -rnd() * 0.55, (rnd() - 0.5) * 0.2] as [number, number, number])
  }, [position])
  return (
    <group position={position}>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.09, 0.07, 0.14, 20]} />
        <meshStandardMaterial color="#2c2926" />
      </mesh>
      {leaves.map((p, i) => (
        <mesh key={i} position={p} scale={[0.06, 0.03, 0.05]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color={i % 2 ? '#4f8a35' : '#3e6e2a'} />
        </mesh>
      ))}
    </group>
  )
}

/** Monitor auf Standfuß, Bildschirm zeigt nach +z der Gruppe */
function Monitor({ position, rotation = 0, screen, w = 0.62, h = 0.36, stand = true }: { position: [number, number, number]; rotation?: number; screen: THREE.Texture; w?: number; h?: number; stand?: boolean }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {stand ? (
        <>
          <Box position={[0, 0.006, -0.04]} size={[0.22, 0.012, 0.16]} color="#2b2d31" metalness={0.6} roughness={0.35} />
          <Box position={[0, 0.16, -0.08]} size={[0.04, 0.3, 0.02]} color="#2b2d31" metalness={0.6} roughness={0.35} />
        </>
      ) : (
        // VESA-Platte für den Monitorarm
        <Box position={[0, 0.17 + h / 2, -0.08]} size={[0.12, 0.12, 0.015]} color="#2b2d31" metalness={0.6} roughness={0.35} />
      )}
      <Box position={[0, 0.17 + h / 2, -0.06]} size={[w + 0.02, h + 0.02, 0.025]} color="#111214" roughness={0.4} />
      <mesh position={[0, 0.17 + h / 2, -0.046]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={screen} emissiveMap={screen} emissive="#ffffff" emissiveIntensity={0.9} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Bürostuhl mit Netzrücken und Fünfsternfuß; Sitzfläche zeigt nach +z */
function Chair({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {Array.from({ length: 5 }, (_, i) => (
        <group key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]}>
          <Box position={[0.16, 0.06, 0]} size={[0.32, 0.03, 0.04]} color="#1b1c1f" metalness={0.5} roughness={0.4} />
          <mesh position={[0.31, 0.03, 0]}>
            <sphereGeometry args={[0.03, 10, 8]} />
            <meshStandardMaterial color="#111" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.4, 12]} />
        <meshStandardMaterial color="#9aa1ab" metalness={0.9} roughness={0.2} />
      </mesh>
      <RoundedBox args={[0.52, 0.08, 0.5]} radius={0.03} position={[0, 0.5, 0]} castShadow>
        <meshStandardMaterial color="#1e1f22" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.48, 0.62, 0.05]} radius={0.03} position={[0, 0.9, -0.26]} rotation={[-0.12, 0, 0]} castShadow>
        <meshStandardMaterial color="#2a2c30" roughness={0.9} />
      </RoundedBox>
      <Box position={[0, 1.27, -0.3]} size={[0.3, 0.12, 0.05]} color="#1e1f22" />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box position={[s * 0.27, 0.64, 0]} size={[0.03, 0.2, 0.03]} color="#1b1c1f" />
          <Box position={[s * 0.27, 0.75, 0.02]} size={[0.07, 0.03, 0.26]} color="#1b1c1f" />
        </group>
      ))}
    </group>
  )
}

/** Schreibtisch mit Schubladencontainern, LED-Unterleuchte und Arbeitsplatz; Vorderseite nach +z */
function Desk({ position, rotation = 0, screens, seed = 1, width = 2.6 }: { position: [number, number, number]; rotation?: number; screens: THREE.Texture[]; seed?: number; width?: number }) {
  const top = 0.76
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Box position={[0, top - 0.025, 0]} size={[width, 0.05, 0.8]} color={WALNUT} roughness={0.45} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box position={[s * (width / 2 - 0.3), (top - 0.05) / 2 + 0.04, 0]} size={[0.56, top - 0.13, 0.74]} color="#1f1b18" roughness={0.5} />
          {[0.18, 0.4, 0.6].map((y) => <Box key={y} position={[s * (width / 2 - 0.3), y, 0.372]} size={[0.5, 0.005, 0.005]} color="#5a4a3d" />)}
          <Strip position={[s * (width / 2 - 0.3), 0.025, 0.36]} size={[0.56, 0.01, 0.01]} intensity={2.5} />
        </group>
      ))}
      <Strip position={[0, top - 0.055, 0.39]} size={[width - 0.04, 0.008, 0.008]} intensity={2.2} />
      {/* zentrale Tisch-Monitorhalterung: Klemme, Säule, Querträger und je ein Arm pro Monitor */}
      {(() => {
        const n = screens.length
        const span = (n - 1) * 0.66
        const armY = top + 0.38
        return (
          <group>
            <Box position={[0, top + 0.02, -0.34]} size={[0.1, 0.04, 0.12]} color="#1c1d20" metalness={0.6} roughness={0.35} />
            <Box position={[0, top - 0.06, -0.38]} size={[0.08, 0.12, 0.03]} color="#1c1d20" metalness={0.6} roughness={0.35} />
            <mesh position={[0, top + 0.27, -0.34]}>
              <cylinderGeometry args={[0.022, 0.022, 0.5, 16]} />
              <meshStandardMaterial color="#2b2d31" metalness={0.75} roughness={0.3} />
            </mesh>
            <Box position={[0, armY, -0.32]} size={[Math.max(0.1, span + 0.06), 0.035, 0.035]} color="#2b2d31" metalness={0.75} roughness={0.3} />
            {screens.map((_, i) => {
              const x = (i - (n - 1) / 2) * 0.66
              return <Box key={i} position={[x, armY, -0.25]} size={[0.04, 0.03, 0.12]} color="#2b2d31" metalness={0.75} roughness={0.3} />
            })}
          </group>
        )
      })()}
      {screens.map((t, i) => {
        const n = screens.length
        const x = (i - (n - 1) / 2) * 0.66
        return <Monitor key={i} position={[x, top + 0.21, -0.12]} rotation={-x * 0.25} screen={t} stand={false} />
      })}
      {/* Tastatur, Maus, Lautsprecher, Laptop */}
      <Box position={[0, top + 0.01, 0.17]} size={[0.44, 0.02, 0.14]} color="#d9dadc" roughness={0.6} />
      <Box position={[0.33, top + 0.012, 0.18]} size={[0.06, 0.024, 0.1]} color="#d9dadc" />
      {[-1, 1].map((s) => <Box key={s} position={[s * (screens.length * 0.33 + 0.12), top + 0.15, -0.15]} size={[0.14, 0.3, 0.18]} color="#151617" />)}
      <group position={[width / 2 - 0.32, top, 0.14]} rotation={[0, -0.3, 0]}>
        <Box position={[0, 0.008, 0]} size={[0.32, 0.015, 0.22]} color="#b9bcc1" metalness={0.7} roughness={0.3} />
        <mesh position={[0, 0.11, -0.11]} rotation={[-0.25, 0, 0]}>
          <planeGeometry args={[0.31, 0.2]} />
          <meshStandardMaterial map={screens[seed % screens.length]} emissiveMap={screens[seed % screens.length]} emissive="#fff" emissiveIntensity={0.8} toneMapped={false} />
        </mesh>
      </group>
      <Chair position={[0.1, 0, 0.75]} rotation={Math.PI + 0.25} />
    </group>
  )
}

/** Lounge-Sessel mit Hocker, runder Teppich, Beistelltisch mit Leuchte, Bogenleuchte */
function Lounge({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.006, 0]} receiveShadow>
        <cylinderGeometry args={[1.35, 1.35, 0.012, 64]} />
        <meshStandardMaterial color="#d8d0c4" roughness={1} />
      </mesh>
      <group position={[-0.2, 0, -0.1]} rotation={[0, 0.5, 0]}>
        <Box position={[0, 0.17, 0]} size={[0.1, 0.25, 0.1]} color="#1a1a1a" metalness={0.7} roughness={0.3} />
        <RoundedBox args={[0.84, 0.16, 0.76]} radius={0.06} position={[0, 0.38, 0]} castShadow>
          <meshStandardMaterial color="#141414" roughness={0.35} />
        </RoundedBox>
        <RoundedBox args={[0.84, 0.72, 0.14]} radius={0.06} position={[0, 0.72, -0.38]} rotation={[-0.3, 0, 0]} castShadow>
          <meshStandardMaterial color="#141414" roughness={0.35} />
        </RoundedBox>
        {[-1, 1].map((s) => (
          <RoundedBox key={s} args={[0.12, 0.08, 0.6]} radius={0.03} position={[s * 0.44, 0.55, -0.02]}>
            <meshStandardMaterial color="#141414" roughness={0.35} />
          </RoundedBox>
        ))}
        <group position={[0.05, 0, 0.78]}>
          <Box position={[0, 0.12, 0]} size={[0.08, 0.2, 0.08]} color="#1a1a1a" metalness={0.7} roughness={0.3} />
          <RoundedBox args={[0.6, 0.16, 0.46]} radius={0.06} position={[0, 0.3, 0]} castShadow>
            <meshStandardMaterial color="#141414" roughness={0.35} />
          </RoundedBox>
        </group>
      </group>
      <group position={[-1.0, 0, -0.55]}>
        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.56, 12]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        <mesh position={[0, 0.57, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.03, 32]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.66, 0]}>
          <sphereGeometry args={[0.07, 20, 14]} />
          <meshStandardMaterial color="#fff1d6" emissive={WARM} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.75, 0]} intensity={0.8} distance={2.4} color={WARM} />
      </group>
      {/* Bogenleuchte */}
      <group position={[-1.1, 0, -1.0]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.04, 24]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[0, 0.95, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 1.9, 8]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[0.45, 1.9, 0.45]} rotation={[0, -Math.PI / 4, Math.PI / 2.4]}>
          <cylinderGeometry args={[0.012, 0.012, 1.3, 8]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[0.75, 1.62, 0.75]}>
          <coneGeometry args={[0.2, 0.2, 32, 1, true]} />
          <meshStandardMaterial color="#141414" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.75, 1.55, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.17, 24]} />
          <meshStandardMaterial color="#fff1d6" emissive={WARM} emissiveIntensity={2} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <pointLight position={[0.75, 1.4, 0.75]} intensity={1.2} distance={3} color={WARM} />
      </group>
      <Plant position={[-1.35, 0, 0.6]} height={1.4} seed={21} />
    </group>
  )
}

/** Traverse an der Decke mit Moving Heads */
function Truss({ x, z0, z1, heads }: { x: number; z0: number; z1: number; heads: number }) {
  const y = TRUSS_Y
  const len = z1 - z0
  return (
    <group>
      {[z0 + 0.3, (z0 + z1) / 2, z1 - 0.3].map((z) => <Box shadow={false} key={z} position={[x, (ROOM_H + y) / 2, z]} size={[0.03, ROOM_H - y, 0.03]} color="#111" metalness={0.8} roughness={0.3} />)}
      {[-0.05, 0.05].map((dx) => [-0.05, 0.05].map((dy) => (
        <mesh key={`${dx}${dy}`} position={[x + dx, y + dy, (z0 + z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, len, 8]} />
          <meshStandardMaterial color="#0f0f10" metalness={0.8} roughness={0.35} />
        </mesh>
      )))}
      {Array.from({ length: Math.floor(len / 0.25) }, (_, i) => (
        <Box shadow={false} key={i} position={[x, y, z0 + 0.12 + i * 0.25]} size={[0.11, 0.012, 0.012]} color="#0f0f10" rotation={[0, 0, i % 2 ? 0.8 : -0.8]} />
      ))}
      {Array.from({ length: heads }, (_, i) => {
        const z = z0 + 0.5 + (i * (len - 1)) / Math.max(1, heads - 1)
        const tilt = 0.5 + (i % 3) * 0.2
        return (
          <group key={i} position={[x, y - 0.08, z]}>
            <Box shadow={false} position={[0, 0, 0]} size={[0.18, 0.07, 0.14]} color="#121212" />
            <Box shadow={false} position={[-0.1, -0.12, 0]} size={[0.025, 0.2, 0.05]} color="#121212" />
            <Box shadow={false} position={[0.1, -0.12, 0]} size={[0.025, 0.2, 0.05]} color="#121212" />
            <group position={[0, -0.2, 0]} rotation={[tilt, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.075, 0.09, 0.2, 20]} />
                <meshStandardMaterial color="#151515" roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.101, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.06, 20]} />
                <meshStandardMaterial color={i % 2 ? RED : '#ffe2c4'} emissive={i % 2 ? RED : '#ffe2c4'} emissiveIntensity={3} toneMapped={false} side={THREE.DoubleSide} />
              </mesh>
            </group>
          </group>
        )
      })}
    </group>
  )
}

/** Laubbaum im Garten */
function GardenTree({ position, scale = 1, seed = 1 }: { position: [number, number, number]; scale?: number; seed?: number }) {
  const crowns = useMemo(() => {
    const rnd = seeded(seed * 131)
    return Array.from({ length: 14 }, () => ({
      p: [(rnd() - 0.5) * 2.2, 2.6 + rnd() * 1.6, (rnd() - 0.5) * 2.2] as [number, number, number],
      r: 0.55 + rnd() * 0.45,
    }))
  }, [seed])
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.1, 0.18, 2.8, 10]} />
        <meshStandardMaterial color="#3a2c22" roughness={0.9} />
      </mesh>
      {crowns.map((c, i) => (
        <mesh key={i} position={c.p}>
          <icosahedronGeometry args={[c.r, 1]} />
          <meshStandardMaterial color={i % 3 ? '#2e4f27' : '#3b6330'} roughness={0.9} flatShading />
        </mesh>
      ))}
      {/* Bodenstrahler */}
      <mesh position={[0.35, 0.03, 0.35]}>
        <cylinderGeometry args={[0.06, 0.06, 0.05, 12]} />
        <meshStandardMaterial color="#fff2d6" emissive={WARM} emissiveIntensity={3} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Luxuriöser Garten hinter der Glasfront: Terrasse, Pool, Hecken, Bäume, Wegleuchten, Abendhimmel */
function Garden({ z0, z1 }: { z0: number; z1: number }) {
  const sky = useSkyTexture()
  const lawn = useNoiseTexture('#2c4a24', 0.08, 30)
  const zc = (z0 + z1) / 2
  const trees: { p: [number, number, number]; s: number }[] = [
    { p: [X1 + 13, 0, z0 - 2], s: 1.2 }, { p: [X1 + 16, 0, zc], s: 1.4 }, { p: [X1 + 12, 0, z1 + 3], s: 1.1 },
    { p: [X1 + 21, 0, z0 + 2], s: 1.6 }, { p: [X1 + 22, 0, z1 + 1], s: 1.5 }, { p: [X1 + 8, 0, z1 + 6], s: 1 },
    { p: [X1 + 7.5, 0, z0 - 6], s: 1.1 },
  ]
  const pathLights = Array.from({ length: 7 }, (_, i) => z0 - 1 + i * ((z1 - z0 + 2) / 6))
  return (
    <group>
      <mesh>
        <sphereGeometry args={[70, 32, 16]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[X1 + 30, -0.02, zc]} receiveShadow>
        <planeGeometry args={[60, 80]} />
        <meshStandardMaterial map={lawn} roughness={1} />
      </mesh>
      {/* Terrasse aus Naturstein */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[X1 + 2.2, 0.0, zc]}>
        <planeGeometry args={[4.2, z1 - z0 + 4]} />
        <meshStandardMaterial color="#8f877c" roughness={0.8} />
      </mesh>
      {/* Pool mit Unterwasserlicht */}
      <group position={[X1 + 7.5, 0, zc]}>
        <Box position={[0, 0.06, 0]} size={[4.4, 0.12, 9.4]} color="#d8d2c6" roughness={0.7} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.125, 0]}>
          <planeGeometry args={[3.8, 8.8]} />
          <meshStandardMaterial color="#1fb3d1" emissive="#0b8fb8" emissiveIntensity={1.4} roughness={0.1} metalness={0.2} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.6, 0]} intensity={2.5} distance={7} color="#36c4e8" />
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 3.1, 0, 0]}>
            {[-2.5, 0, 2.5].map((z) => (
              <group key={z} position={[0, 0, z]}>
                <Box position={[0, 0.2, 0]} size={[0.7, 0.18, 1.8]} color="#e9e4da" />
                <Box position={[0, 0.42, -0.7]} size={[0.7, 0.4, 0.12]} color="#e9e4da" rotation={[-0.5, 0, 0]} />
              </group>
            ))}
          </group>
        ))}
      </group>
      {/* Hecken */}
      {[z0 - 7, z1 + 7].map((z) => (
        <RoundedBox key={z} args={[22, 1.6, 0.9]} radius={0.3} position={[X1 + 12, 0.8, z]}>
          <meshStandardMaterial color="#1f3b1c" roughness={1} />
        </RoundedBox>
      ))}
      <RoundedBox args={[0.9, 1.8, z1 - z0 + 15]} radius={0.3} position={[X1 + 25, 0.9, zc]}>
        <meshStandardMaterial color="#1f3b1c" roughness={1} />
      </RoundedBox>
      {/* Kugelbuchs und Gräser */}
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[X1 + 4.6, 0.35, z0 - 2 + i * ((z1 - z0 + 4) / 9)]}>
          <sphereGeometry args={[0.38, 16, 12]} />
          <meshStandardMaterial color="#2f5a2a" roughness={1} />
        </mesh>
      ))}
      {trees.map((t, i) => <GardenTree key={i} position={t.p} scale={t.s} seed={i + 1} />)}
      {pathLights.map((z, i) => (
        <group key={i} position={[X1 + 4.6, 0, z + 0.55]}>
          <Box position={[0, 0.3, 0]} size={[0.08, 0.6, 0.08]} color="#1a1a1a" />
          <Strip position={[0, 0.55, 0]} size={[0.09, 0.08, 0.09]} intensity={3} />
        </group>
      ))}
      <pointLight position={[X1 + 4.5, 1.2, zc]} intensity={1.6} distance={9} color={WARM} />
      <pointLight position={[X1 + 16, 2, zc]} intensity={3} distance={14} color="#ffcf9a" />
    </group>
  )
}

/** Spotlicht mit Zielpunkt (das Ziel muss in der Szene hängen, sonst zeigt es auf den Ursprung) */
function Spot({ position, target, angle, intensity, distance, color }: { position: [number, number, number]; target: [number, number, number]; angle: number; intensity: number; distance: number; color: string }) {
  const obj = useMemo(() => new THREE.Object3D(), [])
  return (
    <>
      <primitive object={obj} position={target} />
      <spotLight position={position} angle={angle} penumbra={0.65} intensity={intensity} distance={distance} color={color} target={obj} />
    </>
  )
}

/** Wandnische; slots = Mittelpunkte der Stellplätze (x) für gleich große Schränke */
interface Niche { x: number; w: number; h: number; slots: number[]; slotW: number }

/** Pflanzenwand und Sideboard mittig zwischen den Nischen */
const PLANT_W = 2.8
const PLANT_H = 1.8
const PLANT_Y = 1.98
const SIDEBOARD_W = 3 * USM_ELEMENT_W
/** Innenkante der Nischen (Abstand von der Mitte) */
const NICHE_INNER = PLANT_W / 2 + 0.5
/** Stellplätze je Nische */
export const NICHE_SLOTS = 5

interface DeskPlace { pos: [number, number, number]; rot: number; width: number }

/** Möblierung abhängig von der Nischentiefe (auch für die Kollision im Laufmodus) */
function studioLayout(nd: number) {
  const zFront = nd + ROOM_LEN
  const desks: DeskPlace[] = [
    { pos: [X0 + 0.55, 0, nd + 3.2], rot: Math.PI / 2, width: 2.8 },
    { pos: [X1 - 0.9, 0, nd + 3.0], rot: -Math.PI / 2, width: 2.4 },
    // zusätzlicher Arbeitsplatz an der bisher leeren Rückseite
    { pos: [-3.2, 0, zFront - 0.55], rot: Math.PI, width: 3.0 },
  ]
  const lounge = { pos: [X1 - 3.0, 0, nd + 10.5] as [number, number, number], rot: -0.5 }
  return { zFront, desks, lounge }
}

/** Hindernisse als achsparallele Rechtecke in der Ebene: [xMin, xMax, zMin, zMax] */
export type Rect2 = [number, number, number, number]
function studioObstacles(nd: number): Rect2[] {
  const { desks, lounge } = studioLayout(nd)
  const out: Rect2[] = desks.map((d) => {
    // Tisch (Breite × 0,8 m) plus Stuhl davor (bis 1,1 m)
    const pts = [[-d.width / 2, -0.4], [d.width / 2, -0.4], [-d.width / 2, 1.1], [d.width / 2, 1.1]].map(([x, z]) => [
      d.pos[0] + x * Math.cos(d.rot) + z * Math.sin(d.rot),
      d.pos[2] - x * Math.sin(d.rot) + z * Math.cos(d.rot),
    ])
    return [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]
  })
  out.push([lounge.pos[0] - 1.1, lounge.pos[0] + 0.9, lounge.pos[2] - 1.2, lounge.pos[2] + 0.9])
  out.push([-SIDEBOARD_W / 2 - 0.02, SIDEBOARD_W / 2 + 0.02, nd, nd + USM_DEPTH + 0.06])
  return out
}

function Studio({ nd, niches, onOpenStorage, storageCount }: { nd: number; niches: Niche[]; onOpenStorage?: () => void; storageCount: number }) {
  const layout = studioLayout(nd)
  const floorSize = useMemo(() => [X1 - X0, nd + ROOM_LEN] as [number, number], [nd])
  const oak = useOakFloorTexture(floorSize)
  const art = usePlantArtTexture()
  const screens = useScreenTextures()
  const wallTex = useNoiseTexture(WALL, 0.025, 4)
  const zFront = layout.zFront
  const zMid = (nd + zFront) / 2
  // Stirnwand: Segmente zwischen den Nischen, Stürze über den Nischen
  const sorted = [...niches].sort((a, b) => a.x - b.x)
  const segs: [number, number][] = []
  let x = X0
  for (const n of sorted) {
    segs.push([x, n.x - n.w / 2])
    x = n.x + n.w / 2
  }
  segs.push([x, X1])
  const slatXs = Array.from({ length: Math.floor(ROOM_LEN / 0.1) }, (_, i) => nd + 0.05 + i * 0.1)
  const downlights: [number, number][] = []
  for (let dx = X0 + 1.5; dx < X1 - 0.6; dx += 2.5) for (let dz = nd + 1.5; dz < zFront - 0.5; dz += 2.5) downlights.push([dx, dz])
  return (
    <group>
      {/* Eichendielen, rustikal, matt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (zFront) / 2]} receiveShadow>
        <planeGeometry args={[X1 - X0, zFront]} />
        <meshStandardMaterial map={oak} roughness={0.92} metalness={0} />
      </mesh>
      {/* Decke mit Downlights und roter LED-Kante */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, ROOM_H, zFront / 2]}>
        <planeGeometry args={[X1 - X0, zFront]} />
        <meshStandardMaterial color={CEIL} roughness={0.9} />
      </mesh>
      {downlights.map(([dx, dz], i) => (
        <mesh key={i} position={[dx, ROOM_H - 0.005, dz]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.06, 20]} />
          <meshStandardMaterial color="#fff6e8" emissive="#fff1dc" emissiveIntensity={4} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* Lichtkegel einiger Downlights auf dem Boden */}
      {[[-3.5, nd + 3.5], [3.5, nd + 3.5], [-3.5, nd + 8.5], [3.5, nd + 8.5], [X0 + 1.6, nd + 3.2], [X1 - 1.6, nd + 3], [-3.2, zFront - 1.5], [3.5, nd + 13], [X1 - 3, nd + 10.5]].map(([dx, dz], i) => (
        <Spot key={i} position={[dx, ROOM_H - 0.05, dz]} target={[dx, 0, dz]} angle={0.32} intensity={40} distance={9} color="#ffe4c4" />
      ))}
      {/* abgehängte Deckenkante an Stirn- und Lamellenwand, darunter rote LED */}
      <Box position={[0, ROOM_H - 0.12, nd + 0.3]} size={[X1 - X0, 0.24, 0.6]} color={CEIL} />
      <Strip position={[0, ROOM_H - 0.245, nd + 0.6]} size={[X1 - X0, 0.012, 0.012]} color={RED} intensity={5} />
      <Box position={[X0 + 0.45, ROOM_H - 0.12, zMid]} size={[0.9, 0.24, ROOM_LEN]} color={CEIL} />
      <Strip position={[X0 + 0.9, ROOM_H - 0.245, zMid]} size={[0.012, 0.012, ROOM_LEN]} color={RED} intensity={5} />
      <pointLight position={[0, ROOM_H - 0.4, nd + 0.8]} intensity={1.1} distance={4} color={RED} />
      <pointLight position={[X0 + 1.2, ROOM_H - 0.4, zMid]} intensity={1.1} distance={4} color={RED} />

      {/* Stirnwand */}
      {segs.map(([a, b], i) => b - a > 0.01 && (
        <mesh key={i} position={[(a + b) / 2, ROOM_H / 2, nd / 2]} receiveShadow castShadow>
          <boxGeometry args={[b - a, ROOM_H, nd]} />
          <meshStandardMaterial map={wallTex} roughness={0.85} />
        </mesh>
      ))}
      {/* umlaufende Lichtfuge in 3,4 m Höhe gliedert die hohe Hallenwand */}
      <Strip position={[0, 3.4, nd + 0.012]} size={[X1 - X0, 0.025, 0.01]} intensity={2.2} />
      <Strip position={[0, 3.4, nd + ROOM_LEN - 0.012]} size={[X1 - X0, 0.025, 0.01]} intensity={2.2} />
      {/* Lichtfuge unten an der Wand */}
      {segs.map(([a, b], i) => b - a > 0.01 && <Strip key={`f${i}`} position={[(a + b) / 2, 0.04, nd + 0.012]} size={[b - a, 0.02, 0.01]} intensity={3} />)}
      {sorted.map((n, i) => (
        <group key={i}>
          <mesh position={[n.x, (ROOM_H + n.h) / 2, nd / 2]}>
            <boxGeometry args={[n.w, ROOM_H - n.h, nd]} />
            <meshStandardMaterial map={wallTex} roughness={0.85} />
          </mesh>
          {/* Nischenrückwand aus dunklen Lamellen und warmes Licht */}
          <mesh position={[n.x, n.h / 2, 0.002]}>
            <planeGeometry args={[n.w, n.h]} />
            <meshStandardMaterial color="#1a1512" roughness={0.8} />
          </mesh>
          {Array.from({ length: Math.floor(n.w / 0.08) }, (_, k) => (
            <Box key={k} position={[n.x - n.w / 2 + 0.04 + k * 0.08, n.h / 2, 0.02]} size={[0.045, n.h, 0.03]} color={SLAT} roughness={0.7} />
          ))}
          <Strip position={[n.x, n.h - 0.015, nd - 0.04]} size={[n.w - 0.04, 0.012, 0.012]} intensity={4} />
          {[-1, 1].map((s) => <Strip key={s} position={[n.x + s * (n.w / 2 - 0.012), n.h / 2, nd - 0.04]} size={[0.012, n.h - 0.04, 0.012]} intensity={2.5} />)}
          {[-0.3, 0.3].map((f) => <pointLight key={f} position={[n.x + f * n.w, n.h - 0.25, nd + 0.15]} intensity={2.6} distance={3.5} color={WARM} />)}
          {/* Bodenmarken der Stellplätze */}
          {n.slots.map((sx, k) => (
            <group key={k}>
              {[-1, 1].map((sd) => <Box key={sd} position={[sx + sd * (n.slotW / 2 - 0.02), 0.003, nd / 2]} size={[0.012, 0.004, nd - 0.08]} color="#6a5a48" roughness={0.6} shadow={false} />)}
              <Box position={[sx, 0.003, nd - 0.04]} size={[n.slotW - 0.04, 0.004, 0.012]} color="#6a5a48" roughness={0.6} shadow={false} />
            </group>
          ))}
        </group>
      ))}
      {/* plastische Pflanzenwand, darunter das Sideboard (Lager-Inventar) */}
      <group position={[0, PLANT_Y, nd]}>
        <PlantWall width={PLANT_W} height={PLANT_H} />
      </group>
      <group position={[0, 0, nd]}>
        <UsmSideboard onOpen={onOpenStorage} itemCount={storageCount} />
      </group>
      <Spot position={[0, TRUSS_Y - 0.2, nd + 2.2]} target={[0, 1.6, nd]} angle={0.5} intensity={26} distance={8} color="#fff0dc" />

      {/* linke Wand: dunkle Holzlamellen mit Regalen */}
      <mesh position={[X0 - 0.01, ROOM_H / 2, zMid]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[ROOM_LEN, ROOM_H]} />
        <meshStandardMaterial color="#120e0c" roughness={0.9} />
      </mesh>
      {slatXs.map((z, i) => <Box key={i} position={[X0 + 0.03, ROOM_H / 2, z]} size={[0.05, ROOM_H, 0.055]} color={i % 7 === 3 ? '#33281f' : SLAT} roughness={0.65} />)}
      {[1.55, 2.15].map((y, k) => (
        <group key={y}>
          <Box position={[X0 + 0.22, y, nd + 2.8 + k * 0.3]} size={[0.34, 0.04, 1.6]} color={WALNUT} />
          <Strip position={[X0 + 0.3, y - 0.025, nd + 2.8 + k * 0.3]} size={[0.01, 0.006, 1.55]} intensity={3} />
          <Hanging position={[X0 + 0.22, y + 0.02, nd + 2.3 + k * 0.9]} />
          <Box position={[X0 + 0.2, y + 0.1, nd + 3.2]} size={[0.16, 0.16, 0.16]} color="#2a2522" />
        </group>
      ))}
      <Desk position={layout.desks[0].pos} rotation={layout.desks[0].rot} screens={[screens.code, screens.wave, screens.chart]} seed={1} width={layout.desks[0].width} />
      <mesh position={[X0 + 1.6, 0.006, nd + 3.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.0, 3.0]} />
        <meshStandardMaterial color="#3a3835" roughness={1} />
      </mesh>
      <Plant position={[X0 + 0.45, 0, nd + 0.6]} height={1.5} seed={3} />
      <Plant position={[X0 + 0.45, 0, nd + 5.6]} height={1.3} seed={8} />

      {/* rechts: Glasfront zum Garten */}
      {Array.from({ length: Math.floor(ROOM_LEN / 1.5) + 1 }, (_, i) => (
        <Box key={i} position={[X1, ROOM_H / 2, nd + i * 1.5]} size={[0.06, ROOM_H, 0.06]} color="#0d0d0e" metalness={0.6} roughness={0.35} />
      ))}
      <Box position={[X1, ROOM_H - 0.03, zMid]} size={[0.1, 0.06, ROOM_LEN]} color="#0d0d0e" />
      <Box position={[X1, 0.03, zMid]} size={[0.1, 0.06, ROOM_LEN]} color="#0d0d0e" />
      <mesh position={[X1, ROOM_H / 2, zMid]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[ROOM_LEN, ROOM_H]} />
        <meshPhysicalMaterial color="#9fb6c4" transparent opacity={0.08} roughness={0.02} metalness={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <Desk position={layout.desks[1].pos} rotation={layout.desks[1].rot} screens={[screens.wave, screens.code]} seed={2} width={layout.desks[1].width} />

      {/* Rückseite (bisher leer): Putzwand mit Lichtfuge, roter LED-Kante und drittem Arbeitsplatz */}
      <mesh position={[0, ROOM_H / 2, zFront + 0.01]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[X1 - X0, ROOM_H]} />
        <meshStandardMaterial map={wallTex} roughness={0.85} />
      </mesh>
      <Strip position={[0, 0.04, zFront - 0.012]} size={[X1 - X0, 0.02, 0.01]} intensity={3} />
      <Box position={[0, ROOM_H - 0.12, zFront - 0.3]} size={[X1 - X0, 0.24, 0.6]} color={CEIL} />
      <Strip position={[0, ROOM_H - 0.245, zFront - 0.6]} size={[X1 - X0, 0.012, 0.012]} color={RED} intensity={5} />
      <Desk position={layout.desks[2].pos} rotation={layout.desks[2].rot} screens={[screens.chart, screens.code, screens.wave]} seed={3} width={layout.desks[2].width} />
      <mesh position={[-3.2, 0.006, zFront - 1.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.4, 2.2]} />
        <meshStandardMaterial color="#3a3835" roughness={1} />
      </mesh>
      {[2.0, 2.7].map((y) => (
        <group key={y}>
          <Box position={[-3.2, y, zFront - 0.17]} size={[2.6, 0.04, 0.3]} color={WALNUT} />
          <Strip position={[-3.2, y - 0.025, zFront - 0.25]} size={[2.55, 0.006, 0.01]} intensity={3} />
          <mesh position={[-4.1 + (y - 2) * 2.4, y + 0.14, zFront - 0.17]}>
            <cylinderGeometry args={[0.06, 0.08, 0.24, 20]} />
            <meshStandardMaterial color="#d8d2c8" roughness={0.4} />
          </mesh>
          <Box position={[-2.4, y + 0.1, zFront - 0.17]} size={[0.3, 0.16, 0.2]} color="#2a2522" />
        </group>
      ))}
      <Plant position={[-5.2, 0, zFront - 0.5]} height={1.6} seed={12} />
      <Plant position={[-1.2, 0, zFront - 0.5]} height={1.3} seed={14} />
      <group position={[3.5, 2.0, zFront]} rotation={[0, Math.PI, 0]}>
        <Box position={[0, 0, 0.025]} size={[3.0, 1.7, 0.05]} color="#15110e" />
        <mesh position={[0, 0, 0.052]}>
          <planeGeometry args={[2.88, 1.58]} />
          <meshStandardMaterial map={art} roughness={0.9} emissiveMap={art} emissive="#ffffff" emissiveIntensity={0.18} />
        </mesh>
      </group>

      <Lounge position={layout.lounge.pos} rotation={layout.lounge.rot} />
      <Truss x={-2.2} z0={nd + 1} z1={nd + 13} heads={8} />
      <Truss x={3.2} z0={nd + 1} z1={nd + 13} heads={8} />
      <Garden z0={nd} z1={zFront} />
    </group>
  )
}

const R_BODY = 0.3

/** Begrenzung des begehbaren Raums (Innenseite der Wände) */
function roomBounds(nd: number) {
  return { x0: X0 + 0.15, x1: X1 - 0.15, z0: nd, z1: nd + ROOM_LEN }
}

/** Kamera bleibt beim Drehen/Zoomen im Raum */
function KeepInside({ nd }: { nd: number }) {
  const b = roomBounds(nd)
  useFrame((state) => {
    const p = state.camera.position
    p.x = THREE.MathUtils.clamp(p.x, b.x0 + 0.1, b.x1 - 0.1)
    p.z = THREE.MathUtils.clamp(p.z, b.z0 + 0.1, b.z1 - 0.1)
    p.y = THREE.MathUtils.clamp(p.y, 0.3, ROOM_H - 0.3)
  })
  return null
}

/** Laufmodus: WASD/Pfeiltasten laufen, Maus ziehen zum Umsehen, Shift schneller. Wände und Möbel sind Hindernisse. */
function WalkControls({ nd, obstacles }: { nd: number; obstacles: Rect2[] }) {
  const get = useThree((st) => st.get)
  const keys = useRef<Record<string, boolean>>({})
  const look = useRef({ yaw: 0, pitch: 0 })
  useEffect(() => {
    // Blickrichtung der bisherigen Kamera übernehmen, auf Augenhöhe gehen
    const { camera, gl } = get()
    const dir = new THREE.Vector3()
    camera.getWorldDirection(dir)
    look.current = { yaw: Math.atan2(-dir.x, -dir.z), pitch: 0 }
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)
    const down = (e: KeyboardEvent) => {
      if (isField(e.target)) return
      keys.current[e.code] = true
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault()
    }
    const up = (e: KeyboardEvent) => { keys.current[e.code] = false }
    const blur = () => { keys.current = {} }
    let drag: { x: number; y: number } | null = null
    const el = gl.domElement
    const pd = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY } }
    const pm = (e: PointerEvent) => {
      if (!drag) return
      look.current.yaw -= (e.clientX - drag.x) * 0.004
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - (e.clientY - drag.y) * 0.004, -1.2, 1.2)
      drag = { x: e.clientX, y: e.clientY }
    }
    const pu = () => { drag = null }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    el.addEventListener('pointerdown', pd)
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      el.removeEventListener('pointerdown', pd)
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
    }
  }, [get])

  const b = roomBounds(nd)
  const blocked = (x: number, z: number) =>
    x < b.x0 + R_BODY || x > b.x1 - R_BODY || z < b.z0 + R_BODY || z > b.z1 - R_BODY ||
    obstacles.some(([ax, bx, az, bz]) => x > ax - R_BODY && x < bx + R_BODY && z > az - R_BODY && z < bz + R_BODY)

  useFrame((state, dt) => {
    const camera = state.camera
    const k = keys.current
    const l = look.current
    // nur für Screenshot-Builds (VITE_DEBUG_CAM=1): Kamera per window.__rmCam = [x, z, yaw, pitch] setzen
    if (import.meta.env.VITE_DEBUG_CAM) {
      const w = window as unknown as { __rmCam?: number[] }
      if (w.__rmCam) { const [cx, cz, cy, cp] = w.__rmCam; camera.position.set(cx, EYE_H, cz); l.yaw = cy; l.pitch = cp ?? 0; w.__rmCam = undefined }
    }
    if (k.ArrowLeft || k.KeyQ) l.yaw += dt * 1.8
    if (k.ArrowRight || k.KeyE) l.yaw -= dt * 1.8
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0)
    const r = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)
    const p = camera.position
    if (f || r) {
      const speed = (k.ShiftLeft || k.ShiftRight ? 4.5 : 2.2) * Math.min(dt, 0.05)
      const len = Math.hypot(f, r)
      const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw)
      const dx = ((fx * f + -fz * r) / len) * speed
      const dz = ((fz * f + fx * r) / len) * speed
      // getrennt pro Achse, damit man an Hindernissen entlanggleitet
      if (!blocked(p.x + dx, p.z)) p.x += dx
      if (!blocked(p.x, p.z + dz)) p.z += dz
    }
    // aus einem Hindernis heraus (z. B. beim Umschalten) in die Raummitte schieben
    if (blocked(p.x, p.z)) {
      p.x = THREE.MathUtils.clamp(p.x, b.x0 + R_BODY + 0.01, b.x1 - R_BODY - 0.01)
      p.z = THREE.MathUtils.clamp(p.z, b.z0 + R_BODY + 0.01, b.z1 - R_BODY - 0.01)
      if (blocked(p.x, p.z)) { p.x = 0; p.z = nd + 6 }
    }
    p.y = THREE.MathUtils.damp(p.y, EYE_H, 8, dt)
    camera.rotation.set(l.pitch, l.yaw, 0, 'YXZ')
  })
  return null
}

export function RoomScene({ room, walk = false, onOpenStorage, storageCount = 0, ...props }: RackModelProps & { room: RoomSettings; walk?: boolean; onOpenStorage?: () => void; storageCount?: number }) {
  const { W, D, H, lift } = rackDimensions(props.rack)
  const nd = Math.max(0.55, D + 0.12)
  // jede Nische bietet Platz für fünf Schränke dieser Größe nebeneinander
  const slotW = Math.max(0.5, W) + 0.08
  const nw = NICHE_SLOTS * slotW + 0.2
  // sehr hohe Wandschränke so weit absenken, dass sie in die Nische passen
  const dropY = lift > 0.2 ? Math.max(-lift + 0.05, Math.min(0, 3.0 - (lift + H))) : 0
  const top = lift + dropY + H
  const nh = Math.min(ROOM_H - 0.35, Math.max(2.4, top + 0.3))
  const off = NICHE_INNER + nw / 2
  // Stellplatz 1 liegt jeweils an der Innenkante, also direkt neben der Pflanzenwand
  const slots = (sign: number) => Array.from({ length: NICHE_SLOTS }, (_, k) => sign * (NICHE_INNER + 0.1 + slotW / 2 + k * slotW))
  const niches: Niche[] = [{ x: -off, w: nw, h: nh, slots: slots(-1), slotW }, { x: off, w: nw, h: nh, slots: slots(1), slotW }]
  const rackNiche = room.niche === 'right' ? 1 : 0
  const rackX = niches[rackNiche].slots[0]
  const z = D / 2 + 0.04
  const centerY = Math.min(lift + dropY + H / 2, 1.5)
  const obstacles = useMemo(() => studioObstacles(nd), [nd])
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [rackX < 0 ? -4.5 : -2, 2.0, nd + 9.5], fov: 60, near: 0.05, far: 200 }}
      gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      fallback={<div className="canvas-fallback">WebGL wird von diesem Browser nicht unterstützt.</div>}
    >
      <color attach="background" args={['#0b0c10']} />
      <hemisphereLight args={['#ffe2c8', '#3a302a', 0.85]} />
      <ambientLight intensity={0.42} color="#ffe6cc" />
      <directionalLight
        position={[rackX + 1.5, 4.2, nd + 3]}
        intensity={0.9}
        color="#fff1e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-1}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-bias={-0.0004}
      />
      {[nd + 3.5, nd + 8, nd + 12.5].map((pz) => (
        <pointLight key={pz} position={[0, 4.2, pz]} intensity={2.4} distance={12} color="#ffd9b0" />
      ))}
      <Spot position={[rackX, TRUSS_Y - 0.3, nd + 2]} target={[rackX, 1.0, nd - 0.2]} angle={0.45} intensity={26} distance={8} color="#fff2e0" />
      <Studio nd={nd} niches={niches} onOpenStorage={onOpenStorage} storageCount={storageCount} />
      <group position={[rackX, dropY, z]}>
        <RackModel {...props} />
        {lift < 0.2 && <ContactShadows position={[0, 0.004, 0]} opacity={0.55} scale={2.2} blur={2.2} far={1.2} color="#000" />}
      </group>
      {walk ? (
        <WalkControls nd={nd} obstacles={obstacles} />
      ) : (
        <>
          <OrbitControls
            makeDefault
            target={[rackX < 0 ? 0 : 1.6, centerY + 0.2, nd + 1]}
            minDistance={1}
            maxDistance={14}
            minPolarAngle={0.3}
            maxPolarAngle={Math.PI / 2 - 0.04}
            enableDamping
          />
          <KeepInside nd={nd} />
        </>
      )}
    </Canvas>
  )
}
