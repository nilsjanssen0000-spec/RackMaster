import { Html } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/*
 * Möbel für das Studio: plastische Pflanzenwand (Moos, Farne, Blattpflanzen, Anthurien) und ein
 * Sideboard im Stil des USM-Haller-Systems (Chromrohre, Kugelverbinder, pulverbeschichtete Bleche).
 * Maße in Metern. Beide stehen mittig an der Stirnwand (Rückseite bei z = 0 der jeweiligen Gruppe).
 */

function seeded(seed: number) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/** Blatt: Länge 1 entlang +y, gefaltete Mittelrippe, nach vorn (+z) gebogen */
function makeLeafGeometry(width: number, bend: number) {
  const seg = 10
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const hw = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * width * 0.5
    const zc = t * t * bend
    pos.push(-hw, t, zc - hw * 0.35, 0, t, zc, hw, t, zc - hw * 0.35)
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 3
    const b = a + 3
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Farnwedel: Stiel entlang +y mit gefiederten Blättchen, die zur Spitze kleiner werden */
function makeFrondGeometry() {
  const pos: number[] = []
  const bendZ = (t: number) => t * t * 0.38
  const pairs = 16
  // Stiel als schmaler Streifen
  for (let i = 0; i < 12; i++) {
    const t0 = i / 12
    const t1 = (i + 1) / 12
    const w = 0.006
    pos.push(-w, t0, bendZ(t0), w, t0, bendZ(t0), w, t1, bendZ(t1), -w, t0, bendZ(t0), w, t1, bendZ(t1), -w, t1, bendZ(t1))
  }
  for (let i = 1; i <= pairs; i++) {
    const t = 0.06 + (i / pairs) * 0.9
    const len = 0.26 * (1 - t) + 0.04
    const wid = len * 0.28
    for (const s of [-1, 1]) {
      const ang = s * (Math.PI / 2 - 0.55) // schräg nach vorn zur Spitze
      const dx = Math.sin(ang)
      const dy = Math.cos(ang) * 0.6 + 0.2
      const nx = -dy
      const ny = dx
      const bx = 0
      const by = t
      const tipX = bx + dx * len
      const tipY = by + dy * len * 0.6
      const mx = bx + dx * len * 0.45
      const my = by + dy * len * 0.27
      const z0 = bendZ(t)
      const zt = bendZ(Math.min(1, tipY)) - 0.015
      pos.push(bx, by, z0, mx + nx * wid, my + ny * wid, z0 + 0.008, tipX, tipY, zt)
      pos.push(bx, by, z0, tipX, tipY, zt, mx - nx * wid, my - ny * wid, z0 + 0.008)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** r = [Drehung in der Wandebene (z), Neigung aus der Wand heraus (x), Drehung um y] */
interface Inst { p: [number, number, number]; r: [number, number, number]; s: [number, number, number]; c: string }

/** Viele gleiche Objekte in einem Draw-Call */
function Scatter({ geometry, items, roughness = 0.75, metalness = 0, side = THREE.DoubleSide, emissive }: { geometry: THREE.BufferGeometry; items: Inst[]; roughness?: number; metalness?: number; side?: THREE.Side; emissive?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const col = new THREE.Color()
    items.forEach((it, i) => {
      e.set(it.r[1], it.r[2], it.r[0], 'ZXY')
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(...it.p), q, new THREE.Vector3(...it.s))
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, col.set(it.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} castShadow={false} receiveShadow>
      <meshStandardMaterial roughness={roughness} metalness={metalness} side={side} emissive={emissive ? '#ffffff' : '#000000'} emissiveIntensity={emissive ?? 0} />
    </instancedMesh>
  )
}

const MOSS = ['#2c4a1c', '#36591f', '#46702a', '#5a8a30', '#3d6b2b', '#6d9a3a', '#284018', '#7fa84a']
const FERN = ['#3f7d2e', '#4c8f34', '#5fa33c', '#2f6a29', '#6cb045', '#3a7438']
const LEAF = ['#1f5a2a', '#24683a', '#2f7a33', '#3f8f4f', '#19492a', '#4a8a3a', '#2a5d34']

/** Plastische Pflanzenwand im Walnussrahmen: Moospolster, Farne, Blattpflanzen und rote Anthurien */
export function PlantWall({ width = 2.8, height = 1.8 }: { width?: number; height?: number }) {
  const frame = 0.07
  const iw = width - frame * 2
  const ih = height - frame * 2
  const geos = useMemo(() => ({
    moss: new THREE.IcosahedronGeometry(1, 1),
    frond: makeFrondGeometry(),
    leaf: makeLeafGeometry(0.42, 0.22),
    longLeaf: makeLeafGeometry(0.16, 0.3),
    spathe: makeLeafGeometry(0.8, 0.12),
    spadix: new THREE.ConeGeometry(0.012, 0.09, 6),
    berry: new THREE.SphereGeometry(1, 8, 6),
  }), [])
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])

  const sets = useMemo(() => {
    const rnd = seeded(2024)
    const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
    const inside = (m = 0.04): [number, number] => [(rnd() - 0.5) * (iw - m * 2), (rnd() - 0.5) * (ih - m * 2)]
    const moss: Inst[] = []
    // dichte Grundschicht aus Moospolstern, dazu einige große Kissen
    for (let i = 0; i < 520; i++) {
      const [x, y] = inside(0.02)
      const r = 0.035 + rnd() * 0.05
      moss.push({ p: [x, y, 0.015 + rnd() * 0.02], r: [rnd() * 6, 0, 0], s: [r * (1 + rnd() * 0.6), r, r * (0.45 + rnd() * 0.35)], c: pick(MOSS) })
    }
    for (let i = 0; i < 40; i++) {
      const [x, y] = inside(0.1)
      const r = 0.1 + rnd() * 0.08
      moss.push({ p: [x, y, 0.03], r: [rnd() * 6, 0, 0], s: [r * 1.3, r, r * 0.55], c: pick(MOSS) })
    }
    const fronds: Inst[] = []
    for (let i = 0; i < 150; i++) {
      const [x, y] = inside(0.12)
      const len = 0.22 + rnd() * 0.32
      // Wedel wachsen eher seitlich und hängen leicht nach unten
      const ang = (rnd() - 0.5) * Math.PI * 1.9 + (rnd() < 0.5 ? 0 : Math.PI)
      fronds.push({ p: [x, y, 0.04 + rnd() * 0.05], r: [ang, 0.1 + rnd() * 0.45, 0], s: [len, len, len], c: pick(FERN) })
    }
    const leaves: Inst[] = []
    for (let i = 0; i < 170; i++) {
      const [x, y] = inside(0.1)
      const len = 0.12 + rnd() * 0.2
      const long = rnd() < 0.3
      leaves.push({ p: [x, y, 0.05 + rnd() * 0.08], r: [rnd() * Math.PI * 2, 0.2 + rnd() * 0.6, 0], s: [len * (long ? 0.5 : 1), len * (long ? 1.6 : 1), len], c: pick(LEAF) })
    }
    // Anthurien: rote, glänzende Hochblätter mit gelbem Kolben, in kleinen Gruppen
    const spathes: Inst[] = []
    const spadix: Inst[] = []
    const berries: Inst[] = []
    for (let g = 0; g < 9; g++) {
      const [cx, cy] = inside(0.2)
      const n = 2 + Math.floor(rnd() * 3)
      for (let k = 0; k < n; k++) {
        const x = cx + (rnd() - 0.5) * 0.22
        const y = cy + (rnd() - 0.5) * 0.18
        const size = 0.07 + rnd() * 0.04
        const ang = (rnd() - 0.5) * 1.2
        spathes.push({ p: [x, y - size * 0.5, 0.16 + rnd() * 0.04], r: [ang, 0.35, 0], s: [size, size, size], c: rnd() < 0.8 ? '#c8102e' : '#e23a5a' })
        spadix.push({ p: [x - Math.sin(ang) * 0.02, y, 0.2 + rnd() * 0.03], r: [ang * 0.6, 0.6, 0], s: [1, 1, 1], c: '#f2c14e' })
      }
    }
    // kleine Blütenrispen (weiß/rosa) und Beeren als Akzente
    for (let g = 0; g < 26; g++) {
      const [cx, cy] = inside(0.08)
      const col = pick(['#f4e9e1', '#f2a7c3', '#ffd36a', '#e8e3f7'])
      for (let k = 0; k < 7; k++) {
        const r = 0.008 + rnd() * 0.008
        berries.push({ p: [cx + (rnd() - 0.5) * 0.07, cy + (rnd() - 0.5) * 0.07, 0.1 + rnd() * 0.05], r: [0, 0, 0], s: [r, r, r], c: col })
      }
    }
    return { moss, fronds, leaves, spathes, spadix, berries }
  }, [iw, ih])

  const frameMat = <meshStandardMaterial color="#2f2219" roughness={0.55} />
  return (
    <group>
      {/* Rahmen und dunkle Trägerplatte */}
      <mesh position={[0, 0, 0.01]} receiveShadow>
        <boxGeometry args={[iw, ih, 0.02]} />
        <meshStandardMaterial color="#14210f" roughness={1} />
      </mesh>
      {[[0, (height - frame) / 2, width, frame], [0, -(height - frame) / 2, width, frame], [-(width - frame) / 2, 0, frame, height], [(width - frame) / 2, 0, frame, height]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.09]} castShadow receiveShadow>
          <boxGeometry args={[w, h, 0.18]} />
          {frameMat}
        </mesh>
      ))}
      {/* versteckte LED oben im Rahmen beleuchtet die Pflanzen von oben */}
      <mesh position={[0, height / 2 - frame - 0.006, 0.16]}>
        <boxGeometry args={[iw - 0.04, 0.008, 0.01]} />
        <meshStandardMaterial color="#ffd9a8" emissive="#ffcf96" emissiveIntensity={4} toneMapped={false} />
      </mesh>
      <pointLight position={[0, height / 2 - 0.15, 0.35]} intensity={1.6} distance={2.4} color="#ffe2b8" />
      <Scatter geometry={geos.moss} items={sets.moss} roughness={1} side={THREE.FrontSide} />
      <Scatter geometry={geos.frond} items={sets.fronds} roughness={0.8} />
      <Scatter geometry={geos.leaf} items={sets.leaves} roughness={0.55} />
      <Scatter geometry={geos.longLeaf} items={sets.leaves.slice(0, 60).map((l, i) => ({ ...l, p: [l.p[0] + 0.05, l.p[1] - 0.04, l.p[2] + 0.02], r: [l.r[0] + 1.7 + i * 0.1, 0.5, 0], c: LEAF[(i + 2) % LEAF.length] }))} roughness={0.6} />
      <Scatter geometry={geos.spathe} items={sets.spathes} roughness={0.25} metalness={0.05} />
      <Scatter geometry={geos.spadix} items={sets.spadix} roughness={0.6} side={THREE.FrontSide} />
      <Scatter geometry={geos.berry} items={sets.berries} roughness={0.7} side={THREE.FrontSide} />
    </group>
  )
}

