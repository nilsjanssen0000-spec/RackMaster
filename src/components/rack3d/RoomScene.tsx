import { ContactShadows, RoundedBox } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as THREE from 'three'
import type { RoomSettings } from '../../store/useRackStore'
import type { Rack, RoomPlacement } from '../../domain/types'
import { STORAGE_NICHE, STORAGE_OPEN, dropPlacement, dropStoragePlacement, footprint, resolvePlacements, roomGeometry, storageRectToWorld } from '../../domain/roomLayout'
import type { RoomGeometry, StorageRoom } from '../../domain/roomLayout'
import { serverRoomStatus } from '../../domain/serverRoom'
import { deviceStorage, sumStorage } from '../../domain/drives'
import { useRackStore } from '../../store/useRackStore'
import { ServerRoom } from './ServerRoom'
import type { RackModelProps } from './RackModel'
import { RackModel } from './RackModel'
import { rackDimensions } from './geometry'
import { PlantWall, USM_DEPTH_DEEP, USM_ELEMENT_W, UsmSideboard } from './StudioFurniture'
import { HifiSet } from './HifiSet'
import { DeskDivider, HeadphoneStand, PendantBar, PenCup } from './Office'
import { MasterDesk } from './MasterDesk'
import { MASTER, masterChair, masterDeskRects } from './masterDeskSize'
import { TvLounge } from './TvLounge'
import { TV_LOUNGE, tvLoungeRects } from './tvLoungeSize'
import { useRedWaveScreen } from './officeScreens'
import { SPEAKER } from './hifiSize'
import { Gallery } from './Gallery'
import { GAL_DEPTH, GAL_Y, PODIUM_H, PODIUM_STEPS, PODIUM_TREAD, floorAt, galleryGeometry, galleryObstacles } from '../../domain/galleryLayout'
import type { GalleryGeo } from '../../domain/galleryLayout'
import { Garden } from './GardenScene'
import { StorageWall, WorkbenchIsland } from './Workshop'
import { ISLAND, SHELF_RUN, STOOLS } from './workshopSize'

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


/** Pflanzenbild (Moos und Blüten) für die Stirnwand */

/** Bildschirminhalte: Farbverlauf, Code-Editor, Diagramm */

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

/** Ergonomischer Bürostuhl: Netzrücken mit Lordosenstütze, Kopfstütze, 3D-Armlehnen, Fünfsternfuß; Sitzfläche zeigt nach +z */
function Chair({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const frame = '#141518'
  const mesh = '#1d1f23'
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {Array.from({ length: 5 }, (_, i) => (
        <group key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]}>
          <Box position={[0.17, 0.07, 0]} size={[0.34, 0.03, 0.045]} color={frame} metalness={0.5} roughness={0.4} />
          <mesh position={[0.33, 0.03, 0]}>
            <sphereGeometry args={[0.03, 10, 8]} />
            <meshStandardMaterial color="#0c0c0d" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.42, 12]} />
        <meshStandardMaterial color="#9aa1ab" metalness={0.9} roughness={0.2} />
      </mesh>
      <RoundedBox args={[0.52, 0.08, 0.5]} radius={0.03} position={[0, 0.52, 0.02]} castShadow>
        <meshStandardMaterial color={mesh} roughness={0.85} />
      </RoundedBox>
      {/* Rückenlehne: Rahmen mit Netz und Lordosenstütze */}
      <group position={[0, 0.95, -0.25]} rotation={[-0.14, 0, 0]}>
        <RoundedBox args={[0.5, 0.66, 0.04]} radius={0.04} castShadow>
          <meshStandardMaterial color={frame} roughness={0.6} />
        </RoundedBox>
        <mesh position={[0, 0, 0.022]}>
          <planeGeometry args={[0.42, 0.58]} />
          <meshStandardMaterial color="#25272c" roughness={0.95} />
        </mesh>
        <Box position={[0, -0.16, 0.04]} size={[0.36, 0.08, 0.03]} color={frame} />
        <RoundedBox args={[0.3, 0.13, 0.05]} radius={0.025} position={[0, 0.44, 0.02]} castShadow>
          <meshStandardMaterial color={frame} roughness={0.6} />
        </RoundedBox>
        <Box position={[0, 0.36, -0.01]} size={[0.05, 0.12, 0.03]} color={frame} />
      </group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box position={[s * 0.28, 0.66, 0]} size={[0.035, 0.22, 0.035]} color={frame} metalness={0.4} />
          <RoundedBox args={[0.08, 0.035, 0.27]} radius={0.015} position={[s * 0.28, 0.78, 0.03]}>
            <meshStandardMaterial color={frame} roughness={0.6} />
          </RoundedBox>
        </group>
      ))}
    </group>
  )
}

