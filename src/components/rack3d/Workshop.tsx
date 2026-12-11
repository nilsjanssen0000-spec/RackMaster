import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ISLAND, PEG_W, SHELF_RUN, STOOLS } from './workshopSize'

/*
 * Server-Werkstatt: Werkbank-Insel mit Lochwand, Werkzeug und Messgeräten, darüber eine abgehängte Ablage
 * mit Hängepflanzen und roter LED-Kante; dazu Regale mit Lagerboxen und ein 3D-Drucker.
 * Maße in Metern, Ursprung jeweils am Boden in der Mitte.
 */

const RED = '#ff1a2e'
const BLACK = '#121214'
const STEEL = '#1b1c1f'


function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

function useTextures() {
  const tex = useMemo(() => ({
    // Lochwand: schwarz mit Lochraster
    peg: canvasTexture(256, 256, (g) => {
      g.fillStyle = '#141416'
      g.fillRect(0, 0, 256, 256)
      g.fillStyle = '#030303'
      for (let y = 16; y < 256; y += 32) for (let x = 16; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill() }
    }, [PEG_W * 4, 4]),
    // Arbeitsplatte: Buche-Multiplex in Stäben
    wood: canvasTexture(512, 256, (g) => {
      for (let i = 0; i < 16; i++) {
        const l = 62 + ((i * 37) % 9)
        g.fillStyle = `hsl(30, 45%, ${l - 8}%)`
        g.fillRect(i * 32, 0, 32, 256)
        g.fillStyle = 'rgba(90,55,25,0.12)'
        for (let k = 0; k < 6; k++) g.fillRect(i * 32 + ((k * 7 + i * 3) % 28), 0, 1, 256)
      }
    }, [2, 1]),
    // Schneidematte
    mat: canvasTexture(512, 320, (g) => {
      g.fillStyle = '#1d2321'
      g.fillRect(0, 0, 512, 320)
      g.strokeStyle = 'rgba(160,190,180,0.28)'
      g.lineWidth = 1
      for (let x = 0; x < 512; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 320); g.stroke() }
      for (let y = 0; y < 320; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke() }
    }),
    // Schaltplan auf dem Monitor
    schematic: canvasTexture(512, 300, (g) => {
      g.fillStyle = '#0b1220'
      g.fillRect(0, 0, 512, 300)
      g.fillStyle = '#16213a'
      g.fillRect(0, 0, 90, 300)
      g.strokeStyle = '#e8c35a'
      g.lineWidth = 2
      for (let i = 0; i < 26; i++) {
        const x = 110 + ((i * 53) % 380), y = 30 + ((i * 89) % 240)
        g.strokeRect(x, y, 18 + (i % 3) * 10, 10 + (i % 2) * 8)
        g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x - 20 - (i % 4) * 6, y + 5); g.lineTo(x - 20 - (i % 4) * 6, y + 30); g.stroke()
      }
      g.fillStyle = '#7da7ff'
      for (let i = 0; i < 14; i++) g.fillRect(10, 14 + i * 19, 60 - (i % 4) * 9, 5)
    }),
    // Monitoring-Dashboard (Kurven und Kacheln)
    dash: canvasTexture(512, 300, (g) => {
      g.fillStyle = '#0d0f14'
      g.fillRect(0, 0, 512, 300)
      const cols = ['#ff3b4a', '#4cc3ff', '#7ee08a', '#e8c35a']
      for (let k = 0; k < 4; k++) {
        const x0 = 12 + (k % 2) * 250, y0 = 12 + Math.floor(k / 2) * 144
        g.fillStyle = '#161a22'
        g.fillRect(x0, y0, 238, 132)
        g.strokeStyle = cols[k]
        g.lineWidth = 2
        g.beginPath()
        for (let i = 0; i <= 40; i++) {
          const y = y0 + 90 - 40 * Math.abs(Math.sin(i * 0.37 + k)) - (i * 7 + k * 13) % 17
          if (i) g.lineTo(x0 + 8 + i * 5.5, y); else g.moveTo(x0 + 8, y)
        }
        g.stroke()
        g.fillStyle = '#c8ccd4'
        g.fillRect(x0 + 8, y0 + 8, 60, 6)
      }
    }),
    // Terminal mit Code
    code: canvasTexture(512, 300, (g) => {
      g.fillStyle = '#111317'
      g.fillRect(0, 0, 512, 300)
      const cols = ['#7ee08a', '#c8ccd4', '#ff6b78', '#4cc3ff', '#e8c35a']
      for (let i = 0; i < 22; i++) {
        g.fillStyle = cols[(i * 3) % cols.length]
        const indent = ((i * 7) % 4) * 18
        g.fillRect(14 + indent, 10 + i * 13, 60 + ((i * 53) % 300), 6)
      }
    }),
    // Display Labornetzteil
    psu: canvasTexture(256, 128, (g) => {
      g.fillStyle = '#06121c'
      g.fillRect(0, 0, 256, 128)
      g.fillStyle = '#9fe0ff'
      g.font = 'bold 42px monospace'
      g.fillText('24.00 V', 22, 54)
      g.fillText('0.000 A', 22, 108)
    }),
    // Etiketten der Lagerboxen
    label: canvasTexture(128, 64, (g) => {
      g.fillStyle = '#e9e9e6'
      g.fillRect(0, 0, 128, 64)
      g.fillStyle = '#222'
      g.fillRect(14, 22, 100, 6)
      g.fillRect(14, 36, 64, 6)
    }),
  }), [])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  return tex
}

