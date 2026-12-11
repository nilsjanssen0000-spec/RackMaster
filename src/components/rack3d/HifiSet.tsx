import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RECEIVER, SPEAKER } from './hifiSize'

/*
 * Musikanlage am USM-Sideboard: zwei Standlautsprecher (nach Monitor Audio Platinum 200 3G, Klavierlack
 * schwarz, 3-Wege mit gefaltetem Hochtöner, 4"-Mitteltöner und zwei Tieftönern, Ausleger-Füße), ein
 * Netzwerk-Stereo-Receiver (nach Yamaha R-N2000A, 435 × 157 × 473 mm, Silberfront mit zwei beleuchteten
 * Pegelanzeigen) und ein aufgeklapptes MacBook, das die Musik steuert. Maße in Metern, Front nach +z.
 */

const MACBOOK = { w: 0.312, d: 0.221, t: 0.0155 }

const PIANO = '#07080a'
const SILVER = '#c9ccd0'

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Membran eines Konus-Treibers: Korb, Sicke, Membran, Staubkappe (zeigt nach +z) */
function Driver({ r, y }: { r: number; y: number }) {
  return (
    <group position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh position={[0, 0.002, 0]}>
        <cylinderGeometry args={[r + 0.012, r + 0.012, 0.006, 40]} />
        <meshStandardMaterial color="#1b1c1f" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.006, 0]}>
        <cylinderGeometry args={[r, r, 0.004, 40]} />
        <meshStandardMaterial color="#25272b" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.0, 0]}>
        <coneGeometry args={[r * 0.86, r * 0.35, 40, 1, true]} />
        <meshStandardMaterial color="#3a3d42" metalness={0.55} roughness={0.32} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.004, 0]} scale={[1, 0.45, 1]}>
        <sphereGeometry args={[r * 0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#4a4e55" metalness={0.7} roughness={0.25} />
      </mesh>
    </group>
  )
}

function Speaker({ position }: { position: [number, number, number] }) {
  const { h, w, d, cabW, cabD } = SPEAKER
  const lift = 0.06
  const cabH = h - lift
  return (
    <group position={position}>
      {/* Ausleger-Füße mit Spikes */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 0.03, s * (d / 2 - 0.03)]} castShadow>
            <boxGeometry args={[w, 0.022, 0.05]} />
            <meshStandardMaterial color="#141518" metalness={0.8} roughness={0.25} />
          </mesh>
          {[-1, 1].map((t) => (
            <mesh key={t} position={[t * (w / 2 - 0.02), 0.01, s * (d / 2 - 0.03)]}>
              <coneGeometry args={[0.012, 0.02, 12]} />
              <meshStandardMaterial color="#b7bbc1" metalness={1} roughness={0.2} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Gehäuse in Klavierlack, leicht gebogene Schallwand */}
      <mesh position={[0, lift + cabH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[cabW, cabH, cabD]} />
        <meshPhysicalMaterial color={PIANO} roughness={0.12} metalness={0.1} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      <group position={[0, lift, cabD / 2 + 0.001]}>
        {/* gefalteter Hochtöner in rechteckiger Blende */}
        <mesh position={[0, cabH - 0.12, 0.004]}>
          <boxGeometry args={[0.07, 0.07, 0.008]} />
          <meshStandardMaterial color="#1b1c1f" metalness={0.7} roughness={0.3} />
        </mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[0, cabH - 0.12 - 0.024 + i * 0.008, 0.009]}>
            <boxGeometry args={[0.042, 0.003, 0.003]} />
            <meshStandardMaterial color="#9aa0a8" metalness={0.9} roughness={0.25} />
          </mesh>
        ))}
        <Driver r={0.045} y={cabH - 0.24} />
        <Driver r={0.072} y={cabH - 0.43} />
        <Driver r={0.072} y={cabH - 0.63} />
        {/* Markenschild unten */}
        <mesh position={[0, 0.06, 0.003]}>
          <boxGeometry args={[0.05, 0.008, 0.004]} />
          <meshStandardMaterial color="#c0c4ca" metalness={1} roughness={0.2} />
        </mesh>
      </group>
    </group>
  )
}