/** Schreibtisch mit Schubladencontainern, LED-Unterleuchte und Arbeitsplatz; Vorderseite nach +z */
function Desk({ position, rotation = 0, screens, seed = 1, width = 2.6, dark = false, laptop = true, pedestals = [-1, 1] }: { position: [number, number, number]; rotation?: number; screens: THREE.Texture[]; seed?: number; width?: number; /** schwarz mit roter LED (Büro-Vorlage) statt Nussbaum */ dark?: boolean; laptop?: boolean; pedestals?: number[] }) {
  const top = 0.76
  const topColor = dark ? '#141416' : WALNUT
  const body = dark ? '#0e0e10' : '#1f1b18'
  const led = dark ? RED : WARM
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Box position={[0, top - 0.025, 0]} size={[width, 0.05, 0.8]} color={topColor} roughness={dark ? 0.35 : 0.45} metalness={dark ? 0.2 : 0} />
      {pedestals.map((s) => (
        <group key={s}>
          <Box position={[s * (width / 2 - 0.3), (top - 0.05) / 2 + 0.04, 0]} size={[0.56, top - 0.13, 0.74]} color={body} roughness={0.5} />
          {[0.18, 0.4, 0.6].map((y) => <Box key={y} position={[s * (width / 2 - 0.3), y, 0.372]} size={[0.5, 0.005, 0.005]} color={dark ? '#2a2b2f' : '#5a4a3d'} />)}
          <Strip position={[s * (width / 2 - 0.3), 0.025, 0.36]} size={[0.56, 0.01, 0.01]} color={led} intensity={dark ? 4 : 2.5} />
          {dark && <Strip position={[s * (width / 2 - 0.3), top - 0.11, 0.372]} size={[0.5, 0.008, 0.008]} color={RED} intensity={4} />}
        </group>
      ))}
      <Strip position={[0, top - 0.055, 0.39]} size={[width - 0.04, 0.008, 0.008]} color={led} intensity={dark ? 3.5 : 2.2} />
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
      {dark && <Box position={[0, top + 0.002, 0.16]} size={[0.9, 0.004, 0.34]} color="#1b1c1f" roughness={0.95} />}
      <Box position={[0, top + 0.01, 0.17]} size={[0.44, 0.02, 0.14]} color={dark ? '#1a1b1e' : '#d9dadc'} roughness={0.6} />
      <Box position={[0.33, top + 0.012, 0.18]} size={[0.06, 0.024, 0.1]} color={dark ? '#1a1b1e' : '#d9dadc'} />
      {!dark && [-1, 1].map((s) => <Box key={s} position={[s * (screens.length * 0.33 + 0.12), top + 0.15, -0.15]} size={[0.14, 0.3, 0.18]} color="#151617" />)}
      {laptop && (
        <group position={[width / 2 - 0.32, top, 0.14]} rotation={[0, -0.3, 0]}>
          <Box position={[0, 0.008, 0]} size={[0.32, 0.015, 0.22]} color="#b9bcc1" metalness={0.7} roughness={0.3} />
          <mesh position={[0, 0.11, -0.11]} rotation={[-0.25, 0, 0]}>
            <planeGeometry args={[0.31, 0.2]} />
            <meshStandardMaterial map={screens[seed % screens.length]} emissiveMap={screens[seed % screens.length]} emissive="#fff" emissiveIntensity={0.8} toneMapped={false} />
          </mesh>
        </group>
      )}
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
/** Wandnische; die rechte ist der Eingang zum Serverraum (ohne Rückwand, dort steht die Glasfront) */
interface Niche { x: number; w: number; h: number; entrance?: boolean }

/** Pflanzenwand und Sideboard mittig zwischen den Nischen */
const PLANT_W = 2.8
const PLANT_H = 1.8
const PLANT_Y = 1.98
/** Sideboard etwas größer als das Original-Raster (Nils' Wunsch) */
const SIDEBOARD_SCALE = 1.15
const SIDEBOARD_W = 3 * USM_ELEMENT_W * SIDEBOARD_SCALE

/** Speicherraum: Höhe der Öffnung/Glasfront auf der Galerie */
const STORAGE_NH = 2.3
/** Bücherregal auf der Galerie */
const BOOKSHELF_X = 4.0

/** Pflanzen an der Rückwand zwischen den Arbeitsplätzen */
const BACK_PLANTS_X = [-8.6, -3.7, -0.4, 4.6]

interface DeskPlace { pos: [number, number, number]; rot: number; width: number; kind: 'bench' }

/** Möblierung abhängig von der Nischentiefe (auch für die Kollision im Laufmodus) */
function studioLayout(nd: number) {
  const zFront = nd + ROOM_LEN
  // Büro mit drei Arbeitsplätzen auf dem Holzpodest unter der Galerie, an der Rückwand
  // Büro (Nils' Wunsch 2026-12-11): zwei gegenüberliegende Arbeitsplätze als Doppeltisch im Raum, dazu ein Master-Arbeitsplatz an der Rückwand
  const bench = { x: -4.2, z: zFront - 3.0 }
  const desks: DeskPlace[] = [
    { pos: [bench.x, PODIUM_H, bench.z + 0.4], rot: 0, width: 2.6, kind: 'bench' },
    { pos: [bench.x, PODIUM_H, bench.z - 0.4], rot: Math.PI, width: 2.6, kind: 'bench' },
  ]
  // Master-Arbeitsplatz: geschwungener U-Eckschreibtisch in der Ecke Rückwand/Glasfront (Nils' Wunsch 2026-12-11)
  const master = { x: MASTER.cx, z: zFront - MASTER.back }
  // Lounge vor dem Podest an der Glasfront
  const lounge = { pos: [X1 - 3.0, 0, nd + 3.6] as [number, number, number], rot: -0.5 }
  // Werkbank-Insel zwischen den Traversen, Regalwand rechts unter der Galerie
  // Werkstatt oben auf der Galerie: Insel rechts, Regalwand links an der Rückwand (Ursprung am Galerieboden)
  // Nils' Wunsch 2026-12-11: erste Insel weiter Richtung Glasfront, zweite Insel vorn an der Lamellenseite
  const islands: [number, number, number][] = [[6.0, 0, zFront - 2.75], [-4.1, 0, zFront - 5.0]]
  const storage: [number, number] = [-5.0, zFront]
  // zweites USM-Sideboard mit Musikanlage oben an der Galeriebrüstung (Rücken zur Brüstung)
  const upperHifi: [number, number] = [5.2, zFront - GAL_DEPTH + 0.06]
  return { zFront, desks, bench, master, lounge, islands, storage, upperHifi }
}

/** Hindernisse als achsparallele Rechtecke in der Ebene: [xMin, xMax, zMin, zMax] */
export type Rect2 = [number, number, number, number]
function studioObstacles(nd: number): Rect2[] {
  const { desks, lounge, zFront, master } = studioLayout(nd)
  const out: Rect2[] = desks.map((d) => {
    // Tisch (Breite × 0,8 m) plus Stuhlbereich davor (bis 0,95 m)
    const pts = [[-d.width / 2, -0.4], [d.width / 2, -0.4], [-d.width / 2, 0.95], [d.width / 2, 0.95]].map(([x, z]) => [
      d.pos[0] + x * Math.cos(d.rot) + z * Math.sin(d.rot),
      d.pos[2] - x * Math.sin(d.rot) + z * Math.cos(d.rot),
    ])
    return [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]
  })
  out.push(...masterDeskRects(master.x, master.z))
  // TV-Ecke an der Rückwand
  out.push(...tvLoungeRects(zFront))
  // Pflanze in der Ecke Rückwand/Glasfront
  out.push([X1 - 0.85, X1 - 0.35, zFront - 0.75, zFront - 0.25])
  out.push([lounge.pos[0] - 1.1, lounge.pos[0] + 0.9, lounge.pos[2] - 1.2, lounge.pos[2] + 0.9])
  out.push([-SIDEBOARD_W / 2 - 0.02, SIDEBOARD_W / 2 + 0.02, nd, nd + (0.02 + USM_DEPTH_DEEP) * SIDEBOARD_SCALE + 0.06])
  // Standlautsprecher links und rechts vom Sideboard
  for (const side of [-1, 1]) {
    const cx = side * (SIDEBOARD_W / 2 + 0.06 + SPEAKER.w / 2)
    out.push([cx - SPEAKER.w / 2 - 0.02, cx + SPEAKER.w / 2 + 0.02, nd, nd + 0.06 + SPEAKER.d + 0.04])
  }
  // Pflanze neben dem Treppenantritt
  out.push([X0 + 4.75, X0 + 5.25, nd + 2.45, nd + 2.95])
  // Pflanzen zwischen den Arbeitsplätzen
  for (const x of BACK_PLANTS_X) out.push([x - 0.25, x + 0.25, zFront - 0.75, zFront - 0.25])
  return out
}

/** Weicher Lichtfleck auf dem Boden (additiv), ersetzt teure Spotlights */
function useLightPoolTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 256
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    gr.addColorStop(0, 'rgba(255,226,190,0.55)')
    gr.addColorStop(0.35, 'rgba(255,214,170,0.32)')
    gr.addColorStop(0.7, 'rgba(255,205,160,0.10)')
    gr.addColorStop(1, 'rgba(255,200,150,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 256, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function LightPool({ x, z, y, r, tex }: { x: number; z: number; y: number; r: number; tex: THREE.Texture }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, y, z]} renderOrder={1}>
      <planeGeometry args={[r * 2, r * 2]} />
      <meshBasicMaterial map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

function Studio({ nd, niches, gallery, onOpenStorage, storageCount }: { nd: number; niches: Niche[]; gallery: GalleryGeo; onOpenStorage?: () => void; storageCount: number }) {
  const pool = useLightPoolTexture()
  const layout = studioLayout(nd)
  const floorSize = useMemo(() => [X1 - X0, nd + ROOM_LEN] as [number, number], [nd])
  const oak = useOakFloorTexture(floorSize)
  const redWave = [useRedWaveScreen(0), useRedWaveScreen(1.3), useRedWaveScreen(2.6)]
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
      {[[-3.5, nd + 3.5], [3.5, nd + 3.5], [-3.5, nd + 6.2], [X1 - 3, nd + 3.6], [-6.2, zFront - 1.5], [-1.2, zFront - 1.5], [3.8, zFront - 1.5], [-3.7, gallery.g0 + 1.6], [1.3, gallery.g0 + 1.6], [6.4, gallery.g0 + 1.6]].map(([dx, dz], i) => (
        // vorberechneter Lichtkegel statt echter Spotlights: gleiche Wirkung, kostet fast keine Leistung
        <LightPool key={i} x={dx} z={dz} y={dz > gallery.podium.zTop ? PODIUM_H + 0.004 : 0.003} r={dz > gallery.g0 ? 1.2 : 1.6} tex={pool} />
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
          {/* Nischenrückwand aus dunklen Lamellen und warmes Licht (Eingangsnische: Glasfront des Serverraums) */}
          {!n.entrance && (
            <>
              <mesh position={[n.x, n.h / 2, 0.002]}>
                <planeGeometry args={[n.w, n.h]} />
                <meshStandardMaterial color="#1a1512" roughness={0.8} />
              </mesh>
              {Array.from({ length: Math.floor(n.w / 0.08) }, (_, k) => (
                <Box key={k} position={[n.x - n.w / 2 + 0.04 + k * 0.08, n.h / 2, 0.02]} size={[0.045, n.h, 0.03]} color={SLAT} roughness={0.7} />
              ))}
            </>
          )}
          <Strip position={[n.x, n.h - 0.015, nd - 0.04]} size={[n.w - 0.04, 0.012, 0.012]} intensity={4} />
          {[-1, 1].map((s) => <Strip key={s} position={[n.x + s * (n.w / 2 - 0.012), n.h / 2, nd - 0.04]} size={[0.012, n.h - 0.04, 0.012]} intensity={2.5} />)}
          {[-0.3, 0.3].map((f) => <pointLight key={f} position={[n.x + f * n.w, n.h - 0.25, nd + 0.15]} intensity={2.6} distance={3.5} color={WARM} />)}
        </group>
      ))}
      {/* plastische Pflanzenwand, darunter das Sideboard (Lager-Inventar) */}
      <group position={[0, PLANT_Y, nd]}>
        <PlantWall width={PLANT_W} height={PLANT_H} />
      </group>
      <group position={[0, 0, nd]}>
        <group scale={SIDEBOARD_SCALE}>
          <UsmSideboard depth={USM_DEPTH_DEEP} onOpen={onOpenStorage} itemCount={storageCount} />
        </group>
        {/* Musikanlage: Lautsprecher, Receiver, MacBook */}
        <HifiSet sideW={SIDEBOARD_W} top={0.735 * SIDEBOARD_SCALE} depth={(0.02 + USM_DEPTH_DEEP) * SIDEBOARD_SCALE} />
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
          <Box position={[X0 + 0.22, y, nd + 1.7 + k * 0.3]} size={[0.34, 0.04, 1.6]} color={WALNUT} />
          <Strip position={[X0 + 0.3, y - 0.025, nd + 1.7 + k * 0.3]} size={[0.01, 0.006, 1.55]} intensity={3} />
          <Hanging position={[X0 + 0.22, y + 0.02, nd + 1.2 + k * 0.9]} />
          <Box position={[X0 + 0.2, y + 0.1, nd + 2.1]} size={[0.16, 0.16, 0.16]} color="#2a2522" />
        </group>
      ))}
      <Plant position={[X0 + 0.45, 0, nd + 0.6]} height={1.5} seed={3} />
      <Plant position={[X0 + 5.0, 0, nd + 2.7]} height={1.3} seed={8} />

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

      {/* Rückseite (bisher leer): Putzwand mit Lichtfuge, roter LED-Kante und drittem Arbeitsplatz */}
      {/* Rückwand mit Öffnung zur Speicherraum-Nische auf der Galerie */}
      {([
        [X0, X1, 0, GAL_Y],
        [X0, -STORAGE_OPEN / 2, GAL_Y, ROOM_H],
        [STORAGE_OPEN / 2, X1, GAL_Y, ROOM_H],
        [-STORAGE_OPEN / 2, STORAGE_OPEN / 2, GAL_Y + STORAGE_NH, ROOM_H],
      ] as [number, number, number, number][]).map(([a, b, y0, y1], i) => (
        <mesh key={i} position={[(a + b) / 2, (y0 + y1) / 2, zFront + 0.01]} rotation={[0, Math.PI, 0]} receiveShadow>
          <planeGeometry args={[b - a, y1 - y0]} />
          <meshStandardMaterial map={wallTex} roughness={0.85} />
        </mesh>
      ))}
      {/* kleine Nische vor dem Speicherraum: Laibungen, Sturz, Boden */}
      <group position={[0, GAL_Y, zFront]}>
        {[-1, 1].map((sd) => <Box key={sd} position={[sd * (STORAGE_OPEN / 2 + 0.05), (ROOM_H - GAL_Y) / 2, STORAGE_NICHE / 2 + 0.01]} size={[0.1, ROOM_H - GAL_Y, STORAGE_NICHE]} color={WALL} roughness={0.85} />)}
        <Box position={[0, STORAGE_NH + (ROOM_H - GAL_Y - STORAGE_NH) / 2, STORAGE_NICHE / 2 + 0.01]} size={[STORAGE_OPEN + 0.2, ROOM_H - GAL_Y - STORAGE_NH, STORAGE_NICHE]} color={WALL} roughness={0.85} />
        <Box position={[0, -0.01, STORAGE_NICHE / 2 + 0.01]} size={[STORAGE_OPEN, 0.02, STORAGE_NICHE]} color="#4a4d52" roughness={0.55} />
        <Strip position={[0, STORAGE_NH - 0.012, 0.04]} size={[STORAGE_OPEN - 0.1, 0.012, 0.012]} color={RED} intensity={5} />
      </group>
      <Strip position={[0, 0.04, zFront - 0.012]} size={[X1 - X0, 0.02, 0.01]} intensity={3} />
      <Box position={[0, ROOM_H - 0.12, zFront - 0.3]} size={[X1 - X0, 0.24, 0.6]} color={CEIL} />
      <Strip position={[0, ROOM_H - 0.245, zFront - 0.6]} size={[X1 - X0, 0.012, 0.012]} color={RED} intensity={5} />
      {/* Büro auf dem Podest: Doppelarbeitsplatz (gegenüber) und Master-Arbeitsplatz */}
      {layout.desks.map((d, i) => (
        <Desk key={i} position={d.pos} rotation={d.rot} screens={i ? [redWave[2], redWave[0], redWave[1]] : [redWave[1], redWave[2], redWave[0]]} seed={i + 1} width={d.width} dark laptop={false} />
      ))}
      {/* Doppelarbeitsplatz: Trennwand, Stiftebecher, Kopfhörer, Hängeleuchte */}
      <DeskDivider position={[layout.bench.x, PODIUM_H + 0.76, layout.bench.z]} length={2.5} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <PenCup position={[layout.bench.x - s * 0.95, PODIUM_H + 0.76, layout.bench.z + s * 0.55]} />
          <HeadphoneStand position={[layout.bench.x + s * 1.1, PODIUM_H + 0.76, layout.bench.z + s * 0.25]} />
        </group>
      ))}
      <PendantBar position={[layout.bench.x, 2.75, layout.bench.z]} length={2.2} drop={GAL_Y - 0.28 - 2.75} />
      {/* Master-Arbeitsplatz: großer geschwungener U-Eckschreibtisch mit Bildschirmwand und Ausstattung */}
      <MasterDesk position={[layout.master.x, PODIUM_H, layout.master.z]} wallZ={zFront - layout.master.z} ceilingY={GAL_Y - 0.28 - PODIUM_H} />
      {(() => {
        const c = masterChair()
        return <Chair position={[layout.master.x + c.x, PODIUM_H, layout.master.z + c.z]} rotation={c.rot} />
      })()}
      <Plant position={[X1 - 0.6, PODIUM_H, zFront - 0.5]} height={1.7} seed={31} />
      {/* TV-Ecke: Couch, Couchtisch, Flatscreen an der Wand (Nils' Wunsch 2026-12-12) */}
      <TvLounge position={[TV_LOUNGE.cx, PODIUM_H, zFront]} />
      {/* Wandboards hinter dem Doppelarbeitsplatz */}
      {[layout.bench.x].map((x, i) => (
        <group key={x}>
          {[2.15, 2.8].map((y) => (
            <group key={y}>
              <Box position={[x, y, zFront - 0.17]} size={[2.4, 0.04, 0.3]} color="#141416" />
              <Strip position={[x, y - 0.025, zFront - 0.25]} size={[2.35, 0.006, 0.01]} color={RED} intensity={4} />
              <mesh position={[x - 0.8 + (y - 2.15) * 2.2 + i * 0.1, y + 0.14, zFront - 0.17]}>
                <cylinderGeometry args={[0.06, 0.08, 0.24, 20]} />
                <meshStandardMaterial color="#d8d2c8" roughness={0.4} />
              </mesh>
              {[0, 1, 2, 3].map((k) => <Box key={k} position={[x + 0.55 + k * 0.08, y + 0.15, zFront - 0.17]} size={[0.06, 0.26, 0.22]} color="#1c1c1f" />)}
            </group>
          ))}
        </group>
      ))}
      {BACK_PLANTS_X.map((x, i) => <Plant key={x} position={[x, PODIUM_H, zFront - 0.5]} height={1.3 + (i % 2) * 0.3} seed={12 + i * 2} />)}
      {/* Server-Werkstatt: Regalwand mit Lagerboxen und 3D-Drucker unter der Galerie, Werkbank-Insel im Raum */}

      <Lounge position={layout.lounge.pos} rotation={layout.lounge.rot} />
      <Truss x={-2.2} z0={nd + 1} z1={gallery.g0 - 0.4} heads={6} />
      <Truss x={3.2} z0={nd + 1} z1={gallery.g0 - 0.4} heads={6} />
      <Gallery geo={gallery} />
      {/* Möbel auf der Galerie */}
      <group position={[0, GAL_Y, 0]}>
        {/* Server-Werkstatt auf der Galerie: Werkbank-Insel und Regalwand mit 3D-Drucker */}
        {layout.islands.map((p, i) => <WorkbenchIsland key={i} position={p} ceiling={ROOM_H - GAL_Y} />)}
        {/* zweite Musikanlage: USM-Sideboard mit Lautsprechern, Receiver und MacBook an der Brüstung */}
        <group position={[layout.upperHifi[0], 0, layout.upperHifi[1]]}>
          <group scale={SIDEBOARD_SCALE}>
            <UsmSideboard depth={USM_DEPTH_DEEP} />
          </group>
          <HifiSet sideW={SIDEBOARD_W} top={0.735 * SIDEBOARD_SCALE} depth={(0.02 + USM_DEPTH_DEEP) * SIDEBOARD_SCALE} />
        </group>
        <StorageWall position={[layout.storage[0], 0, zFront]} rotation={Math.PI} />
        <Plant position={[-8.2, 0, zFront - 0.5]} height={1.5} seed={31} />
        <Plant position={[-1.9, 0, zFront - 0.5]} height={1.2} seed={33} />
        <Plant position={[7.6, 0, zFront - 0.6]} height={1.6} seed={35} />
        {/* Bücherregal an der Rückwand, für den Speicherraum nach links gerückt (Nils' Wunsch 2026-12-12) */}
        <group position={[BOOKSHELF_X, 0, 0]}>
        <Box position={[0, 1.0, zFront - 0.2]} size={[3.0, 2.0, 0.36]} color={WALNUT} />
        {[0.45, 0.95, 1.45].map((y) => (
          <group key={y}>
            <Box position={[0, y, zFront - 0.37]} size={[2.9, 0.03, 0.02]} color="#1a120d" shadow={false} />
            {Array.from({ length: 14 }, (_, k) => (
              <Box key={k} position={[-1.3 + k * 0.2, y + 0.16, zFront - 0.24]} size={[0.06 + (k % 3) * 0.02, 0.28 - (k % 4) * 0.03, 0.2]} color={['#7a1f24', '#c9b79c', '#1f2a33', '#3a4a3c', '#d8d2c8'][k % 5]} shadow={false} />
            ))}
          </group>
        ))}
        </group>
      </group>
      <Garden gx={X1} z0={nd} z1={zFront} />
    </group>
  )
}