function useMaterials() {
  const m = useMemo(() => ({
    body: new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.55, metalness: 0.25 }),
    steel: new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.35, metalness: 0.7 }),
    red: new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 3.2, toneMapped: false }),
    white: new THREE.MeshStandardMaterial({ color: '#fff4e6', emissive: '#fff4e6', emissiveIntensity: 2.4, toneMapped: false }),
    box: new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.7 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#4f7a2a', roughness: 0.8, side: THREE.DoubleSide }),
  }), [])
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])
  return m
}

/** Rote Lichtausbreitung auf dem Boden unter LED-Kanten (additiv, ohne echtes Licht) */
function useRedGlow() {
  const t = useMemo(() => canvasTexture(256, 64, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 64)
    gr.addColorStop(0, 'rgba(255,30,50,0)')
    gr.addColorStop(0.5, 'rgba(255,30,50,0.32)')
    gr.addColorStop(1, 'rgba(255,30,50,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 256, 64)
  }), [])
  useEffect(() => () => t.dispose(), [t])
  return t
}

function Glow({ position, size, rotation = 0, tex }: { position: [number, number, number]; size: [number, number]; rotation?: number; tex: THREE.Texture }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, rotation]} renderOrder={1}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

function Screwdriver({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.014, 0.012, 0.11, 10]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.0145, 0.0145, 0.03, 10]} />
        <meshStandardMaterial color="#111" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.13, 6]} />
        <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
      </mesh>
    </group>
  )
}

function Pliers({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.012, -0.05, 0]} rotation={[0, 0, s * 0.18]}>
          <boxGeometry args={[0.014, 0.12, 0.012]} />
          <meshStandardMaterial color="#c7192b" roughness={0.45} />
        </mesh>
      ))}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.022, 0.07, 0.012]} />
        <meshStandardMaterial color="#aeb3b8" metalness={0.9} roughness={0.3} />
      </mesh>
    </group>
  )
}

/** PC-Monitor an einem Lochwand-Arm (lokal: Blick +z) */
function WallMonitor({ position, map, w = 0.62, h = 0.37 }: { position: [number, number, number]; map: THREE.Texture; w?: number; h?: number }) {
  return (
    <group position={position}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[0.08, 0.08, 0.05]} />
        <meshStandardMaterial color="#1a1a1c" metalness={0.6} roughness={0.4} />
      </mesh>
      <RoundedBox args={[w, h, 0.025]} radius={0.006}>
        <meshStandardMaterial color="#0a0a0b" roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.006, 0.0135]}>
        <planeGeometry args={[w - 0.03, h - 0.045]} />
        <meshStandardMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.9} roughness={0.3} />
      </mesh>
    </group>
  )
}

