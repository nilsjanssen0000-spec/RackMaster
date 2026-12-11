import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import * as THREE from 'three'
import { Bonsai, GamingPc, HeadphoneStand, MacroPad } from './Office'
import { MASTER, MASTER_FACING, deg, onArc } from './masterDeskSize'
import { canvasTex, useMasterScreens, useRedWaveScreen } from './officeScreens'

/*
 * Master-Arbeitsplatz als großer geschwungener Eckschreibtisch (U-Form, offen zur Raumecke).
 * Ursprung = Mittelpunkt des Bogens auf Podesthöhe; Objekte auf dem Bogen blicken zur Mitte (Sitzplatz).
 * Ausstattung: 6 Bildschirme (49"-Ultrawide gebogen, 34" gebogen darüber, 2 × 27", 2 × 27" hochkant),
 * Studiomonitore, 10"-Minirack, Gaming-PC, Mikrofonarm, Webcam, Tastatur, Maus, Makro-Tastenfelder,
 * Laptop auf Ständer, Kopfhörer, Schreibtischleuchte, Telefon auf Ladepad, Tasse, Bonsai,
 * Ringleuchte darüber, Hexagon-Lichtpaneele an der Wand, runder Teppich.
 */

const RED = '#ff2a3a'
const TOP_C = '#111113'
const BODY = '#0c0c0e'
const METAL = '#232428'
const { rIn, rOut, a0, a1, top } = MASTER

type V3 = [number, number, number]

/** Ringsegment (Tischplatte, Matte) als Extrusion nach +y */
function useSector(r0: number, r1: number, from: number, to: number, depth: number, bevel = 0) {
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    const n = 64
    for (let i = 0; i <= n; i++) {
      const a = deg(from + ((to - from) * i) / n)
      const p = [Math.cos(a) * r1, -Math.sin(a) * r1] as const
      if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1])
    }
    for (let i = n; i >= 0; i--) {
      const a = deg(from + ((to - from) * i) / n)
      s.lineTo(Math.cos(a) * r0, -Math.sin(a) * r0)
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 4 })
    g.rotateX(-Math.PI / 2)
    return g
  }, [r0, r1, from, to, depth, bevel])
  useEffect(() => () => geo.dispose(), [geo])
  return geo
}

/** Zylinderband auf dem Bogen (Kanten, Blende, gebogene Bildschirme); Winkel in Grad wie onArc */
function ArcBand({ r, h, from, to, y, color, basic = false, side = THREE.FrontSide, map, emissive = 0 }: { r: number; h: number; from: number; to: number; y: number; color: string; basic?: boolean; side?: THREE.Side; map?: THREE.Texture; emissive?: number }) {
  const start = Math.PI / 2 - deg(to)
  const len = deg(to - from)
  return (
    <mesh position={[0, y, 0]}>
      <cylinderGeometry args={[r, r, h, Math.max(8, Math.round((to - from) / 2)), 1, true, start, len]} />
      {basic ? <meshBasicMaterial color={color} map={map} side={side} toneMapped={false} /> : <meshStandardMaterial color={color} side={side} roughness={0.4} metalness={0.3} emissive={emissive ? color : '#000'} emissiveIntensity={emissive} />}
    </mesh>
  )
}

/** Zylinder zwischen zwei Punkten (Arme, Stangen) */
function Rod({ from, to, r = 0.012, color = METAL }: { from: V3; to: V3; r?: number; color?: string }) {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const d = b.clone().sub(a)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    return { pos: a.add(b).multiplyScalar(0.5), quat: q, len: d.length() }
  }, [from, to])
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[r, r, len, 10]} />
      <meshStandardMaterial color={color} metalness={0.7} roughness={0.3} />
    </mesh>
  )
}

function B({ p, s, c, m = 0, r = 0.5 }: { p: V3; s: V3; c: string; m?: number; r?: number }) {
  return (
    <mesh position={p} castShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} metalness={m} roughness={r} />
    </mesh>
  )
}