function useVuTexture() {
  const tex = useMemo(() => canvasTexture(256, 160, (g) => {
    const bg = g.createRadialGradient(128, 150, 10, 128, 150, 190)
    bg.addColorStop(0, '#fff1c8')
    bg.addColorStop(1, '#e2b86a')
    g.fillStyle = bg
    g.fillRect(0, 0, 256, 160)
    g.strokeStyle = '#2a2116'
    g.lineWidth = 2
    g.beginPath()
    g.arc(128, 175, 120, Math.PI * 1.2, Math.PI * 1.8)
    g.stroke()
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 1.2 + (i / 10) * Math.PI * 0.6
      g.strokeStyle = i >= 8 ? '#b01818' : '#2a2116'
      g.beginPath()
      g.moveTo(128 + Math.cos(a) * 112, 175 + Math.sin(a) * 112)
      g.lineTo(128 + Math.cos(a) * 128, 175 + Math.sin(a) * 128)
      g.stroke()
    }
    g.font = '600 18px system-ui, sans-serif'
    g.fillStyle = '#2a2116'
    g.textAlign = 'center'
    g.fillText('VU', 128, 120)
    // Zeiger
    g.strokeStyle = '#111'
    g.lineWidth = 2.5
    g.beginPath()
    g.moveTo(128, 175)
    const a = Math.PI * 1.43
    g.lineTo(128 + Math.cos(a) * 125, 175 + Math.sin(a) * 125)
    g.stroke()
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function useDisplayTexture() {
  const tex = useMemo(() => canvasTexture(512, 96, (g) => {
    g.fillStyle = '#05060a'
    g.fillRect(0, 0, 512, 96)
    g.fillStyle = '#d8ecff'
    g.font = '500 30px system-ui, sans-serif'
    g.fillText('NET  ▶  Now Playing', 22, 42)
    g.font = '400 22px system-ui, sans-serif'
    g.fillStyle = '#8fb4d8'
    g.fillText('192 kHz / 24 bit · Vol -28.5 dB', 22, 78)
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function Knob({ x, y, r, depth = 0.025 }: { x: number; y: number; r: number; depth?: number }) {
  return (
    <mesh position={[x, y, depth / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[r, r, depth, 32]} />
      <meshStandardMaterial color="#d6d9dd" metalness={1} roughness={0.22} />
    </mesh>
  )
}

function Receiver({ position }: { position: [number, number, number] }) {
  const { w, h, d } = RECEIVER
  const vu = useVuTexture()
  const disp = useDisplayTexture()
  const feet = 0.018
  const bh = h - feet
  return (
    <group position={position}>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.05), feet / 2, sz * (d / 2 - 0.06)]}>
          <cylinderGeometry args={[0.03, 0.03, feet, 20]} />
          <meshStandardMaterial color={SILVER} metalness={1} roughness={0.25} />
        </mesh>
      )))}
      {/* Gehäuse: Seiten und Deckel in Klavierlack */}
      <mesh position={[0, feet + bh / 2, -0.008]} castShadow receiveShadow>
        <boxGeometry args={[w, bh, d - 0.016]} />
        <meshPhysicalMaterial color={PIANO} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      {/* gebürstete Alu-Front */}
      <group position={[0, feet, d / 2 - 0.016]}>
        <mesh position={[0, bh / 2, 0.008]} castShadow>
          <boxGeometry args={[w, bh, 0.016]} />
          <meshStandardMaterial color={SILVER} metalness={0.85} roughness={0.32} />
        </mesh>
        <group position={[0, 0, 0.0165]}>
          {/* zwei beleuchtete Pegelanzeigen */}
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.085, bh - 0.045, 0]}>
              <mesh position={[0, 0, -0.001]}>
                <boxGeometry args={[0.112, 0.064, 0.002]} />
                <meshStandardMaterial color="#111" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0, 0.0005]}>
                <planeGeometry args={[0.1, 0.055]} />
                <meshBasicMaterial map={vu} toneMapped={false} />
              </mesh>
            </group>
          ))}
          {/* Display */}
          <mesh position={[0, bh - 0.098, 0.0005]}>
            <planeGeometry args={[0.15, 0.028]} />
            <meshBasicMaterial map={disp} toneMapped={false} />
          </mesh>
          {/* Eingangswahl links, Lautstärke rechts, Klangregler unten */}
          <Knob x={-w / 2 + 0.055} y={bh - 0.07} r={0.026} />
          <Knob x={w / 2 - 0.06} y={bh - 0.07} r={0.034} depth={0.03} />
          {[-0.12, -0.06, 0, 0.06, 0.12].map((x) => <Knob key={x} x={x} y={0.028} r={0.009} depth={0.014} />)}
          {/* Netzschalter und Kopfhörerbuchse */}
          <Knob x={-w / 2 + 0.03} y={0.028} r={0.008} depth={0.01} />
          <mesh position={[w / 2 - 0.035, 0.028, 0.001]}>
            <circleGeometry args={[0.006, 20]} />
            <meshStandardMaterial color="#0c0c0d" />
          </mesh>
        </group>
      </group>
    </group>
  )
}