/** Werkzeug, Tapes, Sortimentskasten und drei PC-Monitore an einer Seite der Lochwand (lokal: Wand in der x-y-Ebene, Blick +z) */
function PegboardSide({ tex, m }: { tex: ReturnType<typeof useTextures>; m: ReturnType<typeof useMaterials> }) {
  const colors = ['#e2b007', '#d01d2c', '#e2b007', '#d01d2c', '#1e4fb8', '#e2b007']
  const L = -PEG_W / 2 + 0.15
  const R = PEG_W / 2 - 0.15
  return (
    <group>
      {colors.map((c, i) => <Screwdriver key={i} position={[L + i * 0.075, 0.78, 0.035]} color={c} />)}
      {[0, 1, 2, 3].map((i) => <Pliers key={i} position={[L + i * 0.1, 0.42, 0.03]} />)}
      {/* Hakenleiste mit Lötkolbenspitzen und Pinzetten */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[L + 0.55 + i * 0.05, 0.6, 0.03]}>
          <cylinderGeometry args={[0.004, 0.004, 0.2, 6]} />
          <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
      {/* drei PC-Monitore in der Mitte der Lochwand */}
      <WallMonitor position={[-0.72, 0.6, 0.06]} map={tex.code} />
      <WallMonitor position={[0, 0.62, 0.06]} map={tex.schematic} w={0.78} h={0.44} />
      <WallMonitor position={[0.72, 0.6, 0.06]} map={tex.dash} />
      {/* Klebebänder */}
      {[['#e2b007', R - 0.5], ['#1e4fb8', R - 0.38]].map(([c, x]) => (
        <mesh key={x as number} position={[x as number, 0.9, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.045, 0.022, 10, 24]} />
          <meshStandardMaterial color={c as string} roughness={0.5} />
        </mesh>
      ))}
      {/* Kabelhaken mit Patchkabeln */}
      {['#d01d2c', '#1e4fb8', '#e2b007', '#2fa84f'].map((c, i) => (
        <mesh key={c} position={[R - 0.62 + i * 0.05, 0.62, 0.04]}>
          <torusGeometry args={[0.06, 0.006, 6, 18]} />
          <meshStandardMaterial color={c} roughness={0.5} />
        </mesh>
      ))}
      {/* Sortimentskasten mit kleinen Schubladen */}
      <group position={[R - 0.1, 0.45, 0.06]}>
        <mesh material={m.box}>
          <boxGeometry args={[0.3, 0.3, 0.1]} />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[-0.1 + (i % 3) * 0.1, -0.1 + Math.floor(i / 3) * 0.068, 0.052]}>
            <boxGeometry args={[0.085, 0.055, 0.006]} />
            <meshStandardMaterial color="#dfe2e6" roughness={0.5} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Zusätzliche Arbeitsplatz-Ausstattung auf der Platte (lokal: Platte bei y = 0, Arbeitsseite +z) */
function DeskGear({ tex, m, variant }: { tex: ReturnType<typeof useTextures>; m: ReturnType<typeof useMaterials>; variant: number }) {
  const edge = ISLAND.w / 2
  return (
    <group>
      {/* Tastatur und Maus vor den Monitoren */}
      <mesh position={[variant ? 1.05 : -0.2, 0.012, 0.22]} castShadow>
        <boxGeometry args={[0.44, 0.022, 0.14]} />
        <meshStandardMaterial color="#1b1c1f" roughness={0.6} />
      </mesh>
      <mesh position={[variant ? 1.36 : 0.12, 0.014, 0.22]} scale={[1, 0.6, 1.5]}>
        <sphereGeometry args={[0.03, 14, 10]} />
        <meshStandardMaterial color="#1b1c1f" roughness={0.5} />
      </mesh>
      {/* Mini-PC-Stapel */}
      <group position={[edge - 0.25, 0, -0.05]}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <RoundedBox args={[0.12, 0.045, 0.12]} radius={0.008} position={[0, 0.024 + i * 0.048, 0]} castShadow>
              <meshStandardMaterial color="#2a2c30" metalness={0.6} roughness={0.35} />
            </RoundedBox>
            <mesh position={[0.035, 0.024 + i * 0.048, 0.061]}>
              <circleGeometry args={[0.004, 8]} />
              <meshBasicMaterial color={i === 1 ? '#ff3b4a' : '#4cc3ff'} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
      {/* 1HE-Server zum Testen, Deckel offen */}
      <group position={[edge - 0.75, 0, -0.02]}>
        <mesh position={[0, 0.022, 0]} castShadow>
          <boxGeometry args={[0.48, 0.044, 0.5]} />
          <meshStandardMaterial color="#3a3d42" metalness={0.6} roughness={0.35} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[-0.2 + i * 0.08, 0.046, -0.12]}>
            <boxGeometry args={[0.05, 0.004, 0.05]} />
            <meshStandardMaterial color="#111" />
          </mesh>
        ))}
        <mesh position={[0, 0.046, 0.08]}>
          <boxGeometry args={[0.3, 0.004, 0.2]} />
          <meshStandardMaterial color="#0f3d1f" />
        </mesh>
      </group>
      {variant === 0 ? (
        <>
          {/* Oszilloskop */}
          <group position={[-edge + 0.55, 0, -0.08]}>
            <RoundedBox args={[0.36, 0.18, 0.14]} radius={0.01} position={[0, 0.09, 0]} castShadow>
              <meshStandardMaterial color="#e4e6e9" roughness={0.45} />
            </RoundedBox>
            <mesh position={[-0.05, 0.1, 0.071]}>
              <planeGeometry args={[0.2, 0.13]} />
              <meshStandardMaterial map={tex.dash} emissiveMap={tex.dash} emissive="#ffffff" emissiveIntensity={1} />
            </mesh>
            {[0, 1, 2].map((i) => (
              <mesh key={i} position={[0.12, 0.05 + i * 0.045, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.015, 12]} />
                <meshStandardMaterial color="#222" />
              </mesh>
            ))}
          </group>
          {/* Kopfhörer am Ständer */}
          <group position={[edge - 0.22, 0, 0.3]}>
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.26, 8]} />
              <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.27, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.08, 0.012, 8, 20, Math.PI]} />
              <meshStandardMaterial color="#141416" roughness={0.5} />
            </mesh>
            {[-1, 1].map((sz) => (
              <mesh key={sz} position={[0, 0.22, sz * 0.08]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.03, 18]} />
                <meshStandardMaterial color="#141416" roughness={0.5} />
              </mesh>
            ))}
          </group>
        </>
      ) : (
        <>
          {/* Etikettendrucker und Kaffeebecher */}
          <RoundedBox args={[0.14, 0.12, 0.18]} radius={0.015} position={[-edge + 0.45, 0.06, -0.05]} castShadow>
            <meshStandardMaterial color="#f1f1ef" roughness={0.5} />
          </RoundedBox>
          <mesh position={[-edge + 0.45, 0.125, 0.04]} rotation={[-0.3, 0, 0]}>
            <boxGeometry args={[0.06, 0.004, 0.06]} />
            <meshStandardMaterial color="#e9e9e6" />
          </mesh>
          <mesh position={[edge - 0.22, 0.05, 0.3]}>
            <cylinderGeometry args={[0.04, 0.036, 0.1, 18]} />
            <meshStandardMaterial color="#b3121f" roughness={0.4} />
          </mesh>
          {/* Switch mit Patchkabeln */}
          <group position={[-edge + 1.05, 0, -0.02]}>
            <mesh position={[0, 0.022, 0]} castShadow material={m.body}>
              <boxGeometry args={[0.44, 0.044, 0.22]} />
            </mesh>
            {Array.from({ length: 8 }, (_, i) => (
              <mesh key={i} position={[-0.17 + i * 0.045, 0.024, 0.111]}>
                <planeGeometry args={[0.03, 0.022]} />
                <meshBasicMaterial color={i % 3 === 0 ? '#7ee08a' : '#e8c35a'} toneMapped={false} />
              </mesh>
            ))}
          </group>
        </>
      )}
    </group>
  )
}