/** Gruppe an einem Bogenpunkt, lokal +z zeigt zur Mitte */
function At({ a, r, y = top, turn = 0, children }: { a: number; r: number; y?: number; turn?: number; children: ReactNode }) {
  const p = onArc(a, r)
  return <group position={[p.x, y, p.z]} rotation={[0, p.rot + turn, 0]}>{children}</group>
}

/** flacher Monitor am Tischarm; Bildfläche bei lokal z=0, Arm zur Tischhinterkante */
function FlatMonitor({ a, r, w, h, yc, tex }: { a: number; r: number; w: number; h: number; yc: number; tex: THREE.Texture }) {
  const back = -(rOut - 0.09 - r)
  return (
    <At a={a} r={r}>
      <RoundedBox args={[w + 0.016, h + 0.016, 0.03]} radius={0.006} position={[0, yc, -0.017]}>
        <meshStandardMaterial color="#1b1c20" roughness={0.3} metalness={0.5} />
      </RoundedBox>
      {/* Bias-Licht auf der Rückseite */}
      <mesh position={[0, yc, -0.0335]} rotation={[0, Math.PI, 0]}>
        <ringGeometry args={[Math.min(w, h) * 0.32, Math.min(w, h) * 0.34, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color={RED} toneMapped={false} />
      </mesh>
      <mesh position={[0, yc, 0.0005]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* Gasdruckarm: Klemme an der Hinterkante, Säule, Arm zur VESA-Platte */}
      <B p={[0, 0.02, back]} s={[0.07, 0.04, 0.09]} c={METAL} m={0.7} r={0.3} />
      <Rod from={[0, 0.02, back]} to={[0, yc - 0.05, back]} r={0.016} />
      <Rod from={[0, yc - 0.05, back]} to={[0, yc, -0.06]} r={0.012} />
      <B p={[0, yc, -0.045]} s={[0.1, 0.1, 0.02]} c={METAL} m={0.7} r={0.3} />
    </At>
  )
}

/** gebogener Monitor als Zylindersegment um den Sitzplatz */
function CurvedScreen({ a, r, w, h, yc, tex, post = true }: { a: number; r: number; w: number; h: number; yc: number; tex: THREE.Texture; post?: boolean }) {
  const half = (w / r) * (90 / Math.PI)
  const p = onArc(a, r + 0.06)
  return (
    <group>
      <ArcBand r={r + 0.02} h={h + 0.018} from={a - half - 0.6} to={a + half + 0.6} y={top + yc} color="#1b1c20" side={THREE.DoubleSide} />
      <ArcBand r={r + 0.025} h={0.008} from={a - half + 2} to={a + half - 2} y={top + yc - h / 2 + 0.03} color={RED} basic />
      <ArcBand r={r} h={h} from={a - half} to={a + half} y={top + yc} color="#fff" basic side={THREE.BackSide} map={tex} />
      {post && (
        <group position={[p.x, top, p.z]} rotation={[0, p.rot, 0]}>
          <B p={[0, yc, -0.02]} s={[0.16, 0.12, 0.04]} c={METAL} m={0.7} r={0.3} />
        </group>
      )}
    </group>
  )
}

/** Studiomonitor (aktiver Nahfeldlautsprecher) auf Schaumstoffpad */
function StudioSpeaker() {
  return (
    <group>
      <B p={[0, 0.02, 0]} s={[0.2, 0.04, 0.26]} c="#1d1d20" r={1} />
      <RoundedBox args={[0.19, 0.31, 0.25]} radius={0.015} position={[0, 0.04 + 0.155, 0]} rotation={[-0.06, 0, 0]} castShadow>
        <meshStandardMaterial color="#141416" roughness={0.45} />
      </RoundedBox>
      <group position={[0, 0.04, 0.127]} rotation={[-0.06, 0, 0]}>
        <mesh position={[0, 0.1, 0]}>
          <circleGeometry args={[0.068, 32]} />
          <meshStandardMaterial color="#1f2024" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.1, 0.001]}>
          <ringGeometry args={[0.068, 0.076, 32]} />
          <meshStandardMaterial color="#5a5c62" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.1, 0.002]}>
          <circleGeometry args={[0.022, 20]} />
          <meshStandardMaterial color="#2c2d31" metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.235, 0]}>
          <circleGeometry args={[0.026, 24]} />
          <meshStandardMaterial color="#3a3b40" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.03, 0.001]}>
          <circleGeometry args={[0.005, 10]} />
          <meshBasicMaterial color={RED} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** 10-Zoll-Minirack mit Switch, Patchfeld, Pi-Cluster und PDU; Front nach +z */
