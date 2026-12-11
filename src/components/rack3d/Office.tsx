import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { canvasTex } from './officeScreens'
import * as THREE from 'three'

/*
 * Ausstattung des Büros auf dem Podest: Bildschirmhintergrund mit roter Welle, Gaming-PC mit roten
 * Lüftern, lineare Hängeleuchte, Hochflor-Teppich, Bonsai, Kopfhörer auf Ständer, Makro-Tastenfeld,
 * Stiftebecher und Trennwand für den Doppelarbeitsplatz. Maße in Metern.
 */

const RED = '#ff2a3a'


/** Gaming-PC: schwarzes Gehäuse mit Glasseite, drei roten Ringlüftern vorn; Front nach +z */
export function GamingPc({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const w = 0.23, h = 0.48, d = 0.46
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#0b0b0d" metalness={0.4} roughness={0.35} />
      </mesh>
      {/* Glasseite mit Innenleben */}
      <mesh position={[-w / 2 - 0.001, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d - 0.03, h - 0.03]} />
        <meshStandardMaterial color="#2a0b0e" emissive="#ff2a3a" emissiveIntensity={0.35} transparent opacity={0.85} roughness={0.1} />
      </mesh>
      <mesh position={[-w / 2 + 0.06, h * 0.62, 0.02]}>
        <boxGeometry args={[0.02, 0.1, 0.24]} />
        <meshStandardMaterial color="#1a1a1c" metalness={0.6} />
      </mesh>
      {/* drei Lüfter mit roten Ringen */}
      {[0.12, 0.26, 0.4].map((y) => (
        <group key={y} position={[0, y, d / 2 + 0.002]}>
          <mesh>
            <ringGeometry args={[0.07, 0.083, 32]} />
            <meshBasicMaterial color={RED} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -0.001]}>
            <circleGeometry args={[0.07, 24]} />
            <meshStandardMaterial color="#111" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.001]}>
            <circleGeometry args={[0.02, 12]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, h / 2, d / 2 + 0.15]} color={RED} intensity={0.8} distance={1.2} />
    </group>
  )
}

/** Lineare Hängeleuchte: schwarzer Balken mit warmem Lichtband unten, an zwei Seilen */
export function PendantBar({ position, length, drop }: { position: [number, number, number]; length: number; /** Seillänge nach oben bis zur Decke */ drop: number }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[length, 0.05, 0.09]} />
        <meshStandardMaterial color="#0d0d0f" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.026, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[length - 0.04, 0.05]} />
        <meshBasicMaterial color="#fff1dc" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (length / 2 - 0.15), drop / 2, 0]}>
          <cylinderGeometry args={[0.003, 0.003, drop, 6]} />
          <meshStandardMaterial color="#222" />
        </mesh>
      ))}
      <pointLight position={[0, -0.3, 0]} intensity={2.2} distance={3.2} color="#ffe6c8" />
    </group>
  )
}

/** Hochflor-Teppich, dunkelbraun */
export function Rug({ position, size }: { position: [number, number, number]; size: [number, number] }) {
  const tex = useMemo(() => canvasTex(256, 256, (g) => {
    g.fillStyle = '#2a211d'
    g.fillRect(0, 0, 256, 256)
    let v = 5
    const rnd = () => { v = (v * 16807) % 2147483647; return v / 2147483647 }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '70,58,52' : '18,14,12'},${0.3 + rnd() * 0.4})`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2) }
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={[position[0], position[1] + 0.012, position[2]]} receiveShadow>
      <boxGeometry args={[size[0], 0.022, size[1]]} />
      <meshStandardMaterial map={tex} roughness={1} />
    </mesh>
  )
}

/** Bonsai mit rotem Laub in flacher Schale */
export function Bonsai({ position }: { position: [number, number, number] }) {
  const blobs: [number, number, number, number][] = [[0, 0.2, 0, 0.09], [0.09, 0.17, 0.02, 0.07], [-0.08, 0.16, -0.02, 0.07], [0.03, 0.26, -0.03, 0.06], [-0.04, 0.24, 0.04, 0.055]]
  return (
    <group position={position}>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.24, 0.05, 0.14]} />
        <meshStandardMaterial color="#1a1a1c" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[0, 0, 0.2]}>
        <cylinderGeometry args={[0.012, 0.022, 0.14, 8]} />
        <meshStandardMaterial color="#4a3326" roughness={0.9} />
      </mesh>
      {blobs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <icosahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color={i % 2 ? '#a3141f' : '#c42a2a'} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/** Kopfhörer auf Ständer */
export function HeadphoneStand({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.01, 18]} />
        <meshStandardMaterial color="#141416" metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.25, 8]} />
        <meshStandardMaterial color="#141416" metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <torusGeometry args={[0.08, 0.012, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#0e0e10" roughness={0.5} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.08, 0.2, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 0.035, 20]} />
            <meshStandardMaterial color="#0e0e10" roughness={0.5} />
          </mesh>
          <mesh position={[s * 0.019, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.04, 0.004, 6, 20]} />
            <meshBasicMaterial color={RED} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Makro-Tastenfeld mit 15 leuchtenden Tasten */
export function MacroPad({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[-0.25, rotation, 0]}>
      <RoundedBox args={[0.12, 0.03, 0.09]} radius={0.008} position={[0, 0.02, 0]}>
        <meshStandardMaterial color="#141416" roughness={0.5} />
      </RoundedBox>
      {Array.from({ length: 15 }, (_, i) => (
        <mesh key={i} position={[-0.04 + (i % 5) * 0.02, 0.036, -0.025 + Math.floor(i / 5) * 0.025]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.015, 0.018]} />
          <meshBasicMaterial color={['#ff3b4a', '#ffffff', '#4cc3ff'][(i * 7) % 3]} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/** Stiftebecher */
export function PenCup({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.07, 0.1, 0.07]} />
        <meshStandardMaterial color="#111113" roughness={0.5} />
      </mesh>
      {[-0.015, 0.012, 0.0].map((x, i) => (
        <mesh key={i} position={[x, 0.12, (i - 1) * 0.012]} rotation={[0.1 * (i - 1), 0, 0.12 * (i - 1)]}>
          <cylinderGeometry args={[0.004, 0.004, 0.13, 6]} />
          <meshStandardMaterial color={i === 1 ? '#c9a14a' : '#1a1a1c'} />
        </mesh>
      ))}
    </group>
  )
}

/** Trennwand für den Doppelarbeitsplatz (zwischen den Monitoren), rote Lichtkante oben; Länge entlang x */
export function DeskDivider({ position, length }: { position: [number, number, number]; length: number }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[length, 0.4, 0.03]} />
        <meshStandardMaterial color="#141416" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.402, 0]}>
        <boxGeometry args={[length, 0.006, 0.034]} />
        <meshBasicMaterial color={RED} toneMapped={false} />
      </mesh>
    </group>
  )
}
