import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { RoomSettings } from '../../store/useRackStore'
import type { RackModelProps } from './RackModel'
import { RackModel } from './RackModel'
import { rackDimensions } from './geometry'

/*
 * Modellierter Wohnraum (Maße in Metern). Die Schrankwand liegt bei z = 0 und zeigt nach +z,
 * die Fensterfront bei x = WIN_X. Der Schrank steht dort, wo im Vorbild der Fernseher hängt;
 * Wandschränke hängen über ihre Montagehöhe automatisch an der Wand.
 */
const ROOM_H = 3.0
const WALL_X0 = -3.2
const WIN_X = 4.6
const ROOM_D = 6.5

const WALL = '#e9dfd2'
const FLOOR = '#cfc7bc'
const WOOD = '#9b6a3e'
const LOWBOARD = '#2c2a28'
const SOFA = '#ddd3c5'
const LEAF = '#4f6b3a'
const LED = '#ffcf94'

/** deterministischer Zufall, damit Pflanzen bei jedem Rendern gleich aussehen */
function seeded(seed: number) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function useSkyTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const g = c.getContext('2d')!
    const sky = g.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, '#7d86a8')
    sky.addColorStop(0.35, '#c9a3a0')
    sky.addColorStop(0.6, '#f3b27a')
    sky.addColorStop(0.72, '#ffcf8a')
    sky.addColorStop(1, '#ffdca6')
    g.fillStyle = sky
    g.fillRect(0, 0, 1024, 512)
    // Sonne knapp über dem Horizont
    const sun = g.createRadialGradient(700, 352, 4, 700, 352, 120)
    sun.addColorStop(0, 'rgba(255,240,200,1)')
    sun.addColorStop(0.15, 'rgba(255,200,120,.8)')
    sun.addColorStop(1, 'rgba(255,170,90,0)')
    g.fillStyle = sun
    g.fillRect(0, 0, 1024, 512)
    // Hügelketten am Horizont
    const hills = (y: number, amp: number, color: string, seed: number) => {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(0, 512)
      for (let x = 0; x <= 1024; x += 8) {
        const h = Math.sin(x * 0.006 + seed) * amp + Math.sin(x * 0.019 + seed * 2) * amp * 0.4 + Math.sin(x * 0.07 + seed) * 2
        g.lineTo(x, y - h)
      }
      g.lineTo(1024, 512)
      g.fill()
    }
    hills(372, 10, '#8f8a8c', 1)
    hills(390, 12, '#6b6a5e', 3)
    hills(420, 8, '#3f4a33', 5)
    hills(470, 6, '#2c3524', 7)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])
}

/** leicht strukturierter Putz bzw. Beton, damit große Flächen nicht flach wirken */
function useNoiseTexture(base: string, amount: number, repeat: number) {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = base
    g.fillRect(0, 0, 256, 256)
    const rnd = seeded(7)
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(rnd() * 255)
      g.fillStyle = `rgba(${v},${v},${v},${amount})`
      g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2)
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat, repeat)
    return tex
  }, [base, amount, repeat])
}

function Strip({ position, size, color = LED, intensity = 3 }: { position: [number, number, number]; size: [number, number, number]; color?: string; intensity?: number }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} />
    </mesh>
  )
}