/** Umgebungs-Map für Chrom, damit die Rohre spiegeln statt schwarz zu wirken */
function useChromeEnv() {
  const gl = useThree((s) => s.gl)
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
    return tex
  }, [gl])
  useEffect(() => () => env.dispose(), [env])
  return env
}

export const USM_ELEMENT_W = 0.75
export const USM_ELEMENT_H = 0.35
export const USM_DEPTH = 0.35
/** USM-Haller gibt es auch 50 cm tief: Sideboards mit Musikanlage, damit der Receiver ganz daraufpasst */
export const USM_DEPTH_DEEP = 0.5

/**
 * Sideboard im Stil des USM-Haller-Systems: 3 Elemente breit, 2 hoch (2,25 × 0,74 × 0,35 m).
 * Anklickbar: öffnet das Lager-Inventar.
 */
export function UsmSideboard({ cols = 3, rows = 2, depth = USM_DEPTH, color = '#30363b', onOpen, itemCount = 0 }: { cols?: number; rows?: number; depth?: number; color?: string; onOpen?: () => void; itemCount?: number }) {
  const env = useChromeEnv()
  const [hover, setHover] = useState(false)
  const W = cols * USM_ELEMENT_W
  const D = depth
  const foot = 0.035
  const ballR = 0.0125
  const tubeR = 0.0095
  const xs = Array.from({ length: cols + 1 }, (_, i) => -W / 2 + i * USM_ELEMENT_W)
  const ys = Array.from({ length: rows + 1 }, (_, i) => foot + i * USM_ELEMENT_H)
  const zs = [0.02, 0.02 + D]
  const top = ys[ys.length - 1]

  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : ''
    return () => { document.body.style.cursor = '' }
  }, [hover])

  const chrome = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e9edf0', metalness: 1, roughness: 0.12, envMap: env, envMapIntensity: 1.1 }), [env])
  const panels0 = useMemo(() => [
    new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.38, envMap: env, envMapIntensity: 0.35 }),
    // Hover: leichtes rotes Glühen als Hinweis, dass man klicken kann
    new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.38, envMap: env, envMapIntensity: 0.35, emissive: new THREE.Color('#ff2a3a'), emissiveIntensity: 0.16 }),
  ], [env, color])
  useEffect(() => () => { chrome.dispose(); panels0.forEach((m) => m.dispose()) }, [chrome, panels0])
  const panel = panels0[hover ? 1 : 0]
  const ballGeo = useMemo(() => new THREE.SphereGeometry(ballR, 20, 14), [])
  const tubeGeo = useMemo(() => new THREE.CylinderGeometry(tubeR, tubeR, 1, 16), [])
  useEffect(() => () => { ballGeo.dispose(); tubeGeo.dispose() }, [ballGeo, tubeGeo])

  const tubes: { p: [number, number, number]; r: [number, number, number]; l: number }[] = []
  for (const y of ys) for (const z of zs) for (let i = 0; i < cols; i++) tubes.push({ p: [(xs[i] + xs[i + 1]) / 2, y, z], r: [0, 0, Math.PI / 2], l: USM_ELEMENT_W - ballR * 2 })
  for (const x of xs) for (const z of zs) for (let j = 0; j < rows; j++) tubes.push({ p: [x, (ys[j] + ys[j + 1]) / 2, z], r: [0, 0, 0], l: USM_ELEMENT_H - ballR * 2 })
  for (const x of xs) for (const y of ys) tubes.push({ p: [x, y, (zs[0] + zs[1]) / 2], r: [Math.PI / 2, 0, 0], l: D - ballR * 2 })

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return // war ein Ziehen zum Umsehen
    e.stopPropagation()
    onOpen?.()
  }
  const t = 0.004 // Blechstärke
  const inset = tubeR + 0.001
  const panels: { p: [number, number, number]; s: [number, number, number] }[] = []
  for (let i = 0; i < cols; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2
    const w = USM_ELEMENT_W - inset * 2
    for (let j = 0; j < rows; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2
      const h = USM_ELEMENT_H - inset * 2
      panels.push({ p: [cx, cy, zs[0] + inset], s: [w, h, t] }) // Rückwand
      panels.push({ p: [cx, cy, zs[1]], s: [w, h, t] }) // Front (Klappe)
    }
    for (const y of ys) panels.push({ p: [cx, y, (zs[0] + zs[1]) / 2], s: [w, t, D - inset * 2] }) // Böden
  }
  for (const x of [xs[0], xs[xs.length - 1]]) for (let j = 0; j < rows; j++) {
    panels.push({ p: [x, (ys[j] + ys[j + 1]) / 2, (zs[0] + zs[1]) / 2], s: [t, USM_ELEMENT_H - inset * 2, D - inset * 2] })
  }

  return (
    <group
      onClick={click}
      onPointerOver={(e) => { if (!onOpen) return; e.stopPropagation(); setHover(true) }}
      onPointerOut={() => setHover(false)}
    >
      {panels.map((pn, i) => (
        <mesh key={`p${i}`} position={pn.p} material={panel} castShadow receiveShadow>
          <boxGeometry args={pn.s} />
        </mesh>
      ))}
      {/* Rundschlösser der Klappen */}
      {xs.slice(0, -1).map((x, i) => ys.slice(0, -1).map((y, j) => (
        <mesh key={`l${i}-${j}`} position={[x + USM_ELEMENT_W / 2, y + USM_ELEMENT_H - 0.035, zs[1] + 0.004]} rotation={[Math.PI / 2, 0, 0]} material={chrome}>
          <cylinderGeometry args={[0.008, 0.008, 0.006, 16]} />
        </mesh>
      )))}
      {tubes.map((tb, i) => (
        <mesh key={`t${i}`} geometry={tubeGeo} material={chrome} position={tb.p} rotation={tb.r} scale={[1, tb.l, 1]} castShadow />
      ))}
      {xs.map((x) => ys.map((y) => zs.map((z) => (
        <mesh key={`b${x}${y}${z}`} geometry={ballGeo} material={chrome} position={[x, y, z]} />
      ))))}
      {/* Stellfüße */}
      {xs.map((x) => zs.map((z) => (
        <mesh key={`f${x}${z}`} position={[x, foot / 2, z]} material={chrome}>
          <cylinderGeometry args={[0.009, 0.012, foot, 12]} />
        </mesh>
      )))}
      {/* Deko auf der Abdeckung: Tischleuchte und Bücher */}
      <group position={[-W / 2 + 0.3, top + 0.002, 0.02 + D * 0.55]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.024, 24]} />
          <meshStandardMaterial color="#8c8580" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.2, 0]} material={chrome}>
          <cylinderGeometry args={[0.006, 0.006, 0.36, 8]} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <sphereGeometry args={[0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f3e6d2" emissive="#ffcf96" emissiveIntensity={0.8} side={THREE.DoubleSide} roughness={0.6} />
        </mesh>
        <pointLight position={[0, 0.3, 0.05]} intensity={0.6} distance={1.4} color="#ffd29a" />
      </group>
      {[['#7a1f24', 0.04], ['#1f2a33', 0.032], ['#c9b79c', 0.028]].map(([c, h], i) => (
        <mesh key={`k${i}`} position={[W / 2 - 0.35, top + 0.004 + (h as number) / 2 + [0, 0.04, 0.072][i], 0.02 + D * 0.5]} rotation={[0, 0.1 * (i - 1), 0]} castShadow>
          <boxGeometry args={[0.28 - i * 0.02, h as number, 0.2 - i * 0.01]} />
          <meshStandardMaterial color={c as string} roughness={0.85} />
        </mesh>
      ))}
      {hover && (
        <Html position={[0, top + 0.18, zs[1]]} center zIndexRange={[20, 0]}>
          <div className="scene-tag">Lager-Inventar öffnen · {itemCount} {itemCount === 1 ? 'Position' : 'Positionen'}</div>
        </Html>
      )}
    </group>
  )
}