function Stool({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[0.46, 0.08, 0.44]} radius={0.03} position={[0, 0.66, 0]} castShadow>
        <meshStandardMaterial color="#141416" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, 0.705, 0]}>
        <boxGeometry args={[0.4, 0.012, 0.38]} />
        <meshStandardMaterial color="#7a1018" roughness={0.6} />
      </mesh>
      <RoundedBox args={[0.42, 0.3, 0.06]} radius={0.025} position={[0, 0.95, -0.2]} rotation={[-0.12, 0, 0]}>
        <meshStandardMaterial color="#141416" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.56, 12]} />
        <meshStandardMaterial color="#1c1c1e" metalness={0.6} roughness={0.3} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0, 0.06, 0.17]}>
              <boxGeometry args={[0.035, 0.03, 0.34]} />
              <meshStandardMaterial color="#1c1c1e" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.025, 0.33]}>
              <sphereGeometry args={[0.025, 10, 8]} />
              <meshStandardMaterial color="#0c0c0d" />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Hängepflanze: Topf mit herabfallenden Ranken */
function Trailing({ position, len = 0.9, seed = 1, m }: { position: [number, number, number]; len?: number; seed?: number; m: ReturnType<typeof useMaterials> }) {
  const leaves = useMemo(() => {
    let s = seed * 9301
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    const out: { p: [number, number, number]; r: [number, number, number]; s: number }[] = []
    for (let v = 0; v < 6; v++) {
      const a = (v / 6) * Math.PI * 2
      const L = len * (0.55 + rnd() * 0.45)
      for (let k = 0; k < 9; k++) {
        const t = k / 8
        out.push({ p: [Math.cos(a) * (0.1 + t * 0.06), 0.02 - t * L, Math.sin(a) * (0.1 + t * 0.06)], r: [rnd() * 1.2, rnd() * 6.3, rnd() * 0.8], s: 0.045 + rnd() * 0.03 })
      }
    }
    return out
  }, [len, seed])
  return (
    <group position={position}>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.12, 0.09, 0.14, 16]} />
        <meshStandardMaterial color="#2b2b2d" roughness={0.6} />
      </mesh>
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} rotation={l.r} scale={l.s} material={m.leaf}>
          <circleGeometry args={[1, 6]} />
        </mesh>
      ))}
    </group>
  )
}

