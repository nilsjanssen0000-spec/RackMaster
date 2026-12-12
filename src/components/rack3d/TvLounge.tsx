import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { canvasTex } from './officeScreens'
import { TV_LOUNGE } from './tvLoungeSize'

/*
 * TV-Ecke: Flatscreen an der Wand mit Bild, flaches Lowboard mit roter LED-Kante, große Stoffcouch mit
 * Kissen und Plaid, Couchtisch aus Eiche mit schwarzem Gestell, Teppich. Ursprung an der Wand (Boden), Raum in −z.
 */

const RED = '#ff2a3a'
const FABRIC = '#6e6862'

/** Bild auf dem Fernseher: Abendlandschaft mit Bergen und See */
function useTvPicture() {
  const tex = useMemo(() => canvasTex(1024, 576, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 360)
    sky.addColorStop(0, '#1b2140')
    sky.addColorStop(0.55, '#c4566a')
    sky.addColorStop(1, '#f4a259')
    g.fillStyle = sky
    g.fillRect(0, 0, 1024, 576)
    g.fillStyle = '#ffe3b0'
    g.beginPath(); g.arc(640, 330, 46, 0, Math.PI * 2); g.fill()
    const ridge = (y: number, amp: number, color: string, seed: number) => {
      g.fillStyle = color
      g.beginPath(); g.moveTo(0, 576)
      for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y - Math.abs(Math.sin(x * 0.006 + seed) * amp + Math.sin(x * 0.021 + seed * 2) * amp * 0.35))
      g.lineTo(1024, 576); g.fill()
    }
    ridge(360, 120, '#4a2c4f', 1)
    ridge(390, 80, '#2a1c33', 3)
    const lake = g.createLinearGradient(0, 400, 0, 576)
    lake.addColorStop(0, '#d9786a')
    lake.addColorStop(1, '#141625')
    g.fillStyle = lake
    g.fillRect(0, 400, 1024, 176)
    g.fillStyle = 'rgba(255,227,176,0.5)'
    for (let i = 0; i < 9; i++) g.fillRect(600 - i * 6, 410 + i * 14, 80 + i * 12, 3)
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function Cushion({ position, size, rotation = [0, 0, 0], color = FABRIC }: { position: [number, number, number]; size: [number, number, number]; rotation?: [number, number, number]; color?: string }) {
  return (
    <RoundedBox args={size} radius={Math.min(...size) * 0.3} smoothness={3} position={position} rotation={rotation} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.95} />
    </RoundedBox>
  )
}