function MiniRack() {
  const w = 0.3, h = 0.52, d = 0.3
  const leds = useMemo(() => Array.from({ length: 16 }, (_, i) => i), [])
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} p={[sx * (w / 2 - 0.01), h / 2, sz * (d / 2 - 0.01)]} s={[0.02, h, 0.02]} c={BODY} m={0.5} r={0.4} />))}
      <B p={[0, h - 0.01, 0]} s={[w, 0.02, d]} c={BODY} m={0.5} r={0.4} />
      <B p={[0, 0.015, 0]} s={[w, 0.03, d]} c={BODY} m={0.5} r={0.4} />
      {/* Switch mit Port-LEDs */}
      <B p={[0, 0.44, 0.0]} s={[w - 0.05, 0.044, d - 0.04]} c="#1a1b1f" m={0.4} r={0.4} />
      {leds.map((i) => (
        <mesh key={i} position={[-0.11 + (i % 8) * 0.03, 0.452 - Math.floor(i / 8) * 0.018, d / 2 - 0.019]}>
          <planeGeometry args={[0.018, 0.012]} />
          <meshBasicMaterial color={i % 5 === 3 ? '#ffb066' : i % 3 ? '#3dff7a' : '#1a1a1a'} toneMapped={false} />
        </mesh>
      ))}
      {/* Patchfeld */}
      <B p={[0, 0.39, 0.0]} s={[w - 0.05, 0.044, d - 0.04]} c="#141518" m={0.4} r={0.4} />
      {leds.map((i) => <B key={`p${i}`} p={[-0.11 + (i % 8) * 0.03, 0.4 - Math.floor(i / 8) * 0.017, d / 2 - 0.018]} s={[0.016, 0.012, 0.004]} c="#050506" />)}
      {/* Pi-Cluster: vier Platinen hinter Lochblech */}
      <B p={[0, 0.27, 0.0]} s={[w - 0.05, 0.17, d - 0.04]} c="#121316" m={0.4} r={0.4} />
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[-0.09 + i * 0.06, 0.27, d / 2 - 0.018]}>
          <B p={[0, 0, 0]} s={[0.045, 0.14, 0.003]} c="#0e3a24" />
          <mesh position={[0, 0.055, 0.003]}>
            <planeGeometry args={[0.008, 0.008]} />
            <meshBasicMaterial color={i % 2 ? RED : '#3dff7a'} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* PDU mit Schaltern */}
      <B p={[0, 0.12, 0.0]} s={[w - 0.05, 0.044, d - 0.04]} c="#1a1b1f" m={0.4} r={0.4} />
      {[0, 1, 2, 3, 4].map((i) => <B key={i} p={[-0.08 + i * 0.04, 0.12, d / 2 - 0.017]} s={[0.022, 0.022, 0.006]} c="#2a2b30" />)}
      <mesh position={[0.11, 0.12, d / 2 - 0.016]}>
        <planeGeometry args={[0.01, 0.01]} />
        <meshBasicMaterial color={RED} toneMapped={false} />
      </mesh>
      {/* Glastür */}
      <mesh position={[0, h / 2, d / 2 + 0.002]}>
        <planeGeometry args={[w - 0.02, h - 0.03]} />
        <meshPhysicalMaterial color="#1b1d22" transparent opacity={0.22} roughness={0.05} metalness={0.2} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** Tastatur mit rot hinterleuchteten Tasten */