/** Winkeldifferenz in [-π, π] (kürzester Drehweg) */
function shortAngle(d: number): number {
  return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI
}

/** Körperradius beim Laufen: klein genug, um direkt an Tische heranzutreten */
const R_BODY = 0.22

/** Höhe der Wandnischen und der Glasfront zum Serverraum */
const NICHE_H = 2.8

/** Begehbare Bereiche [xMin, xMax, zMin, zMax]: Halle, Eingangsnische (reicht in Halle und Serverraum hinein), Serverraum */
function walkZones(geo: RoomGeometry): Rect2[] {
  const sr = geo.server
  return [
    [X0 + 0.15 - R_BODY, X1 - 0.15 + R_BODY, geo.nd - R_BODY, geo.nd + ROOM_LEN + R_BODY],
    [sr.front.x0, sr.front.x1, -0.8, geo.nd + 0.8],
    [sr.x0, sr.x1, sr.z0, sr.z1 + R_BODY],
  ]
}

/** Begehbar nur auf der Galerie: Nische und Speicherraum hinter der Rückwand */
function storageZones(st: StorageRoom): Rect2[] {
  const r = st.room
  return [
    [-STORAGE_OPEN / 2, STORAGE_OPEN / 2, st.zWall - 0.8, st.zWall + STORAGE_NICHE + 0.8],
    storageRectToWorld(st, [r.x0, r.x1, r.z0, r.z1 + R_BODY]),
  ]
}