/** Topfpflanze mit breiten Blättern */
function Plant({ position, height = 1.3, pot = '#5b5650', leaves = 9, seed = 1 }: { position: [number, number, number]; height?: number; pot?: string; leaves?: number; seed?: number }) {
  const items = useMemo(() => {
    const rnd = seeded(seed * 9973)
    return Array.from({ length: leaves }, (_, i) => {
      const a = (i / leaves) * Math.PI * 2 + rnd() * 0.6
      const tilt = 0.35 + rnd() * 0.55
      const h = height * (0.55 + rnd() * 0.45)
      return { a, tilt, h, len: 0.28 + rnd() * 0.16 }
    })
  }, [height, leaves, seed])
  return (
    <group position={position}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.16, 0.44, 32]} />
        <meshStandardMaterial color={pot} roughness={0.85} />
      </mesh>
      {items.map((l, i) => (
        <group key={i} position={[0, 0.4, 0]} rotation={[0, l.a, 0]}>
          <mesh position={[0, l.h / 2, 0]} rotation={[l.tilt * 0.35, 0, 0]}>
            <cylinderGeometry args={[0.008, 0.012, l.h, 6]} />
            <meshStandardMaterial color="#5d7040" />
          </mesh>
          <mesh position={[0, l.h, l.h * 0.17]} rotation={[l.tilt, 0, 0]} scale={[0.11, 0.012, l.len]} castShadow>
            <sphereGeometry args={[1, 16, 8]} />
            <meshStandardMaterial color={LEAF} roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Olivenbaum im großen Kübel */
function Tree({ position }: { position: [number, number, number] }) {
  const crowns = useMemo(() => {
    const rnd = seeded(4242)
    return Array.from({ length: 16 }, () => ({
      p: [(rnd() - 0.5) * 1.1, 1.65 + rnd() * 0.75, (rnd() - 0.5) * 1.1] as [number, number, number],
      r: 0.18 + rnd() * 0.16,
    }))
  }, [])
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.3, 0.6, 32]} />
        <meshStandardMaterial color="#8d867c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0]} rotation={[0, 0, 0.08]} castShadow>
        <cylinderGeometry args={[0.035, 0.06, 1.2, 8]} />
        <meshStandardMaterial color="#5a4632" roughness={0.9} />
      </mesh>
      {crowns.map((c, i) => (
        <mesh key={i} position={c.p} castShadow>
          <icosahedronGeometry args={[c.r, 1]} />
          <meshStandardMaterial color={i % 3 ? '#6b7a4a' : '#59693d'} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Room({ rackX }: { rackX: number }) {
  const sky = useSkyTexture()
  const wallTex = useNoiseTexture(WALL, 0.035, 4)
  const floorTex = useNoiseTexture(FLOOR, 0.05, 6)
  const W = WIN_X - WALL_X0
  const slats = Array.from({ length: 15 }, (_, i) => WALL_X0 + 0.35 + i * 0.075)
  const mullions = [0.05, 1.65, 3.25, 4.85, 6.45]
  const lowX0 = rackX + 0.75
  return (
    <group>
      {/* Boden */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[WALL_X0 + W / 2, 0, ROOM_D / 2]} receiveShadow>
        <planeGeometry args={[W, ROOM_D]} />
        <meshStandardMaterial map={floorTex} roughness={0.32} metalness={0.05} />
      </mesh>
      {/* Teppich */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0.006, 3.3]} receiveShadow>
        <planeGeometry args={[3.6, 2.8]} />
        <meshStandardMaterial color="#d9cfc0" roughness={1} />
      </mesh>
      {/* Schrankwand, Seitenwand links, Decke */}
      <mesh position={[WALL_X0 + W / 2, ROOM_H / 2, 0]} receiveShadow>
        <planeGeometry args={[W, ROOM_H]} />
        <meshStandardMaterial map={wallTex} roughness={0.95} />
      </mesh>
      <mesh position={[WALL_X0, ROOM_H / 2, ROOM_D / 2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[ROOM_D, ROOM_H]} />
        <meshStandardMaterial map={wallTex} roughness={0.95} />
      </mesh>
      <mesh position={[WALL_X0 + W / 2, ROOM_H, ROOM_D / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, ROOM_D]} />
        <meshStandardMaterial color="#efe8de" roughness={1} />
      </mesh>
      {/* Lichtvoute oben an der Wand und Deckenschienen */}
      <Strip position={[WALL_X0 + W / 2, ROOM_H - 0.04, 0.05]} size={[W, 0.02, 0.02]} intensity={2.4} />
      {[1.0, 3.4].map((x) => (
        <group key={x}>
          <mesh position={[x, ROOM_H - 0.01, ROOM_D / 2]}>
            <boxGeometry args={[0.06, 0.02, ROOM_D - 0.6]} />
            <meshStandardMaterial color="#15161a" />
          </mesh>
          {[0.8, 2.0, 3.2, 4.4, 5.6].map((z) => <Strip key={z} position={[x, ROOM_H - 0.025, z]} size={[0.03, 0.01, 0.12]} color="#fff2dc" intensity={4} />)}
        </group>
      ))}
      {/* Holzlamellen */}
      <mesh position={[WALL_X0 + 0.9, ROOM_H / 2, 0.01]}>
        <planeGeometry args={[1.25, ROOM_H]} />
        <meshStandardMaterial color="#3a2a1d" roughness={1} />
      </mesh>
      {slats.map((x) => (
        <mesh key={x} position={[x, ROOM_H / 2, 0.035]} castShadow receiveShadow>
          <boxGeometry args={[0.04, ROOM_H, 0.045]} />
          <meshStandardMaterial color={WOOD} roughness={0.7} />
        </mesh>
      ))}
      <pointLight position={[WALL_X0 + 0.9, 0.3, 0.3]} intensity={1.2} distance={2.5} color={LED} />
      {/* Schwebendes Lowboard mit Lichtleiste darunter */}
      <group position={[lowX0, 0, 0]}>
        <mesh position={[1.3, 0.42, 0.22]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 0.34, 0.44]} />
          <meshStandardMaterial color={LOWBOARD} roughness={0.55} metalness={0.1} />
        </mesh>
        {[0.65, 1.3, 1.95].map((x) => (
          <mesh key={x} position={[x, 0.42, 0.443]}>
            <boxGeometry args={[0.004, 0.3, 0.002]} />
            <meshStandardMaterial color="#141312" />
          </mesh>
        ))}
        <Strip position={[1.3, 0.245, 0.3]} size={[2.5, 0.01, 0.02]} intensity={3} />
        <pointLight position={[1.3, 0.15, 0.4]} intensity={1.4} distance={1.8} color={LED} />
        <mesh position={[0.25, 0.68, 0.22]}>
          <sphereGeometry args={[0.09, 24, 16]} />
          <meshStandardMaterial color="#fff0d0" emissive="#ffc77a" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        <pointLight position={[0.25, 0.75, 0.35]} intensity={0.8} distance={1.6} color="#ffc77a" />
        <mesh position={[0.6, 0.71, 0.2]} castShadow>
          <sphereGeometry args={[0.13, 24, 16]} />
          <meshStandardMaterial color="#1b1b1c" roughness={0.4} />
        </mesh>
        <mesh position={[2.35, 0.67, 0.2]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.16, 20]} />
          <meshStandardMaterial color="#e7e1d6" roughness={0.5} />
        </mesh>
      </group>
      {/* Fensterfront mit Abendhimmel */}
      <mesh position={[WIN_X + 9, 2.2, ROOM_D / 2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[34, 17]} />
        <meshBasicMaterial map={sky} toneMapped={false} />
      </mesh>
      {mullions.map((z) => (
        <mesh key={z} position={[WIN_X, ROOM_H / 2, z]}>
          <boxGeometry args={[0.06, ROOM_H, 0.06]} />
          <meshStandardMaterial color="#121315" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[WIN_X, 0.02, ROOM_D / 2]}>
        <boxGeometry args={[0.08, 0.04, ROOM_D]} />
        <meshStandardMaterial color="#121315" />
      </mesh>
      <mesh position={[WIN_X, ROOM_H - 0.03, ROOM_D / 2]}>
        <boxGeometry args={[0.08, 0.06, ROOM_D]} />
        <meshStandardMaterial color="#121315" />
      </mesh>
      {/* Sofa (L-Form), Kissen, Couchtisch mit Kerze */}
      <group>
        <RoundedBox args={[2.8, 0.42, 0.95]} radius={0.08} position={[2.1, 0.21, 4.85]} castShadow receiveShadow>
          <meshStandardMaterial color={SOFA} roughness={0.95} />
        </RoundedBox>
        <RoundedBox args={[2.8, 0.36, 0.22]} radius={0.08} position={[2.1, 0.58, 5.24]} castShadow>
          <meshStandardMaterial color={SOFA} roughness={0.95} />
        </RoundedBox>
        <RoundedBox args={[0.95, 0.42, 2.0]} radius={0.08} position={[3.98, 0.21, 3.4]} castShadow receiveShadow>
          <meshStandardMaterial color={SOFA} roughness={0.95} />
        </RoundedBox>
        <RoundedBox args={[0.5, 0.42, 0.18]} radius={0.06} position={[1.25, 0.6, 5.05]} rotation={[-0.25, 0.1, 0]} castShadow>
          <meshStandardMaterial color="#b9a990" roughness={1} />
        </RoundedBox>
        <RoundedBox args={[0.5, 0.42, 0.18]} radius={0.06} position={[1.85, 0.6, 5.05]} rotation={[-0.25, -0.08, 0]} castShadow>
          <meshStandardMaterial color="#b9a990" roughness={1} />
        </RoundedBox>
        <RoundedBox args={[1.25, 0.34, 0.85]} radius={0.03} position={[2.0, 0.17, 3.0]} castShadow receiveShadow>
          <meshStandardMaterial color="#cdc4b6" roughness={0.8} />
        </RoundedBox>
        <mesh position={[2.15, 0.39, 3.0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.1, 20]} />
          <meshStandardMaterial color="#fff3dc" emissive="#ffb85c" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
        <pointLight position={[2.15, 0.6, 3.0]} intensity={0.6} distance={1.5} color="#ffb85c" />
      </group>
      {/* Pflanzen */}
      <Plant position={[WALL_X0 + 0.25, 0, 0.45]} height={1.5} seed={3} />
      <Plant position={[WIN_X - 0.45, 0, 0.55]} height={1.2} seed={5} pot="#4a4744" />
      <Tree position={[WIN_X - 0.6, 0, 5.7]} />
    </group>
  )
}

export function RoomScene({ room, ...props }: RackModelProps & { room: RoomSettings }) {
  const { D, H, lift } = rackDimensions(props.rack)
  const rackX = room.wallOffset ?? 0
  const z = D / 2 + 0.03
  // sehr hohe Wandschränke so weit absenken, dass sie unter die Decke passen
  const dropY = lift > 0.2 ? Math.max(-lift + 0.05, Math.min(0, ROOM_H - 0.15 - (lift + H))) : 0
  const centerY = Math.min(lift + dropY + H / 2, 1.5)
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [rackX - 1.6, 1.6, z + 5.4], fov: 56, near: 0.05, far: 80 }}
      gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      fallback={<div className="canvas-fallback">WebGL wird von diesem Browser nicht unterstützt.</div>}
    >
      <color attach="background" args={['#1a1410']} />
      {/* Abendstimmung: warme Sonne durch die Fensterfront, weiches Raumlicht */}
      <hemisphereLight args={['#ffe8d0', '#6b5a48', 0.9]} />
      <ambientLight intensity={0.35} color="#ffe6cc" />
      <directionalLight
        position={[WIN_X + 6, 2.6, 2.2]}
        intensity={2.6}
        color="#ffb877"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={5}
        shadow-camera-bottom={-3}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[rackX + 2, 2.5, 5]} intensity={0.7} color="#fff4e6" />
      <Room rackX={rackX} />
      <group position={[rackX, dropY, z]}>
        <RackModel {...props} />
        {lift < 0.2 && <ContactShadows position={[0, 0.004, 0]} opacity={0.5} scale={2.4} blur={2.4} far={1.2} color="#2a1e14" />}
      </group>
      <OrbitControls
        makeDefault
        target={[rackX + 1.15, centerY - 0.1, z + 0.6]}
        minDistance={1}
        maxDistance={6.5}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minAzimuthAngle={-1.25}
        maxAzimuthAngle={1.25}
        enableDamping
      />
    </Canvas>
  )
}