function Keyboard() {
  const tex = useMemo(() => canvasTex(512, 160, (g) => {
    g.fillStyle = '#0b0b0d'
    g.fillRect(0, 0, 512, 160)
    const rows = [14, 14, 13, 12, 8]
    rows.forEach((n, r) => {
      const kw = 500 / 14.5
      for (let i = 0; i < n; i++) {
        const w = r === 4 && i === 3 ? kw * 6 : kw
        const x = 6 + (r === 4 && i > 3 ? i * kw + kw * 5 : i * kw) + r * 4
        g.fillStyle = 'rgba(255,42,58,0.55)'
        g.fillRect(x - 1, 6 + r * 30 - 1, w - 2, 28)
        g.fillStyle = '#1c1d21'
        g.fillRect(x + 1, 6 + r * 30 + 1, w - 6, 24)
      }
    })
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group>
      <RoundedBox args={[0.44, 0.022, 0.14]} radius={0.006} position={[0, 0.011, 0]} castShadow>
        <meshStandardMaterial color="#121315" metalness={0.5} roughness={0.35} />
      </RoundedBox>
      <mesh position={[0, 0.0225, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.42, 0.13]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Mouse() {
  return (
    <group>
      <RoundedBox args={[0.065, 0.035, 0.11]} radius={0.016} position={[0, 0.018, 0]} castShadow>
        <meshStandardMaterial color="#121315" roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.036, -0.03]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.004, 0.02]} />
        <meshBasicMaterial color={RED} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Mikrofonarm mit Großmembranmikrofon in Spinne; Klemme an der Hinterkante, Mikro zum Sitzplatz */
function MicArm({ reach }: { reach: number }) {
  const j1: V3 = [0, 0.48, reach * 0.35]
  const j2: V3 = [0, 0.38, reach]
  return (
    <group>
      <B p={[0, 0.02, 0]} s={[0.06, 0.04, 0.08]} c={METAL} m={0.7} r={0.3} />
      <Rod from={[0, 0.02, 0]} to={[0, 0.12, 0]} r={0.013} />
      <Rod from={[0, 0.12, 0]} to={j1} r={0.009} color="#141416" />
      <Rod from={[0, 0.12, 0.03]} to={[0, j1[1] - 0.02, j1[2] + 0.03]} r={0.004} color="#141416" />
      <Rod from={j1} to={j2} r={0.009} color="#141416" />
      <group position={[j2[0], j2[1] - 0.09, j2[2]]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.045, 0.004, 6, 24]} />
          <meshStandardMaterial color={METAL} metalness={0.7} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.028, 0.026, 0.15, 20]} />
          <meshStandardMaterial color="#1a1b1e" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.075, 0]}>
          <sphereGeometry args={[0.028, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#2a2b2f" metalness={0.5} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.03, 0.027]}>
          <planeGeometry args={[0.006, 0.006]} />
          <meshBasicMaterial color={RED} toneMapped={false} />
        </mesh>
      </group>
      <Rod from={j2} to={[0, j2[1] - 0.02, j2[2]]} r={0.006} color="#141416" />
    </group>
  )
}

/** Gelenk-Schreibtischleuchte mit warmem Lichtkopf */
function DeskLamp() {
  const j1: V3 = [0, 0.42, -0.08]
  const head: V3 = [0, 0.5, 0.25]
  return (
    <group>
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.07, 0.075, 0.02, 24]} />
        <meshStandardMaterial color="#121214" metalness={0.6} roughness={0.3} />
      </mesh>
      <Rod from={[0, 0.02, 0]} to={j1} r={0.008} color="#121214" />
      <Rod from={j1} to={head} r={0.008} color="#121214" />
      <group position={head} rotation={[0.5, 0, 0]}>
        <B p={[0, 0, 0]} s={[0.05, 0.02, 0.24]} c="#121214" m={0.6} r={0.3} />
        <mesh position={[0, -0.011, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.035, 0.22]} />
          <meshBasicMaterial color="#fff1dc" toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

/** Laptop auf Aluminium-Ständer */
function LaptopOnStand({ tex }: { tex: THREE.Texture }) {
  return (
    <group>
      <Rod from={[-0.1, 0, -0.06]} to={[-0.1, 0.12, -0.08]} r={0.008} color="#b9bcc1" />
      <Rod from={[0.1, 0, -0.06]} to={[0.1, 0.12, -0.08]} r={0.008} color="#b9bcc1" />
      <group position={[0, 0.08, 0]} rotation={[0.35, 0, 0]}>
        <B p={[0, 0.008, 0]} s={[0.31, 0.014, 0.22]} c="#c3c6cb" m={0.75} r={0.28} />
        <group position={[0, 0.015, -0.11]} rotation={[-0.55, 0, 0]}>
          <B p={[0, 0.105, 0]} s={[0.31, 0.21, 0.006]} c="#c3c6cb" m={0.75} r={0.28} />
          <mesh position={[0, 0.105, 0.0035]}>
            <planeGeometry args={[0.29, 0.19]} />
            <meshBasicMaterial map={tex} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/** Telefon auf kabellosem Ladepad, Kaffeetasse */
function PhoneAndMug() {
  return (
    <group>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.01, 28]} />
        <meshStandardMaterial color="#141416" />
      </mesh>
      <B p={[0, 0.016, 0]} s={[0.075, 0.009, 0.155]} c="#0a0a0b" m={0.4} r={0.2} />
      <group position={[0.16, 0, 0.02]}>
        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.04, 0.036, 0.09, 24]} />
          <meshStandardMaterial color="#e8e4dc" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.087, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.035, 20]} />
          <meshStandardMaterial color="#2a1a12" roughness={0.2} />
        </mesh>
        <mesh position={[0.045, 0.048, 0]}>
          <torusGeometry args={[0.022, 0.006, 8, 16]} />
          <meshStandardMaterial color="#e8e4dc" roughness={0.3} />
        </mesh>
      </group>
    </group>
  )
}