/** Werkbank-Insel nach Vorlage. Ursprung: Mitte am Boden, lange Seite entlang x. */
export function WorkbenchIsland({ position, ceiling = 6.4 }: { position: [number, number, number]; /** lichte Höhe über dem Boden der Insel */ ceiling?: number }) {
  const tex = useTextures()
  const m = useMaterials()
  const glow = useRedGlow()
  const { w, d, h } = ISLAND
  const topY = h
  // Ablage unter niedrigen Decken (Galerie) tiefer hängen, aber über der Lochwand
  const shelfY = Math.max(topY + 1.3, Math.min(3.0, ceiling - 0.38))
  const rodLen = ceiling - shelfY
  const roomy = rodLen > 0.5
  // Schubladenreihen über die ganze Länge, je 1,05 m Raster
  const nDrawers = Math.max(1, Math.floor((w - 0.12) / 1.05))
  const drawerX = Array.from({ length: nDrawers }, (_, i) => (i - (nDrawers - 1) / 2) * 1.05)
  return (
    <group position={position}>
      {/* Unterschränke mit Schubladen und roten LED-Griffleisten, beidseitig */}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, (side * d) / 4]}>
          <mesh position={[0, 0.06 + (h - 0.1) / 2, 0]} material={m.body} castShadow receiveShadow>
            <boxGeometry args={[w - 0.12, h - 0.1, d / 2 - 0.02]} />
          </mesh>
          {drawerX.map((x) => [0.22, 0.44, 0.66].map((y) => (
            <group key={`${x}${y}`}>
              <mesh position={[x, y, side * (d / 4 - 0.005)]} material={m.steel}>
                <boxGeometry args={[0.98, 0.2, 0.012]} />
              </mesh>
              <mesh position={[x, y + 0.07, side * (d / 4 + 0.004)]} material={m.red}>
                <boxGeometry args={[0.7, 0.012, 0.01]} />
              </mesh>
            </group>
          )))}
        </group>
      ))}
      {/* Sockel mit roter LED nach unten, Lichtschein auf dem Boden */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[w - 0.2, 0.06, d - 0.2]} />
        <meshStandardMaterial color="#050506" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 0.062, s * (d / 2 - 0.02)]} material={m.red}>
            <boxGeometry args={[w - 0.14, 0.01, 0.012]} />
          </mesh>
          <Glow position={[0, 0.004, s * (d / 2 + 0.12)]} size={[w + 0.4, 0.5]} tex={glow} />
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={`e${s}`}>
          <mesh position={[s * (w / 2 - 0.08), 0.062, 0]} material={m.red}>
            <boxGeometry args={[0.012, 0.01, d - 0.14]} />
          </mesh>
          <Glow position={[s * (w / 2 + 0.06), 0.004, 0]} size={[d + 0.3, 0.5]} rotation={Math.PI / 2} tex={glow} />
        </group>
      ))}
      {/* Arbeitsplatte Buche */}
      <mesh position={[0, topY + 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.12, 0.05, d + 0.16]} />
        <meshStandardMaterial map={tex.wood} roughness={0.55} />
      </mesh>
      {/* Lochwand als Mittelsteg */}
      <mesh position={[0, topY + 0.6, 0]} castShadow>
        <boxGeometry args={[PEG_W, 1.1, 0.035]} />
        <meshStandardMaterial map={tex.peg} roughness={0.6} metalness={0.3} />
      </mesh>
      <group position={[0, topY + 0.05, 0.02]}><PegboardSide tex={tex} m={m} /></group>
      <group position={[0, topY + 0.05, -0.02]} rotation={[0, Math.PI, 0]}><PegboardSide tex={tex} m={m} /></group>

      {/* Geräte auf der Platte (Vorderseite) */}
      <group position={[0, topY + 0.05, 0.45]}>
        {/* Labornetzteil */}
        <group position={[-1.15, 0, 0]}>
          <RoundedBox args={[0.36, 0.2, 0.3]} radius={0.012} position={[0, 0.1, 0]} castShadow>
            <meshStandardMaterial color="#d9dadc" roughness={0.45} />
          </RoundedBox>
          <mesh position={[-0.05, 0.12, 0.151]}>
            <planeGeometry args={[0.17, 0.085]} />
            <meshStandardMaterial map={tex.psu} emissiveMap={tex.psu} emissive="#ffffff" emissiveIntensity={1.2} />
          </mesh>
          {[0.08, 0.14].map((x) => (
            <mesh key={x} position={[x, 0.12, 0.155]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.02, 16]} />
              <meshStandardMaterial color="#1a1a1a" />
            </mesh>
          ))}
          {['#d01d2c', '#111', '#d01d2c'].map((c, i) => (
            <mesh key={i} position={[0.04 + i * 0.045, 0.045, 0.155]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.02, 10]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
        </group>
        {/* Lötzinn-Rollen */}
        {[-0.82, -0.7].map((x, i) => (
          <mesh key={x} position={[x, 0.025, 0.08]}>
            <cylinderGeometry args={[0.045, 0.045, 0.05, 20]} />
            <meshStandardMaterial color={i ? '#d8892f' : '#b8bcc2'} metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        {/* Stereomikroskop */}
        <group position={[-0.45, 0, -0.05]}>
          <mesh position={[0, 0.015, 0]}>
            <boxGeometry args={[0.2, 0.03, 0.24]} />
            <meshStandardMaterial color="#f2f2f0" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.2, -0.08]}>
            <cylinderGeometry args={[0.018, 0.018, 0.36, 12]} />
            <meshStandardMaterial color="#e8e8e6" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.3, -0.02]}>
            <boxGeometry args={[0.1, 0.12, 0.14]} />
            <meshStandardMaterial color="#f4f4f2" roughness={0.35} />
          </mesh>
          {[-0.025, 0.025].map((x) => (
            <mesh key={x} position={[x, 0.39, 0.0]} rotation={[-0.5, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.02, 0.12, 14]} />
              <meshStandardMaterial color="#202022" roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0.22, 0.02]}>
            <cylinderGeometry args={[0.03, 0.03, 0.06, 14]} />
            <meshStandardMaterial color="#202022" roughness={0.4} />
          </mesh>
        </group>
        {/* Lötstation */}
        <group position={[-0.12, 0, -0.02]}>
          <RoundedBox args={[0.24, 0.12, 0.2]} radius={0.01} position={[0, 0.06, 0]} castShadow>
            <meshStandardMaterial color="#17181a" roughness={0.45} />
          </RoundedBox>
          <mesh position={[0, 0.075, 0.101]}>
            <planeGeometry args={[0.12, 0.05]} />
            <meshStandardMaterial color="#9fe0ff" emissive="#4cc3ff" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
          <mesh position={[0.18, 0.06, 0]} rotation={[0, 0, 0.6]}>
            <cylinderGeometry args={[0.025, 0.03, 0.1, 12, 1, true]} />
            <meshStandardMaterial color="#9a9ea4" metalness={0.8} roughness={0.3} side={THREE.DoubleSide} />
          </mesh>
        </group>
        {/* Schneidematte mit Platine */}
        <mesh position={[0.45, 0.002, 0.02]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.8, 0.5]} />
          <meshStandardMaterial map={tex.mat} roughness={0.9} />
        </mesh>
        <mesh position={[0.45, 0.01, 0.02]}>
          <boxGeometry args={[0.16, 0.012, 0.11]} />
          <meshStandardMaterial color="#1e6b37" roughness={0.5} />
        </mesh>
        {/* Dritte Hand */}
        <group position={[0.2, 0, -0.12]}>
          <mesh position={[0, 0.01, 0]}>
            <boxGeometry args={[0.12, 0.02, 0.08]} />
            <meshStandardMaterial color="#2a2a2c" metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.005, 0.005, 0.22, 6]} />
            <meshStandardMaterial color="#c9a14a" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.2, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.035, 0.006, 8, 20]} />
            <meshStandardMaterial color="#c9a14a" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
        {/* Multimeter */}
        <group position={[0.98, 0, -0.08]} rotation={[-0.35, -0.2, 0]}>
          <RoundedBox args={[0.1, 0.18, 0.04]} radius={0.01} position={[0, 0.09, 0]}>
            <meshStandardMaterial color="#e6a50d" roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0.13, 0.021]}>
            <planeGeometry args={[0.07, 0.04]} />
            <meshStandardMaterial color="#b8c8a8" emissive="#6f7f5f" emissiveIntensity={0.4} />
          </mesh>
        </group>
        {/* Bitbox */}
        <RoundedBox args={[0.3, 0.06, 0.18]} radius={0.01} position={[1.3, 0.03, 0.0]}>
          <meshStandardMaterial color="#26272a" roughness={0.5} />
        </RoundedBox>
      </group>
      {/* Rückseite: zweiter Arbeitsplatz mit Server-Board und Laptop */}
      <group position={[0, topY + 0.05, -0.5]}>
        <mesh position={[0.3, 0.04, 0]} castShadow>
          <boxGeometry args={[0.44, 0.08, 0.62]} />
          <meshStandardMaterial color="#2a2c30" metalness={0.5} roughness={0.4} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0.15 + i * 0.1, 0.085, -0.1]}>
            <boxGeometry args={[0.02, 0.01, 0.25]} />
            <meshStandardMaterial color="#0f3d1f" />
          </mesh>
        ))}
        <group position={[-0.6, 0, 0]} rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 0.008, 0]}>
            <boxGeometry args={[0.34, 0.016, 0.24]} />
            <meshStandardMaterial color="#9da1a7" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.12, -0.12]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.34, 0.22, 0.008]} />
            <meshStandardMaterial color="#9da1a7" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.12, -0.115]} rotation={[-0.25, 0, 0]}>
            <planeGeometry args={[0.31, 0.19]} />
            <meshStandardMaterial map={tex.schematic} emissiveMap={tex.schematic} emissive="#ffffff" emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>

      {STOOLS.map(([x, z, r], i) => <Stool key={i} position={[x, 0, z]} rotation={r} />)}

      {/* zusätzliche Ausstattung an beiden Längsseiten */}
      <group position={[0, topY + 0.05, 0.45]}><DeskGear tex={tex} m={m} variant={0} /></group>
      <group position={[0, topY + 0.05, -0.45]} rotation={[0, Math.PI, 0]}><DeskGear tex={tex} m={m} variant={1} /></group>

      {/* Abgehängte Ablage: Stahlrahmen an Gewindestangen, rote LED-Kante, LED-Arbeitslicht darunter */}
      <group position={[0, shelfY, 0]}>
        <mesh material={m.body} castShadow>
          <boxGeometry args={[w + 0.4, 0.08, d + 0.3]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[0, -0.045, s * ((d + 0.3) / 2 - 0.01)]} material={m.red}>
              <boxGeometry args={[w + 0.38, 0.014, 0.014]} />
            </mesh>
            <mesh position={[s * ((w + 0.4) / 2 - 0.01), -0.045, 0]} material={m.red}>
              <boxGeometry args={[0.014, 0.014, d + 0.28]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.05, 0]} material={m.white}>
          <boxGeometry args={[w - 1.2, 0.02, 0.1]} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
          <mesh key={`${sx}${sz}`} position={[sx * (w / 2 + 0.1), rodLen / 2, sz * (d / 2 + 0.05)]} material={m.steel}>
            <cylinderGeometry args={[0.012, 0.012, rodLen, 8]} />
          </mesh>
        ))}
        {/* Boxen und Pflanzen obenauf */}
        {roomy && [-1.3, -0.4, 1.4].map((x, i) => (
          <mesh key={x} position={[x, 0.17, (i % 2 ? -1 : 1) * 0.35]} material={m.box}>
            <boxGeometry args={[0.55, 0.26, 0.4]} />
          </mesh>
        ))}
        {roomy && (
          <mesh position={[0.6, 0.2, -0.3]}>
            <boxGeometry args={[0.36, 0.32, 0.36]} />
            <meshStandardMaterial color="#0d0d0e" roughness={0.5} />
          </mesh>
        )}
        <Trailing position={[-1.75, 0.04, 0.95]} len={1.0} seed={1} m={m} />
        <Trailing position={[-0.75, 0.04, 0.98]} len={1.25} seed={2} m={m} />
        <Trailing position={[0.35, 0.04, 0.96]} len={0.9} seed={3} m={m} />
        <Trailing position={[1.75, 0.04, -0.95]} len={1.2} seed={4} m={m} />
        <Trailing position={[1.2, 0.04, 0.97]} len={0.8} seed={5} m={m} />
      </group>
      <pointLight position={[0, shelfY - 0.25, 0]} intensity={3.5} distance={4} color="#fff2e2" />
    </group>
  )
}