/** Speicherraum: Glasfront, Wandstück, Tür und Kühlgerät (Welt) */
function storageObstacles(st: StorageRoom, doorOpen: boolean): Rect2[] {
  const r = st.room
  const loc: Rect2[] = [
    [r.front.x0, r.door.x0 - 0.02, -0.1, 0.05],
    [r.door.x1 + 0.02, r.front.x1, -0.1, 0.05],
    [r.aisleX - 0.8, r.aisleX + 0.8, r.z0, r.z0 + 0.85],
    doorOpen ? [r.door.x0 - 0.05, r.door.x0 + 0.05, -1.05, -0.02] : [r.door.x0, r.door.x1, -0.05, 0.03],
  ]
  return loc.map((q) => storageRectToWorld(st, q))
}

/** Glasfront mit Wandstück, Tür nur offen passierbar; Kühlgerät im Serverraum */
function serverObstacles(geo: RoomGeometry, doorOpen: boolean): Rect2[] {
  const sr = geo.server
  const out: Rect2[] = [
    [sr.front.x0, sr.door.x0 - 0.02, -0.1, 0.05],
    [sr.door.x1 + 0.02, sr.front.x1, -0.1, 0.05],
    [sr.aisleX - 0.8, sr.aisleX + 0.8, sr.z0, sr.z0 + 0.85],
  ]
  // geschlossene Tür; offen steht das Türblatt an der linken Laibung im Raum
  out.push(doorOpen ? [sr.door.x0 - 0.05, sr.door.x0 + 0.05, -1.05, -0.02] : [sr.door.x0, sr.door.x1, -0.05, 0.03])
  return out
}