export function TvLounge({ position }: { position: [number, number, number] }) {
  const pic = useTvPicture()
  const { tv, lowboard: lb, couch: c, table: t, rug } = TV_LOUNGE
  const seatW = (c.w - 0.36) / 3
  return (
    <group position={position}>
      {/* Teppich */}
      <mesh position={[0, 0.011, -rug.z]} receiveShadow>
        <boxGeometry args={[rug.w, 0.02, rug.d]} />
        <meshStandardMaterial color="#8a8279" roughness={1} />
      </mesh>
      <mesh position={[0, 0.022, -rug.z]}>
        <boxGeometry args={[rug.w - 0.16, 0.004, rug.d - 0.16]} />
        <meshStandardMaterial color="#9a9288" roughness={1} />
      </mesh>

      {/* Flatscreen an der Wand */}
      <group position={[0, tv.bottom + tv.h / 2, -0.05]}>
        <mesh castShadow>
          <boxGeometry args={[tv.w, tv.h, tv.d]} />
          <meshStandardMaterial color="#0a0a0b" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -tv.d / 2 - 0.001]}>
          <planeGeometry args={[tv.w - 0.02, tv.h - 0.02]} />
          <meshStandardMaterial color="#000" />
        </mesh>
        <mesh position={[0, 0, -tv.d / 2 - 0.002]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[tv.w - 0.024, tv.h - 0.024]} />
          <meshStandardMaterial map={pic} emissive="#ffffff" emissiveMap={pic} emissiveIntensity={0.85} roughness={0.15} toneMapped={false} />
        </mesh>
        {/* rotes Ambilight hinter dem Gerät */}
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[tv.w + 0.18, tv.h + 0.18]} />
          <meshBasicMaterial color={RED} transparent opacity={0.22} toneMapped={false} />
        </mesh>
      </group>

      {/* Lowboard mit Soundbar */}
      <group position={[0, 0, -lb.d / 2 - 0.02]}>
        <Box position={[0, 0.16 + lb.h / 2 - 0.08, 0]} size={[lb.w, lb.h - 0.16, lb.d]} color="#141416" />
        {[-1, 0, 1].map((k) => <Box key={k} position={[k * lb.w / 3, 0.16 + (lb.h - 0.16) / 2, -lb.d / 2 - 0.002]} size={[lb.w / 3 - 0.012, lb.h - 0.18, 0.004]} color="#1c1c1f" />)}
        <mesh position={[0, 0.15, -lb.d / 2 + 0.02]}>
          <boxGeometry args={[lb.w - 0.04, 0.008, 0.008]} />
          <meshBasicMaterial color={RED} toneMapped={false} />
        </mesh>
        {[-1, 1].map((s) => <Box key={s} position={[s * (lb.w / 2 - 0.12), 0.075, 0]} size={[0.04, 0.15, lb.d - 0.06]} color="#0c0c0d" />)}
        <Box position={[0, lb.h + 0.035, -0.02]} size={[1.1, 0.07, 0.11]} color="#101012" />
        <Box position={[0, lb.h + 0.035, -0.076]} size={[1.08, 0.06, 0.002]} color="#2a2a2e" />
        {/* Spielkonsole und Pflanze */}
        <Box position={[-0.78, lb.h + 0.04, 0]} size={[0.3, 0.08, 0.26]} color="#e8e8ea" />
        <mesh position={[0.82, lb.h + 0.09, 0]}>
          <cylinderGeometry args={[0.07, 0.06, 0.18, 20]} />
          <meshStandardMaterial color="#d8d2c8" roughness={0.5} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0.82 + Math.cos(i * 1.3) * 0.05, lb.h + 0.27, Math.sin(i * 1.3) * 0.05]} rotation={[Math.sin(i) * 0.4, 0, Math.cos(i) * 0.4]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <meshStandardMaterial color="#3f6b3a" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Couch: Rücken zum Raum, Blick zur Wand */}
      <group position={[0, 0, -c.z]}>
        {/* Sockel und Füße */}
        <Cushion position={[0, 0.2, 0]} size={[c.w, 0.24, c.d]} />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Box key={`${sx}${sz}`} position={[sx * (c.w / 2 - 0.08), 0.04, sz * (c.d / 2 - 0.08)]} size={[0.05, 0.08, 0.05]} color="#111" />))}
        {/* Rückenlehne (zum Raum, −z) */}
        <Cushion position={[0, (c.backH + 0.1) / 2, -c.d / 2 + 0.1]} size={[c.w, c.backH - 0.1, 0.2]} />
        {/* Armlehnen */}
        {[-1, 1].map((s) => <Cushion key={s} position={[s * (c.w / 2 - 0.09), 0.43, 0]} size={[0.18, 0.3, c.d]} />)}
        {/* Sitz- und Rückenkissen */}
        {[-1, 0, 1].map((k) => (
          <group key={k} position={[k * seatW, 0, 0]}>
            <Cushion position={[0, c.seatH, 0.08]} size={[seatW - 0.02, 0.14, c.d - 0.26]} color="#7a746d" />
            <Cushion position={[0, 0.62, -c.d / 2 + 0.27]} size={[seatW - 0.04, 0.4, 0.16]} rotation={[0.18, 0, 0]} color="#7a746d" />
          </group>
        ))}
        {/* Zierkissen und Plaid */}
        <Cushion position={[-c.w / 2 + 0.38, 0.6, -0.15]} size={[0.42, 0.38, 0.12]} rotation={[0.25, 0.35, 0]} color="#8f1d26" />
        <Cushion position={[c.w / 2 - 0.38, 0.6, -0.15]} size={[0.42, 0.38, 0.12]} rotation={[0.25, -0.35, 0]} color="#c9c2b6" />
        <Cushion position={[c.w / 2 - 0.55, c.seatH + 0.08, 0.15]} size={[0.5, 0.03, 0.6]} rotation={[0, 0.2, 0]} color="#7d1820" />
      </group>

      {/* Couchtisch: Eichenplatte auf schwarzem Rahmen, Fernbedienung und Schale */}
      <group position={[0, 0, -t.z]}>
        <RoundedBox args={[t.w, 0.04, t.d]} radius={0.015} position={[0, t.h - 0.02, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#a7794e" roughness={0.55} />
        </RoundedBox>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * (t.w / 2 - 0.08), 0, 0]}>
            <Box position={[0, (t.h - 0.04) / 2, 0]} size={[0.03, t.h - 0.04, t.d - 0.1]} color="#111" metalness={0.6} />
          </group>
        ))}
        <Box position={[0, 0.1, 0]} size={[t.w - 0.2, 0.02, t.d - 0.16]} color="#111" metalness={0.6} />
        <Box position={[-0.3, t.h + 0.008, 0.08]} size={[0.05, 0.016, 0.18]} color="#151517" />
        <mesh position={[0.25, t.h + 0.03, -0.05]}>
          <cylinderGeometry args={[0.15, 0.09, 0.06, 32]} />
          <meshStandardMaterial color="#1a1a1c" roughness={0.3} />
        </mesh>
        {[[0.21, -0.03], [0.29, -0.08], [0.24, -0.11]].map(([x, z], i) => (
          <mesh key={i} position={[x, t.h + 0.07, z]}>
            <sphereGeometry args={[0.035, 14, 10]} />
            <meshStandardMaterial color={i === 1 ? '#c9b040' : RED} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Box({ position, size, color, metalness = 0.2, roughness = 0.5 }: { position: [number, number, number]; size: [number, number, number]; color: string; metalness?: number; roughness?: number }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  )
}