/** Regalwand mit Lagerboxen, roten LED-Leisten, Unterschränken und 3D-Drucker. Ursprung: Mitte an der Wand, Regal ragt nach +z. */
export function StorageWall({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const tex = useTextures()
  const m = useMaterials()
  const glow = useRedGlow()
  const { w, d } = SHELF_RUN
  const levels = [1.45, 1.9, 2.35]
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Rückwand dunkel */}
      <mesh position={[0, 1.4, 0.01]}>
        <planeGeometry args={[w + 0.2, 2.8]} />
        <meshStandardMaterial color="#141416" roughness={0.8} />
      </mesh>
      {/* Unterschrank-Zeile mit Arbeitsplatte */}
      <mesh position={[0, 0.45, d / 2]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w, 0.84, d]} />
      </mesh>
      {Array.from({ length: 4 }, (_, i) => [0.2, 0.42, 0.64].map((y) => (
        <group key={`${i}${y}`}>
          <mesh position={[-w / 2 + 0.575 + i * 1.15, y, d + 0.004]} material={m.steel}>
            <boxGeometry args={[1.1, 0.2, 0.01]} />
          </mesh>
          <mesh position={[-w / 2 + 0.575 + i * 1.15, y + 0.06, d + 0.012]}>
            <boxGeometry args={[0.5, 0.014, 0.012]} />
            <meshStandardMaterial color="#c9ccd1" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
      )))}
      <mesh position={[0, 0.89, d / 2 + 0.02]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.04, 0.05, d + 0.06]} />
        <meshStandardMaterial map={tex.wood} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.04, d - 0.02]} material={m.red}>
        <boxGeometry args={[w - 0.1, 0.01, 0.012]} />
      </mesh>
      <Glow position={[0, 0.004, d + 0.15]} size={[w + 0.4, 0.5]} tex={glow} />
      {/* 3D-Drucker auf der Arbeitsplatte */}
      <group position={[-w / 2 + 0.6, 0.915, d / 2 + 0.02]}>
        <mesh position={[0, 0.27, 0]} castShadow>
          <boxGeometry args={[0.5, 0.54, 0.5]} />
          <meshPhysicalMaterial color="#1a1a1c" transparent opacity={0.35} roughness={0.1} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
          <mesh key={`${sx}${sz}`} position={[sx * 0.24, 0.27, sz * 0.24]} material={m.body}>
            <boxGeometry args={[0.03, 0.54, 0.03]} />
          </mesh>
        ))}
        <mesh position={[0, 0.53, 0]} material={m.body}>
          <boxGeometry args={[0.5, 0.03, 0.5]} />
        </mesh>
        <mesh position={[0, 0.02, 0]} material={m.body}>
          <boxGeometry args={[0.5, 0.04, 0.5]} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.36, 0.01, 0.36]} />
          <meshStandardMaterial color="#2c2f33" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.1, 6]} />
          <meshStandardMaterial color="#d01d2c" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[0.08, 0.06, 0.06]} />
          <meshStandardMaterial color="#9da1a7" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.5, 0]} material={m.white}>
          <boxGeometry args={[0.4, 0.01, 0.02]} />
        </mesh>
      </group>
      {/* Wandregale mit Lagerboxen und roten LED-Leisten */}
      {levels.map((y) => (
        <group key={y}>
          <mesh position={[0, y, 0.2]} material={m.body} castShadow>
            <boxGeometry args={[w, 0.03, 0.4]} />
          </mesh>
          <mesh position={[0, y - 0.022, 0.38]} material={m.red}>
            <boxGeometry args={[w - 0.04, 0.008, 0.01]} />
          </mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <group key={i} position={[-w / 2 + 0.36 + i * 0.645, y + 0.105, 0.2]}>
              <mesh material={m.box}>
                <boxGeometry args={[0.5, 0.18, 0.34]} />
              </mesh>
              <mesh position={[0, 0.02, 0.171]}>
                <planeGeometry args={[0.16, 0.06]} />
                <meshStandardMaterial map={tex.label} roughness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {[-w / 2, w / 2].map((x) => (
        <mesh key={x} position={[x, 1.9, 0.2]} material={m.steel}>
          <boxGeometry args={[0.03, 1.1, 0.4]} />
        </mesh>
      ))}
      <Trailing position={[w / 2 - 0.3, 2.37, 0.2]} len={0.7} seed={7} m={m} />
    </group>
  )
}