/** Schubladencontainer unter dem Bogen, Front zur Mitte */
function Pedestal() {
  const h = top - 0.06
  return (
    <group>
      <B p={[0, h / 2 + 0.02, 0]} s={[0.48, h, 0.6]} c={BODY} r={0.45} />
      {[0.16, 0.36, 0.56].map((y) => (
        <group key={y}>
          <B p={[0, y, 0.301]} s={[0.46, 0.004, 0.004]} c="#26272b" />
          <mesh position={[0, y + 0.08, 0.302]}>
            <planeGeometry args={[0.3, 0.006]} />
            <meshBasicMaterial color={RED} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Hexagon-Lichtpaneele an der Wand (lokal: Wand bei z = zWall, Blick nach -z) */
function HexPanels({ zWall }: { zWall: number }) {
  const cells: [number, number, number][] = [[0, 0, 1], [1, 0, 0], [-1, 0, 0.4], [0.5, 0.866, 0.6], [-0.5, 0.866, 0], [1.5, 0.866, 1], [-0.5, -0.866, 0.2], [0.5, -0.866, 0], [2, 0, 0.5], [-1.5, -0.866, 1]]
  const s = 0.17
  return (
    <group position={[0, 1.95, zWall]}>
      {cells.map(([x, y, glow], i) => (
        <mesh key={i} position={[x * s * 1.75, y * s * 1.75, -0.012]} rotation={[Math.PI / 2, Math.PI / 6, 0]}>
          <cylinderGeometry args={[s, s, 0.02, 6]} />
          <meshStandardMaterial color={glow ? RED : '#1a1a1d'} emissive={glow ? RED : '#000'} emissiveIntensity={glow * 1.6} toneMapped={!glow} roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

/** Ringleuchte über dem Sitzplatz, an drei Seilen; drop = Abstand bis zur Decke */
function HaloLight({ y, drop }: { y: number; drop: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.85, 0.025, 10, 96]} />
        <meshStandardMaterial color="#0d0d0f" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.83, 0.87, 96]} />
        <meshBasicMaterial color="#fff1dc" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.85, drop / 2, Math.sin(a) * 0.85]}>
            <cylinderGeometry args={[0.003, 0.003, drop, 6]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        )
      })}
      <pointLight position={[0, -0.4, 0]} intensity={2.4} distance={4} color="#ffe6c8" />
    </group>
  )
}

/** runder Hochflor-Teppich */
function RoundRug({ r }: { r: number }) {
  const tex = useMemo(() => canvasTex(256, 256, (g) => {
    g.fillStyle = '#1c1918'
    g.fillRect(0, 0, 256, 256)
    let v = 9
    const rnd = () => { v = (v * 16807) % 2147483647; return v / 2147483647 }
    for (let i = 0; i < 3500; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '58,52,50' : '8,8,8'},${0.3 + rnd() * 0.4})`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2) }
    g.strokeStyle = 'rgba(160,20,30,0.7)'
    g.lineWidth = 4
    g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke()
  }), [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={[0, 0.011, 0]} receiveShadow>
      <cylinderGeometry args={[r, r, 0.02, 72]} />
      <meshStandardMaterial map={tex} roughness={1} />
    </mesh>
  )
}

export function MasterDesk({ position, wallZ, ceilingY }: { position: V3; /** Rückwand relativ zum Ursprung */ wallZ: number; /** Deckenunterkante relativ zum Ursprung */ ceilingY: number }) {
  const scr = useMasterScreens()
  const wave = useRedWaveScreen(3.9)
  const topGeo = useSector(rIn, rOut, a0, a1, 0.045, 0.008)
  const matGeo = useSector(rIn + 0.04, rIn + 0.46, 196, 300, 0.003)
  const mid = MASTER_FACING
  const rs = 1.74
  const flutes = useMemo(() => {
    const out: number[] = []
    for (let a = a0 + 9; a <= a1 - 9; a += 2.4) out.push(a)
    return out
  }, [])
  return (
    <group position={position}>
      <RoundRug r={1.5} />
      {/* Tischplatte mit gefaster Kante, LED-Lichtband außen und Unterleuchte innen */}
      <mesh geometry={topGeo} position={[0, top - 0.045, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={TOP_C} roughness={0.38} metalness={0.15} />
      </mesh>
      <mesh geometry={matGeo} position={[0, top + 0.004, 0]}>
        <meshStandardMaterial color="#1b1c1f" roughness={0.95} />
      </mesh>
      <ArcBand r={rOut + 0.011} h={0.012} from={a0} to={a1} y={top - 0.03} color={RED} basic />
      <ArcBand r={rIn - 0.004} h={0.008} from={a0 + 1} to={a1 - 1} y={top - 0.06} color={RED} basic side={THREE.BackSide} />
      {/* Kabelkanal und geriffelte Sichtblende an der Außenseite */}
      <ArcBand r={rOut - 0.2} h={0.08} from={a0 + 8} to={a1 - 8} y={top - 0.1} color="#141416" side={THREE.DoubleSide} />
      {flutes.map((a) => (
        <At key={a} a={a} r={rOut - 0.05} y={0}>
          <B p={[0, (top - 0.13) / 2 + 0.07, 0]} s={[0.07, top - 0.13, 0.025]} c="#121214" r={0.6} />
        </At>
      ))}
      <ArcBand r={rOut - 0.075} h={top - 0.12} from={a0 + 8} to={a1 - 8} y={(top - 0.12) / 2 + 0.06} color="#0a0a0c" side={THREE.DoubleSide} />
      <ArcBand r={rOut - 0.09} h={0.07} from={a0 + 8} to={a1 - 8} y={0.035} color="#08080a" side={THREE.DoubleSide} />
      <ArcBand r={rOut - 0.085} h={0.006} from={a0 + 8} to={a1 - 8} y={0.012} color={RED} basic />
      {/* Container an beiden Enden, schlanke Stützen im Beinraum */}
      <At a={a0 + 8} r={(rIn + rOut) / 2} y={0}><Pedestal /></At>
      <At a={a1 - 8} r={(rIn + rOut) / 2} y={0}><Pedestal /></At>
      {[200, 265].map((a) => (
        <At key={a} a={a} r={rOut - 0.14} y={0}>
          <B p={[0, (top - 0.05) / 2, 0]} s={[0.06, top - 0.05, 0.06]} c={METAL} m={0.7} r={0.3} />
          <B p={[0, 0.01, 0.1]} s={[0.06, 0.02, 0.3]} c={METAL} m={0.7} r={0.3} />
        </At>
      ))}

      {/* Bildschirmwand */}
      <CurvedScreen a={mid} r={rs} w={1.2} h={0.34} yc={0.33} tex={scr.ultra} />
      <CurvedScreen a={mid} r={rs + 0.03} w={0.82} h={0.34} yc={0.72} tex={scr.net} post={false} />
      {(() => {
        const p = onArc(mid, rOut - 0.09)
        return (
          <group position={[p.x, top, p.z]} rotation={[0, p.rot, 0]}>
            <B p={[0, 0.02, 0]} s={[0.12, 0.04, 0.12]} c={METAL} m={0.7} r={0.3} />
            <Rod from={[0, 0.02, 0]} to={[0, 0.78, 0]} r={0.022} />
            <Rod from={[0, 0.33, 0]} to={[0, 0.33, rOut - 0.09 - rs - 0.08]} r={0.014} />
            <Rod from={[0, 0.72, 0]} to={[0, 0.72, rOut - 0.09 - rs - 0.1]} r={0.014} />
            {/* Webcam auf dem oberen Bildschirm */}
            <group position={[0, 0.72 + 0.19, rOut - 0.09 - rs - 0.02]}>
              <RoundedBox args={[0.1, 0.03, 0.03]} radius={0.012}>
                <meshStandardMaterial color="#0d0d0f" roughness={0.4} />
              </RoundedBox>
              <mesh position={[0, 0, 0.016]}>
                <circleGeometry args={[0.009, 16]} />
                <meshStandardMaterial color="#0a1a2a" metalness={0.9} roughness={0.1} />
              </mesh>
              <mesh position={[0.03, 0, 0.016]}>
                <circleGeometry args={[0.002, 8]} />
                <meshBasicMaterial color={RED} toneMapped={false} />
              </mesh>
            </group>
          </group>
        )
      })()}
      <FlatMonitor a={mid - 32.5} r={rs - 0.02} w={0.6} h={0.34} yc={0.33} tex={wave} />
      <FlatMonitor a={mid + 32.5} r={rs - 0.02} w={0.6} h={0.34} yc={0.33} tex={scr.net} />
      <FlatMonitor a={mid - 50} r={rs - 0.04} w={0.34} h={0.6} yc={0.46} tex={scr.code} />
      <FlatMonitor a={mid + 50} r={rs - 0.04} w={0.34} h={0.6} yc={0.46} tex={scr.stats} />

      {/* Lautsprecher, Minirack, Gaming-PC */}
      <At a={a0 + 27} r={rOut - 0.24}><StudioSpeaker /></At>
      <At a={a1 - 32} r={rOut - 0.24}><StudioSpeaker /></At>
      <At a={a0 + 8} r={rOut - 0.24}><MiniRack /></At>
      <At a={a1 - 10} r={rOut - 0.3}><GamingPc position={[0, 0, 0]} /></At>

      {/* Arbeitsfläche vorn */}
      <At a={mid} r={rIn + 0.2}><Keyboard /></At>
      <At a={mid + 11} r={rIn + 0.22}><Mouse /></At>
      <At a={mid - 13} r={rIn + 0.2}><MacroPad position={[0, 0, 0]} /></At>
      <At a={mid - 19} r={rIn + 0.22}><MacroPad position={[0, 0, 0]} /></At>
      <At a={mid - 20} r={rOut - 0.08}><MicArm reach={0.62} /></At>
      <At a={mid + 25} r={rIn + 0.24}><PhoneAndMug /></At>
      <At a={a0 + 22} r={rIn + 0.26} turn={0.3}><LaptopOnStand tex={scr.code} /></At>
      <At a={a0 + 42} r={rIn + 0.22}><HeadphoneStand position={[0, 0, 0]} /></At>
      <At a={a1 - 48} r={rOut - 0.16}><DeskLamp /></At>
      <At a={a1 - 24} r={rIn + 0.2}><Bonsai position={[0, 0, 0]} /></At>

      {/* Ringleuchte und Hexagon-Paneele an der Rückwand */}
      <group position={[onArc(mid, 0.35).x, 0, onArc(mid, 0.35).z]}>
        <HaloLight y={2.45} drop={ceilingY - 2.45} />
      </group>
      <group position={[-0.3, 0, 0]}>
        <HexPanels zWall={wallZ} />
      </group>
    </group>
  )
}