/** Begrenzung des begehbaren Raums (Innenseite der Wände) */
function roomBounds(nd: number) {
  return { x0: X0 + 0.15, x1: X1 - 0.15, z0: nd, z1: nd + ROOM_LEN }
}

/** Laufmodus: WASD/Pfeiltasten laufen, Maus ziehen zum Umsehen, Shift schneller. Wände und Möbel sind Hindernisse, die Treppe führt auf die Galerie. */
interface Stand { key: string; x: number; z: number; yaw: number; pitch: number; /** Bodenhöhe des Standpunkts */ level?: number }

function WalkControls({ nd, obstacles, upper, gallery, zones, upperZones = [], stand, grabbing }: {
  nd: number
  obstacles: Rect2[]
  upper: Rect2[]
  gallery: GalleryGeo
  zones: Rect2[]
  /** nur auf der Galerie begehbar (Speicherraum) */
  upperZones?: Rect2[]
  /** Standpunkt vor dem aktiven Schrank: beim Betreten des Raums und bei jedem Schrankwechsel gleitet man dorthin */
  stand: Stand
  /** wird gerade ein Schrank gezogen, dreht die Maus die Ansicht nicht */
  grabbing: { current: boolean }
}) {
  const get = useThree((st) => st.get)
  const keys = useRef<Record<string, boolean>>({})
  const look = useRef({ yaw: 0, pitch: 0 })
  // Sollblickrichtung (Maus/Tasten) und geglättete Laufgeschwindigkeit
  const aim = useRef({ yaw: 0, pitch: 0 })
  const vel = useRef({ x: 0, z: 0 })
  const level = useRef(0)
  const glide = useRef<{ from: [number, number]; to: Stand; t: number } | null>(null)
  const lastStand = useRef<string | null>(null)
  useEffect(() => {
    if (lastStand.current === stand.key) return
    lastStand.current = stand.key
    const { camera } = get()
    glide.current = { from: [camera.position.x, camera.position.z], to: stand, t: 0 }
  }, [get, stand])
  useEffect(() => {
    // Blickrichtung der bisherigen Kamera übernehmen, auf Augenhöhe gehen
    const { camera, gl } = get()
    const dir = new THREE.Vector3()
    camera.getWorldDirection(dir)
    look.current = { yaw: Math.atan2(-dir.x, -dir.z), pitch: 0 }
    aim.current = { ...look.current }
    vel.current = { x: 0, z: 0 }
    level.current = camera.position.y > GAL_Y + 0.5 && camera.position.z > gallery.g0 ? GAL_Y : 0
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
    const pd = (e: PointerEvent) => { if (e.button === 0 || e.button === 2) drag = { x: e.clientX, y: e.clientY } }
    const pm = (e: PointerEvent) => {
      if (!drag) return
      if (grabbing.current) { drag = { x: e.clientX, y: e.clientY }; return }
      aim.current.yaw -= (e.clientX - drag.x) * 0.0042
      aim.current.pitch = THREE.MathUtils.clamp(aim.current.pitch - (e.clientY - drag.y) * 0.0042, -1.2, 1.2)
      drag = { x: e.clientX, y: e.clientY }
    }
    const menu = (e: Event) => e.preventDefault()
    const pu = () => { drag = null }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    el.addEventListener('pointerdown', pd)
    el.addEventListener('contextmenu', menu)
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      el.removeEventListener('pointerdown', pd)
      el.removeEventListener('contextmenu', menu)
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
    }
  }, [get, gallery.g0, grabbing])

  const b = roomBounds(nd)
  // begehbar: Halle, Eingangsnische und Serverraum (Körperradius Abstand zu deren Wänden)
  const within = (list: Rect2[], x: number, z: number) => list.some(([ax, bx, az, bz]) => x >= ax + R_BODY && x <= bx - R_BODY && z >= az + R_BODY && z <= bz - R_BODY)
  const inside = (x: number, z: number) => within(zones, x, z) || (level.current > GAL_Y - 0.5 && within(upperZones, x, z))
  const hits = (list: Rect2[], x: number, z: number) => list.some(([ax, bx, az, bz]) => x > ax - R_BODY && x < bx + R_BODY && z > az - R_BODY && z < bz + R_BODY)
  /** Ziel erlaubt? Liefert die neue Bodenhöhe oder null */
  const step = (x: number, z: number): number | null => {
    if (!inside(x, z)) return null
    const cur = level.current
    const f = floorAt(gallery, x, z, cur)
    if (Math.abs(f - cur) > 0.45) return null // Kante der Galerie oder Treppenwange
    if (f < 0.5 && hits(obstacles, x, z)) return null
    if (f > GAL_Y - 0.5 && hits(upper, x, z)) return null
    return f
  }

  useFrame((state, dt) => {
    const camera = state.camera
    const k = keys.current
    const l = look.current
    // nur für Screenshot-Builds (VITE_DEBUG_CAM=1): Kamera per window.__rmCam = [x, z, yaw, pitch, ebene] setzen
    if (import.meta.env.VITE_DEBUG_CAM) {
      const w = window as unknown as { __rmCam?: number[] }
      if (w.__rmCam) {
        const [cx, cz, cy, cp, lv] = w.__rmCam
        level.current = lv ? GAL_Y : 0
        camera.position.set(cx, level.current + EYE_H, cz); l.yaw = cy; l.pitch = cp ?? 0; aim.current = { yaw: cy, pitch: cp ?? 0 }; w.__rmCam = undefined
      }
    }
    const t = Math.min(dt, 0.1)
    const a = aim.current
    // weiches Gleiten zum Standpunkt vor dem aktiven Schrank (Kollision währenddessen aus)
    const gl0 = glide.current
    if (gl0) {
      gl0.t = Math.min(1, gl0.t + dt / 0.8)
      const e = gl0.t * gl0.t * (3 - 2 * gl0.t)
      camera.position.x = gl0.from[0] + (gl0.to.x - gl0.from[0]) * e
      camera.position.z = gl0.from[1] + (gl0.to.z - gl0.from[1]) * e
      level.current = gl0.to.level ?? 0
      a.yaw = l.yaw + shortAngle(gl0.to.yaw - l.yaw)
      a.pitch = gl0.to.pitch
      vel.current = { x: 0, z: 0 }
      if (gl0.t >= 1) glide.current = null
    }
    if (k.ArrowLeft || k.KeyQ) a.yaw += t * 1.8
    if (k.ArrowRight || k.KeyE) a.yaw -= t * 1.8
    // Blick weich nachführen (bildratenunabhängig)
    const lk = 1 - Math.exp(-t / 0.045)
    l.yaw += (a.yaw - l.yaw) * lk
    l.pitch += (a.pitch - l.pitch) * lk
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0)
    const r = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)
    const p = camera.position
    // Wunschgeschwindigkeit, sanft beschleunigen und abbremsen
    const speed = k.ShiftLeft || k.ShiftRight ? 4.5 : 2.2
    const len = Math.hypot(f, r) || 1
    const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw)
    const wx = ((fx * f + -fz * r) / len) * speed
    const wz = ((fz * f + fx * r) / len) * speed
    const vk = 1 - Math.exp(-t / 0.11)
    const v = vel.current
    v.x += (wx - v.x) * vk
    v.z += (wz - v.z) * vk
    if (!glide.current && Math.abs(v.x) + Math.abs(v.z) > 1e-4) {
      const dx = v.x * t
      const dz = v.z * t
      // getrennt pro Achse, damit man an Hindernissen entlanggleitet
      const ax = step(p.x + dx, p.z)
      if (ax !== null) { p.x += dx; level.current = ax } else v.x = 0
      const az = step(p.x, p.z + dz)
      if (az !== null) { p.z += dz; level.current = az } else v.z = 0
    }
    // aus einem Hindernis heraus (z. B. beim Umschalten) in die Raummitte
    if (!glide.current && step(p.x, p.z) === null) {
      p.x = THREE.MathUtils.clamp(p.x, b.x0 + R_BODY + 0.01, b.x1 - R_BODY - 0.01)
      p.z = THREE.MathUtils.clamp(p.z, b.z0 + R_BODY + 0.01, b.z1 - R_BODY - 0.01)
      if (step(p.x, p.z) === null) { p.x = 0; p.z = nd + 6; level.current = 0 }
    }
    p.y = THREE.MathUtils.damp(p.y, level.current + EYE_H, 10, dt)
    if (import.meta.env.VITE_DEBUG_CAM) (window as unknown as { __rmPos?: number[] }).__rmPos = [p.x, level.current, p.z]
    camera.rotation.set(l.pitch, l.yaw, 0, 'YXZ')
  })
  return null
}