function useMusicScreen() {
  const tex = useMemo(() => canvasTexture(640, 416, (g) => {
    g.fillStyle = '#121216'
    g.fillRect(0, 0, 640, 416)
    // Seitenleiste
    g.fillStyle = '#1c1c22'
    g.fillRect(0, 0, 150, 416)
    g.fillStyle = '#8a8a96'
    g.font = '500 15px system-ui, sans-serif'
    ;['Jetzt hören', 'Entdecken', 'Radio', 'Mediathek', 'Playlists'].forEach((t, i) => g.fillText(t, 18, 48 + i * 30))
    // Cover
    const cv = g.createLinearGradient(190, 40, 390, 240)
    cv.addColorStop(0, '#ff2a3a')
    cv.addColorStop(0.5, '#7a1030')
    cv.addColorStop(1, '#1a0b2a')
    g.fillStyle = cv
    g.beginPath()
    g.roundRect(190, 40, 200, 200, 12)
    g.fill()
    g.fillStyle = '#f2f2f5'
    g.font = '700 22px system-ui, sans-serif'
    g.fillText('Night Drive', 412, 110)
    g.fillStyle = '#9a9aa6'
    g.font = '400 16px system-ui, sans-serif'
    g.fillText('Album · 2026', 412, 138)
    g.fillText('Ausgabe: Yamaha R-N2000A', 412, 166)
    // Fortschritt und Steuerung
    g.fillStyle = '#34343c'
    g.fillRect(190, 290, 410, 5)
    g.fillStyle = '#ff2a3a'
    g.fillRect(190, 290, 160, 5)
    g.fillStyle = '#f2f2f5'
    g.beginPath()
    g.moveTo(385, 318)
    g.lineTo(385, 350)
    g.lineTo(412, 334)
    g.closePath()
    g.fill()
    g.fillRect(320, 322, 4, 24)
    g.fillRect(326, 322, 4, 24)
    g.fillRect(470, 322, 4, 24)
    g.fillRect(476, 322, 4, 24)
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** MacBook, aufgeklappt (Bildschirm etwa 110° geöffnet), zeigt die Musik-App */
/** Tastatur: dunkle Tasten auf Alu, 6 Reihen */
function useKeyboardTexture() {
  const tex = useMemo(() => canvasTexture(512, 176, (g) => {
    g.fillStyle = '#1b1c1f'
    g.fillRect(0, 0, 512, 176)
    g.fillStyle = '#0b0b0d'
    const rows = [14, 14, 14, 13, 12, 10]
    rows.forEach((n, r) => {
      const y = 6 + r * 28
      const kh = r === 0 ? 14 : 24
      const kw = (500 - (n - 1) * 4) / n
      for (let i = 0; i < n; i++) {
        // Leertaste in der untersten Reihe breiter
        if (r === 5 && i === 4) { g.fillRect(6 + i * (kw + 4), y, kw * 3 + 8, kh); i += 2; continue }
        g.fillRect(6 + i * (kw + 4), y, kw, kh)
      }
    })
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** MacBook (14", Alu silber), aufgeklappt; Ursprung = Mitte der Unterseite, Scharnier hinten (-z) */
function MacBook({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const { w, d, t } = MACBOOK
  const screen = useMusicScreen()
  const keys = useKeyboardTexture()
  const lidT = 0.006
  const ALU = '#b9bcc1'
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Unterteil */}
      <mesh position={[0, t / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, t, d]} />
        <meshStandardMaterial color={ALU} metalness={0.75} roughness={0.32} />
      </mesh>
      {/* Tastatur und Trackpad */}
      <mesh position={[0, t + 0.0006, -d / 2 + 0.018 + 0.045]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w - 0.05, 0.09]} />
        <meshStandardMaterial map={keys} roughness={0.7} />
      </mesh>
      <mesh position={[0, t + 0.0006, d / 2 - 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.13, 0.08]} />
        <meshStandardMaterial color="#a9acb1" metalness={0.6} roughness={0.22} />
      </mesh>
      {/* Deckel: Scharnier an der Hinterkante, ca. 105° geöffnet */}
      <group position={[0, t, -d / 2]} rotation={[-0.26, 0, 0]}>
        <mesh position={[0, d / 2, -lidT / 2]} castShadow>
          <boxGeometry args={[w, d, lidT]} />
          <meshStandardMaterial color={ALU} metalness={0.75} roughness={0.32} />
        </mesh>
        <mesh position={[0, d / 2, 0.0005]}>
          <planeGeometry args={[w - 0.006, d - 0.006]} />
          <meshStandardMaterial color="#050506" roughness={0.2} />
        </mesh>
        <mesh position={[0, d / 2 + 0.002, 0.001]}>
          <planeGeometry args={[w - 0.016, d - 0.026]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Anlage relativ zum Sideboard: Ursprung = Mitte der Sideboard-Vorderkante am Boden (Wand bei z = 0).
 * sideW = Breite des Sideboards, top = Höhe der Abdeckung, depth = Lage der Sideboard-Vorderkante (z).
 */
export function HifiSet({ sideW, top, depth }: { sideW: number; top: number; depth: number }) {
  const sx = sideW / 2 + 0.06 + SPEAKER.w / 2
  // Receiver 3 cm hinter der Sideboard-Vorderkante, ganz auf der Abdeckung
  const rz = Math.max(RECEIVER.d / 2 + 0.03, depth - RECEIVER.d / 2 - 0.03)
  return (
    <group>
      {[-1, 1].map((s) => <Speaker key={s} position={[s * sx, 0, SPEAKER.d / 2 + 0.06]} />)}
      <Receiver position={[0, top, rz]} />
      <MacBook position={[0, top + RECEIVER.h, rz + 0.06]} />
    </group>
  )
}