/** Ein Schrank im Studio: aktiv (Geräte wählbar) oder nur Ansicht; im Verschiebemodus ziehbar */
function PlacedRack({ rack, place, active, moveMode, dragging, onGrab, onActivate, props }: {
  rack: Rack
  place: { x: number; z: number; rotDeg: number; y?: number }
  active: boolean
  moveMode: boolean
  dragging: boolean
  onGrab: (id: string, point: THREE.Vector3) => void
  onActivate: (id: string) => void
  props: Omit<RackModelProps, 'rack'>
}) {
  const { H, lift, W, D } = rackDimensions(rack)
  const dropY = lift > 0.2 ? Math.max(-lift + 0.05, Math.min(0, 3.0 - (lift + H))) : 0
  return (
    <group
      position={[place.x, (place.y ?? 0) + dropY + (dragging ? 0.03 : 0), place.z]}
      rotation={[0, THREE.MathUtils.degToRad(place.rotDeg), 0]}
      onPointerDown={(e) => {
        if (!moveMode || e.nativeEvent.button !== 0) return
        e.stopPropagation()
        onGrab(rack.id, e.point)
      }}
      onClick={(e) => {
        if (moveMode || active || e.delta > 4 || e.nativeEvent.button !== 0 || e.nativeEvent.ctrlKey) return
        e.stopPropagation()
        onActivate(rack.id)
      }}
      onPointerOver={(e) => { if (moveMode || !active) { e.stopPropagation(); document.body.style.cursor = moveMode ? 'grab' : 'pointer' } }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <RackModel
        {...props}
        rack={rack}
        showMountWall={false}
        selectedId={active ? props.selectedId : null}
        errorDeviceIds={active ? props.errorDeviceIds : new Set()}
        onSelect={active && !moveMode ? props.onSelect : (id) => { if (id && !moveMode) onActivate(rack.id) }}
        onToggleExtend={active ? props.onToggleExtend : undefined}
      />
      {/* Kontaktschatten nur einmal berechnen (bewegt sich mit dem Schrank mit), statt jedes Bild neu */}
      {lift < 0.2 && <ContactShadows frames={1} position={[0, 0.004, 0]} opacity={0.55} scale={2.2} blur={2.2} far={1.2} color="#000" resolution={256} />}
      {(active || dragging) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006 - dropY, 0]}>
          <ringGeometry args={[Math.max(W, D) * 0.62, Math.max(W, D) * 0.62 + 0.025, 48]} />
          <meshBasicMaterial color={dragging ? '#ffffff' : '#e5323f'} transparent opacity={0.85} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

export type PlaceResult = { ok: true } | { ok: false; reason: string }

export function RoomScene({ room, onOpenStorage, storageCount = 0, racks, onActivate, moveMode = false, onPlace, ...props }: RackModelProps & {
  room: RoomSettings
  onOpenStorage?: () => void
  storageCount?: number
  /** alle Schränke; der aktive ist props.rack */
  racks: Rack[]
  onActivate: (id: string) => void
  /** Verschiebemodus: Schränke mit der Maus ziehen */
  moveMode?: boolean
  onPlace: (rackId: string, placement: RoomPlacement) => PlaceResult
}) {
  const sizes = useMemo(() => racks.map((r) => ({ id: r.id, placement: r.placement, ...rackDimensions(r) })), [racks])
  // freie Aufstellung nur vor dem Podest (darunter liegt das Büro)
  const geo = useMemo(() => {
    const g0 = roomGeometry(sizes, { x0: X0, x1: X1, len: ROOM_LEN - GAL_DEPTH - 0.2 - PODIUM_STEPS * PODIUM_TREAD - 0.1 })
    // Speicherraum hinter der Galerie-Rückwand (Rückwand bei nd + ROOM_LEN)
    return roomGeometry(sizes, { x0: X0, x1: X1, len: ROOM_LEN - GAL_DEPTH - 0.2 - PODIUM_STEPS * PODIUM_TREAD - 0.1 }, { zWall: g0.nd + ROOM_LEN, y: GAL_Y, height: ROOM_H - GAL_Y })
  }, [sizes])
  const st = geo.storage!
  const nd = geo.nd
  const places = useMemo(() => resolvePlacements(sizes, geo, 0), [sizes, geo])
  const nh = NICHE_H
  const niches: Niche[] = [
    { x: geo.nicheX[0], w: geo.nw, h: nh },
    { x: geo.nicheX[1], w: geo.nw, h: nh, entrance: true },
  ]
  const setRoom = useRackStore((s) => s.setRoom)
  const doorOpen = !!room.serverDoor
  const toggleDoor = () => setRoom({ serverDoor: !doorOpen })
  const storeOpen = !!room.storageDoor
  const toggleStore = () => setRoom({ storageDoor: !storeOpen })
  const lookup = props.lookup
  const status = serverRoomStatus(racks.filter((r) => { const sl = places.get(r.id)?.slot; return sl && sl.niche !== 2 }), lookup)
  const storeRacks = racks.filter((r) => places.get(r.id)?.slot?.niche === 2)
  const storeStatus = serverRoomStatus(storeRacks, lookup, st.slots.length)
  const storeCap = sumStorage(storeRacks.flatMap((r) => r.devices.map((d) => deviceStorage(d, lookup))))
  const gallery = useMemo(() => galleryGeometry(X0, X1, nd + ROOM_LEN), [nd])
  const active = places.get(props.rack.id) ?? { x: geo.nicheX[1], z: 0.5, rotDeg: 0 }
  const rackX = active.x
  // Standpunkt vor dem aktiven Schrank: in der Halle 2 m vor der Front, im Serverraum schräg davor im Kaltgang
  const ry = THREE.MathUtils.degToRad(active.rotDeg)
  const act = sizes.find((s) => s.id === props.rack.id)
  const stand = useMemo(() => {
    let x = active.x + Math.sin(ry) * ((act?.D ?? 1) / 2 + 2.0)
    let z = active.z + Math.cos(ry) * ((act?.D ?? 1) / 2 + 2.0)
    if (active.slot?.niche === 2) {
      // Speicherraum: im Gang gegenüber, etwas Richtung Tür
      const lz = st.origin.z - active.z
      const sx = st.room.aisleX + 0.35
      const sz = Math.min(-0.45, lz + 1.6)
      const yawS = Math.atan2(-(active.x - (st.origin.x - sx)), -(active.z - (st.origin.z - sz)))
      return { key: props.rack.id, x: st.origin.x - sx, z: st.origin.z - sz, yaw: yawS, pitch: -0.12, level: GAL_Y }
    }
    if (active.z < 0) {
      // gegenüberliegende Gangseite, etwas Richtung Tür: Front schräg im Blick
      x = geo.server.aisleX + Math.sign(geo.server.aisleX - active.x) * 0.3
      z = Math.min(-0.45, active.z + 2.0)
      if (z - active.z < 1.2) z = active.z - 2.0
    }
    // Blick zur Schrankmitte (Vorwärtsrichtung der Kamera ist (−sin yaw, −cos yaw))
    const yaw = Math.atan2(-(active.x - x), -(active.z - z))
    return { key: props.rack.id, x, z, yaw, pitch: -0.08 }
  }, [props.rack.id, active.x, active.z, active.slot?.niche, ry, act?.D, geo.server.aisleX, st])
  // beim Ziehen eines Schranks nicht gleichzeitig umsehen
  const grabbing = useRef(false)
  const [drag, setDrag] = useState<{ id: string; dx: number; dz: number; x: number; z: number } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // Schattenkarte nur neu zeichnen, wenn sich im Raum etwas bewegt (statt in jedem Bild)
  const shadowStamp = `${racks.length}|${[...places.values()].map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.rotDeg}`).join(';')}|${drag ? `${drag.x.toFixed(2)},${drag.z.toFixed(2)}` : ''}|${props.doorsOpen}|${props.rack.id}|${props.rack.devices.length}|${props.rack.updatedAt}`
  const obstacles = useMemo(() => {
    const list = [...studioObstacles(nd), ...galleryObstacles(gallery).ground]
    for (const s of sizes) {
      const p = places.get(s.id)
      if (p && !p.y) list.push(footprint(p, s))
    }
    list.push(...serverObstacles(geo, doorOpen))
    return list
  }, [nd, gallery, sizes, places, geo, doorOpen])
  const upper = useMemo(() => {
    const { islands, storage, upperHifi } = studioLayout(nd)
    // eng an den echten Möbeln: Arbeitsplatte (mit Überstand) und die drei Hocker einzeln, damit man direkt an den Tisch treten kann
    const islandRects = islands.flatMap(([ix, , iz]) => {
      const stool = (dx: number, dz: number): Rect2 => [ix + dx - 0.24, ix + dx + 0.24, iz + dz - 0.24, iz + dz + 0.24]
      return [
        [ix - ISLAND.w / 2 - 0.06, ix + ISLAND.w / 2 + 0.06, iz - ISLAND.d / 2 - 0.08, iz + ISLAND.d / 2 + 0.08] as Rect2,
        ...STOOLS.map(([dx, dz]) => stool(dx, dz)),
      ]
    })
    const [hx, hz] = upperHifi
    const span = SIDEBOARD_W / 2 + 0.06 + SPEAKER.w + 0.02
    return [
      ...galleryObstacles(gallery).upper,
      ...islandRects,
      [hx - span, hx + span, hz - 0.1, hz + Math.max((0.02 + USM_DEPTH_DEEP) * SIDEBOARD_SCALE, 0.06 + SPEAKER.d) + 0.06],
      [storage[0] - SHELF_RUN.w / 2 - 0.05, storage[0] + SHELF_RUN.w / 2 + 0.05, storage[1] - SHELF_RUN.d - 0.12, storage[1]],
      // Bücherregal an der Rückwand
      [BOOKSHELF_X - 1.6, BOOKSHELF_X + 1.6, storage[1] - 0.45, storage[1]],
      // Speicherraum: Glasfront, Tür, Kühlgerät, Schränke
      ...storageObstacles(st, storeOpen),
      ...sizes.flatMap((sz) => { const p = places.get(sz.id); return p?.y ? [footprint(p, sz)] : [] }),
    ] as Rect2[]
  }, [gallery, nd, st, storeOpen, sizes, places])

  const grab = (id: string, point: THREE.Vector3) => {
    const p = places.get(id)
    if (!p) return
    setNotice(null)
    grabbing.current = true
    setDrag({ id, dx: point.x - p.x, dz: point.z - p.z, x: p.x, z: p.z })
  }
  const release = () => {
    if (!drag) return
    const s = sizes.find((x) => x.id === drag.id)
    const p = places.get(drag.id)
    const moved = p ? Math.hypot(drag.x - p.x, drag.z - p.z) > 0.05 : false
    if (s && p && moved && p.y && geo.storage) {
      // Schrank im Speicherraum bleibt oben und rastet auf dem nächsten freien Speicherraum-Platz ein
      const others = sizes.map((o) => ({ id: o.id, p: places.get(o.id)! }))
      const res = onPlace(drag.id, dropStoragePlacement(drag.id, { x: drag.x, z: drag.z }, s, geo.storage, others))
      if (!res.ok) setNotice(res.reason)
    } else if (s && p && moved && !p.y) {
      const others = sizes.map((o) => ({ id: o.id, p: places.get(o.id)!, size: o }))
      const r = dropPlacement(drag.id, { x: drag.x, z: drag.z }, p.slot ? 0 : p.rotDeg, s, geo, others)
      if (!r.ok) setNotice(r.reason)
      else {
        const res = onPlace(drag.id, r.placement)
        if (!res.ok) setNotice(res.reason)
      }
    }
    setDrag(null)
    grabbing.current = false
    document.body.style.cursor = ''
  }
  useEffect(() => {
    if (!drag) return
    const up = () => release()
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  })

  return (
    <>
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      camera={{ position: [0, EYE_H, nd + 6], fov: 60, near: 0.05, far: 300 }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      fallback={<div className="canvas-fallback">WebGL wird von diesem Browser nicht unterstützt.</div>}
    >
      <color attach="background" args={['#0b0c10']} />
      <SceneEnvironment />
      <ShadowsOnDemand stamp={shadowStamp} />
      <hemisphereLight args={['#ffe2c8', '#3a302a', 0.75]} />
      <ambientLight intensity={0.36} color="#ffe6cc" />
      <directionalLight
        position={[rackX + 1.5, 4.2, nd + 3]}
        intensity={0.9}
        color="#fff1e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={5}
        shadow-camera-bottom={-1}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
        shadow-bias={-0.0004}
      />
      {[nd + 3.5, nd + 8, nd + 12.5].map((pz) => (
        <pointLight key={pz} position={[0, 4.2, pz]} intensity={2.4} distance={12} color="#ffd9b0" />
      ))}
      <Spot position={[geo.nicheX[1], TRUSS_Y - 0.3, nd + 2]} target={[geo.nicheX[1], 1.0, nd - 0.2]} angle={0.45} intensity={26} distance={8} color="#fff2e0" />
      <Studio nd={nd} niches={niches} gallery={gallery} onOpenStorage={onOpenStorage} storageCount={storageCount} />
      <ServerRoom room={geo.server} nh={nh} wallColor={WALL} doorOpen={doorOpen} onToggleDoor={toggleDoor} status={status} />
      {/* Speicherraum auf der Galerie: wie der Serverraum, um 180° gedreht hinter der Rückwand, eine Reihe */}
      <group position={[st.origin.x, st.origin.y, st.origin.z]} rotation={[0, Math.PI, 0]}>
        <ServerRoom room={st.room} rows={1} height={st.height} nh={STORAGE_NH} wallColor={WALL} doorOpen={storeOpen} onToggleDoor={toggleStore} status={storeStatus} title="SPEICHERRAUM" capacity={storeCap} />
      </group>
      {racks.map((r) => {
        const p = places.get(r.id)
        if (!p) return null
        const dragging = drag?.id === r.id
        return (
          <PlacedRack
            key={r.id}
            rack={r}
            place={dragging ? { x: drag.x, z: drag.z, rotDeg: p.slot ? 0 : p.rotDeg, y: p.y } : p}
            active={r.id === props.rack.id}
            moveMode={moveMode}
            dragging={dragging}
            onGrab={grab}
            onActivate={onActivate}
            props={props}
          />
        )
      })}
      {drag && (
        // unsichtbare Bodenebene fängt die Mausbewegung beim Ziehen
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, (places.get(drag.id)?.y ?? 0) + 0.002, (nd + ROOM_LEN) / 2]}
          onPointerMove={(e) => setDrag((d) => (d ? { ...d, x: e.point.x - d.dx, z: e.point.z - d.dz } : d))}
          onPointerUp={(e) => { e.stopPropagation(); release() }}
        >
          <planeGeometry args={[60, 60]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      <WalkControls nd={nd} obstacles={obstacles} upper={upper} gallery={gallery} zones={walkZones(geo)} upperZones={storageZones(st)} stand={stand} grabbing={grabbing} />
    </Canvas>
    {notice && <div className="room-notice glass" role="status">{notice}</div>}
    </>
  )
}

/** Schatten nur bei Änderungen aktualisieren; danach noch kurz weiter (Türen und Auszüge animieren) */
function ShadowsOnDemand({ stamp }: { stamp: string }) {
  const get = useThree((s) => s.get)
  const frames = useRef(90)
  useEffect(() => {
    const { gl } = get()
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => { gl.shadowMap.autoUpdate = true }
  }, [get])
  useEffect(() => { frames.current = 90 }, [stamp])
  useFrame((state) => {
    if (frames.current <= 0) return
    frames.current -= 1
    state.gl.shadowMap.needsUpdate = true
  })
  return null
}

/** Dezente Umgebungs-Map für realistischere Reflexionen (Chrom, Glas, Lack) */
function SceneEnvironment() {
  const get = useThree((s) => s.get)
  useEffect(() => {
    const { gl, scene } = get()
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
    const prev = scene.environment
    scene.environment = env
    scene.environmentIntensity = 0.22
    return () => { scene.environment = prev; env.dispose() }
  }, [get])
  return null
}
