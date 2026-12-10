import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

/*
 * Garten hinter der Glasfront, möglichst realistisch und trotzdem leicht: Himmel mit Wolken und
 * warmem Horizont, Laubbäume aus vielen Blattkarten (Alpha-Textur, Instancing), Zypressen, Rasen mit
 * echten Grashalmen in Fensternähe, Natursteinterrasse, eingelassener Pool mit bewegtem Wasser,
 * Liegen mit Polstern, Sonnenschirm, Hecken mit Blattstruktur und ein Baumsaum am Horizont.
 * Koordinaten wie im Studio: die Glasfront steht bei x = gx, der Garten liegt bei x > gx.
 */

function seeded(seed: number) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void, seed = 1, repeat?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, seeded(seed))
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(...repeat)
  }
  return tex
}

/** Einmal erzeugte three.js-Ressource, die beim Unmount freigegeben wird (Parameter sind fest je Aufrufstelle) */
function useDisposable<T extends { dispose: () => void }>(make: () => T, _deps?: unknown[]): T {
  const [v] = useState(make)
  useEffect(() => () => v.dispose(), [v])
  return v
}

/** Himmel: tiefes Blau oben, warmer Dunst am Horizont, weiche Haufenwolken */
function useSky() {
  return useDisposable(() => canvasTex(2048, 1024, (g, rnd) => {
    const grad = g.createLinearGradient(0, 0, 0, 1024)
    grad.addColorStop(0, '#2f5f9e')
    grad.addColorStop(0.28, '#5d8fc6')
    grad.addColorStop(0.43, '#a9c4dc')
    grad.addColorStop(0.49, '#f0d3ad')
    grad.addColorStop(0.505, '#e9b98a')
    grad.addColorStop(0.52, '#55634a')
    grad.addColorStop(1, '#2a3324')
    g.fillStyle = grad
    g.fillRect(0, 0, 2048, 1024)
    // Sonne mit Hof
    const sx = 1300
    const sy = 455
    const halo = g.createRadialGradient(sx, sy, 4, sx, sy, 260)
    halo.addColorStop(0, 'rgba(255,248,225,1)')
    halo.addColorStop(0.08, 'rgba(255,236,190,.85)')
    halo.addColorStop(1, 'rgba(255,220,170,0)')
    g.fillStyle = halo
    g.fillRect(sx - 260, sy - 260, 520, 520)
    // Wolken: viele weiche Kreise in Gruppen
    for (let k = 0; k < 26; k++) {
      const cx = rnd() * 2048
      const cy = 120 + rnd() * 300
      const n = 14 + Math.floor(rnd() * 16)
      const scale = 0.5 + rnd() * 1.1
      for (let i = 0; i < n; i++) {
        const x = cx + (rnd() - 0.5) * 260 * scale
        const y = cy + (rnd() - 0.6) * 50 * scale
        const r = (24 + rnd() * 46) * scale
        const cg = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r)
        const shade = y > cy ? 0.55 : 0.85
        cg.addColorStop(0, `rgba(255,255,255,${shade})`)
        cg.addColorStop(0.6, `rgba(244,240,236,${shade * 0.5})`)
        cg.addColorStop(1, 'rgba(240,240,245,0)')
        g.fillStyle = cg
        g.beginPath()
        g.arc(x, y, r, 0, Math.PI * 2)
        g.fill()
      }
    }
  }, 31), [])
}

/** Baumsaum am Horizont als Silhouette mit Alpha */
function useTreeline() {
  return useDisposable(() => {
    const t = canvasTex(2048, 256, (g, rnd) => {
      g.clearRect(0, 0, 2048, 256)
      for (let layer = 0; layer < 3; layer++) {
        const col = ['#5f7a62', '#46604a', '#33493a'][layer]
        g.fillStyle = col
        for (let x = -40; x < 2100; x += 18 + rnd() * 30) {
          const h = 60 + rnd() * 110 + layer * 18
          const r = 22 + rnd() * 34
          g.beginPath()
          g.ellipse(x, 256 - h + r * 0.6, r, r * 1.2, 0, 0, Math.PI * 2)
          g.fill()
          g.fillRect(x - r, 256 - h + r, r * 2, h)
        }
      }
    }, 77)
    t.wrapS = THREE.RepeatWrapping
    t.repeat.set(3, 1)
    return t
  }, [])
}

/** Blattbüschel mit Alpha für Laubbäume */
function useLeafCard() {
  return useDisposable(() => canvasTex(256, 256, (g, rnd) => {
    g.clearRect(0, 0, 256, 256)
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2
      const d = Math.sqrt(rnd()) * 100
      const x = 128 + Math.cos(a) * d
      const y = 128 + Math.sin(a) * d
      const l = 16 + rnd() * 14
      const shade = 90 + Math.floor(rnd() * 90)
      g.fillStyle = `rgb(${Math.floor(shade * 0.55)},${shade + 40},${Math.floor(shade * 0.45)})`
      g.save()
      g.translate(x, y)
      g.rotate(rnd() * Math.PI * 2)
      g.beginPath()
      g.ellipse(0, 0, l, l * 0.42, 0, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(20,40,10,.35)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(-l, 0)
      g.lineTo(l, 0)
      g.stroke()
      g.restore()
    }
  }, 5), [])
}

/** Rasen: viele feine Halme in verschiedenen Grüntönen */
function useLawn() {
  return useDisposable(() => canvasTex(512, 512, (g, rnd) => {
    g.fillStyle = '#3d5d2b'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 16000; i++) {
      const x = rnd() * 512
      const y = rnd() * 512
      const v = rnd()
      g.strokeStyle = v < 0.33 ? '#4f7434' : v < 0.66 ? '#355228' : '#5f8a3c'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (rnd() - 0.5) * 3, y - 3 - rnd() * 5)
      g.stroke()
    }
  }, 9, [24, 32]), [])
}

/** Natursteinplatten (Travertin), groß formatig */
function useStone(repeat: [number, number]) {
  return useDisposable(() => canvasTex(512, 512, (g, rnd) => {
    const tiles = [[0, 0, 256, 512], [256, 0, 256, 256], [256, 256, 256, 256]]
    for (const [x, y, w, h] of tiles) {
      const l = 196 + Math.floor(rnd() * 22)
      g.fillStyle = `rgb(${l},${l - 8},${l - 22})`
      g.fillRect(x, y, w, h)
      for (let i = 0; i < 420; i++) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '120,105,85' : '240,232,220'},${0.05 + rnd() * 0.1})`
        g.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2)
      }
      g.strokeStyle = 'rgba(90,80,70,.55)'
      g.lineWidth = 2
      g.strokeRect(x + 1, y + 1, w - 2, h - 2)
    }
  }, 13, repeat), [repeat[0], repeat[1]])
}

/** Hecke: dichte Blattstruktur */
function useHedge(repeat: [number, number]) {
  return useDisposable(() => canvasTex(256, 256, (g, rnd) => {
    g.fillStyle = '#1d3518'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 2600; i++) {
      const s = 60 + Math.floor(rnd() * 90)
      g.fillStyle = `rgb(${Math.floor(s * 0.35)},${s},${Math.floor(s * 0.3)})`
      g.beginPath()
      g.ellipse(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 1 + rnd() * 2, rnd() * 3, 0, Math.PI * 2)
      g.fill()
    }
  }, 17, repeat), [repeat[0], repeat[1]])
}

/** Normal-Map für bewegtes Wasser */
function useWaterNormals() {
  return useDisposable(() => {
    const N = 256
    const c = document.createElement('canvas')
    c.width = c.height = N
    const g = c.getContext('2d')!
    const img = g.createImageData(N, N)
    const h = (x: number, y: number) =>
      Math.sin((x / N) * Math.PI * 8 + Math.sin((y / N) * Math.PI * 4) * 1.5) * 0.5 +
      Math.sin((y / N) * Math.PI * 12 + (x / N) * Math.PI * 6) * 0.3 +
      Math.sin(((x + y) / N) * Math.PI * 10) * 0.2
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = h(x + 1, y) - h(x - 1, y)
      const dy = h(x, y + 1) - h(x, y - 1)
      const nx = -dx * 2
      const ny = -dy * 2
      const l = Math.hypot(nx, ny, 1)
      const i = (y * N + x) * 4
      img.data[i] = ((nx / l) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255
      img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 6)
    return t
  }, [])
}

interface Inst { p: THREE.Vector3; q: THREE.Quaternion; s: number; c: THREE.Color }

function Instanced({ geometry, material, items, castShadow = false }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Inst[]; castShadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const mat = new THREE.Matrix4()
    items.forEach((it, i) => {
      mat.compose(it.p, it.q, new THREE.Vector3(it.s, it.s, it.s))
      m.setMatrixAt(i, mat)
      m.setColorAt(i, it.c)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={castShadow} />
}

/** Laubbaum: Stamm mit Ästen, Krone aus Blattkarten */
function Tree({ position, scale = 1, seed = 1, leaf }: { position: [number, number, number]; scale?: number; seed?: number; leaf: THREE.Texture }) {
  const geo = useDisposable(() => new THREE.PlaneGeometry(1, 1), [])
  const mat = useDisposable(() => new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 }), [leaf])
  const { cards, branches } = useMemo(() => {
    const rnd = seeded(seed * 97)
    const cards: Inst[] = []
    const lobes = Array.from({ length: 6 }, () => new THREE.Vector3((rnd() - 0.5) * 2.4, 3.6 + rnd() * 1.8, (rnd() - 0.5) * 2.4))
    for (let i = 0; i < 340; i++) {
      const lobe = lobes[i % lobes.length]
      const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.4, rnd() - 0.5).normalize()
      const r = 0.6 + rnd() * 1.0
      const p = lobe.clone().addScaledVector(dir, r)
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6))
      const light = 0.55 + (p.y - 3) * 0.12 + rnd() * 0.2
      cards.push({ p, q, s: 0.9 + rnd() * 0.6, c: new THREE.Color().setHSL(0.24 + rnd() * 0.05, 0.45, THREE.MathUtils.clamp(light * 0.42, 0.16, 0.42)) })
    }
    const branches = lobes.map((l) => ({ to: l, r: 0.05 + rnd() * 0.03 }))
    return { cards, branches }
  }, [seed])
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.22, 3.2, 12]} />
        <meshStandardMaterial color="#4a3a2e" roughness={0.95} />
      </mesh>
      {branches.map((b, i) => {
        const from = new THREE.Vector3(0, 2.8, 0)
        const mid = from.clone().lerp(b.to, 0.5)
        const len = from.distanceTo(b.to)
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.to.clone().sub(from).normalize())
        return (
          <mesh key={i} position={mid} quaternion={q}>
            <cylinderGeometry args={[b.r * 0.6, b.r, len, 8]} />
            <meshStandardMaterial color="#4a3a2e" roughness={0.95} />
          </mesh>
        )
      })}
      <Instanced geometry={geo} material={mat} items={cards} castShadow />
    </group>
  )
}

/** Säulenzypresse */
function Cypress({ position, h = 5 }: { position: [number, number, number]; h?: number }) {
  return (
    <group position={position}>
      <mesh position={[0, h * 0.5, 0]} scale={[1, 1, 1]}>
        <sphereGeometry args={[0.55, 16, 24]} />
        <meshStandardMaterial color="#22401f" roughness={1} />
      </mesh>
      <mesh position={[0, h * 0.5, 0]} scale={[0.55, h * 0.95, 0.55]}>
        <sphereGeometry args={[1, 16, 24]} />
        <meshStandardMaterial color="#263f22" roughness={1} />
      </mesh>
    </group>
  )
}

/** Grashalme in Fensternähe */
function Grass({ x0, x1, z0, z1, hole, count = 9000 }: { x0: number; x1: number; z0: number; z1: number; hole?: [number, number, number, number]; count?: number }) {
  const geo = useDisposable(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.002, 1, 0.03], 3))
    g.computeVertexNormals()
    return g
  }, [])
  const mat = useDisposable(() => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), [])
  const items = useMemo(() => {
    const rnd = seeded(99)
    const [hx0, hx1, hz0, hz1] = hole ?? [0, 0, 0, 0]
    return Array.from({ length: count }, () => ({
      p: new THREE.Vector3(x0 + rnd() * (x1 - x0), 0, z0 + rnd() * (z1 - z0)),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.4, rnd() * 6.3, (rnd() - 0.5) * 0.4)),
      s: 0.07 + rnd() * 0.09,
      c: new THREE.Color().setHSL(0.25 + rnd() * 0.04, 0.5, 0.2 + rnd() * 0.14),
    })).filter(({ p }) => !(p.x > hx0 && p.x < hx1 && p.z > hz0 && p.z < hz1))
  }, [x0, x1, z0, z1, count, hole])
  return <Instanced geometry={geo} material={mat} items={items} />
}

function Lounger({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RoundedBox args={[0.7, 0.06, 1.9]} radius={0.02} position={[0, 0.3, 0]} castShadow>
        <meshStandardMaterial color="#5a4636" roughness={0.6} />
      </RoundedBox>
      {[-0.3, 0.3].map((x) => [-0.8, 0.8].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.14, z]}>
          <boxGeometry args={[0.05, 0.28, 0.05]} />
          <meshStandardMaterial color="#4a3a2c" />
        </mesh>
      )))}
      <RoundedBox args={[0.64, 0.08, 1.2]} radius={0.035} position={[0, 0.37, 0.3]} castShadow>
        <meshStandardMaterial color="#ece6da" roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[0.64, 0.08, 0.7]} radius={0.035} position={[0, 0.55, -0.55]} rotation={[0.6, 0, 0]} castShadow>
        <meshStandardMaterial color="#ece6da" roughness={0.95} />
      </RoundedBox>
    </group>
  )
}

function Parasol({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 2.4, 10]} />
        <meshStandardMaterial color="#cfc8bc" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 2.35, 0]} castShadow>
        <coneGeometry args={[1.5, 0.45, 8, 1, true]} />
        <meshStandardMaterial color="#efe9df" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.28, 0.3, 0.1, 20]} />
        <meshStandardMaterial color="#3a3836" roughness={0.7} />
      </mesh>
    </group>
  )
}

export function Garden({ gx, z0, z1 }: { gx: number; z0: number; z1: number }) {
  const sky = useSky()
  const treeline = useTreeline()
  const leaf = useLeafCard()
  const lawn = useLawn()
  const stone = useStone([2, 8])
  const coping = useStone([1, 4])
  const hedgeA = useHedge([20, 1.5])
  const hedgeB = useHedge([1, 20])
  const water = useWaterNormals()
  const waterMat = useRef<THREE.MeshPhysicalMaterial>(null)
  useFrame((_, dt) => {
    const n = waterMat.current?.normalMap
    if (n) {
      n.offset.x += dt * 0.015
      n.offset.y += dt * 0.008
    }
  })
  const zc = (z0 + z1) / 2
  const poolX = gx + 7.6
  // Öffnung für das eingelassene Becken inkl. Beckenrand
  const px0 = poolX - 2.4, px1 = poolX + 2.4, pz0 = zc - 5.0, pz1 = zc + 5.0
  const poolHole = useMemo<[number, number, number, number]>(() => [px0, px1, pz0, pz1], [px0, px1, pz0, pz1])
  const lx0 = gx, lx1 = gx + 80, lz0 = zc - 55, lz1 = zc + 55
  const lawnPieces: [number, number, number, number][] = [
    [(lx0 + px0) / 2, zc, px0 - lx0, lz1 - lz0],
    [(px1 + lx1) / 2, zc, lx1 - px1, lz1 - lz0],
    [poolX, (lz0 + pz0) / 2, px1 - px0, pz0 - lz0],
    [poolX, (pz1 + lz1) / 2, px1 - px0, lz1 - pz1],
  ]
  const trees: { p: [number, number, number]; s: number }[] = [
    { p: [gx + 14, 0, z0 - 3], s: 1.15 }, { p: [gx + 17, 0, zc - 1], s: 1.35 }, { p: [gx + 13, 0, z1 + 3], s: 1.05 },
    { p: [gx + 22, 0, z0 + 3], s: 1.5 }, { p: [gx + 23, 0, z1 - 1], s: 1.45 }, { p: [gx + 9, 0, z1 + 7], s: 0.95 },
    { p: [gx + 8.5, 0, z0 - 7], s: 1.0 },
  ]
  const cypresses = Array.from({ length: 6 }, (_, i) => z0 - 4 + i * ((z1 - z0 + 8) / 5))
  return (
    <group>
      {/* Himmel und Baumsaum am Horizont */}
      <mesh rotation={[0, -Math.PI / 2, 0]}>
        <sphereGeometry args={[90, 48, 24]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 4.2, 0]}>
        <cylinderGeometry args={[70, 70, 12, 64, 1, true]} />
        <meshBasicMaterial map={treeline} transparent side={THREE.BackSide} depthWrite={false} toneMapped={false} color="#c9d4c0" />
      </mesh>
      {/* Rasen in vier Streifen um die Pool-Öffnung herum */}
      {lawnPieces.map(([cx, cz, w, d], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.02, cz]} receiveShadow>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial map={lawn} roughness={1} />
        </mesh>
      ))}
      <Grass x0={gx + 4.6} x1={gx + 12} z0={z0 - 6} z1={z1 + 6} hole={poolHole} />
      {/* Terrasse aus Travertin */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[gx + 2.2, 0.01, zc]} receiveShadow>
        <planeGeometry args={[4.4, z1 - z0 + 4]} />
        <meshStandardMaterial map={stone} roughness={0.75} />
      </mesh>
      {/* Pool eingelassen: Beckenrand, Fliesenwände, Wasser mit Wellen, Unterwasserlicht */}
      <group position={[poolX, 0, zc]}>
        {[[-2.2, 0, 0.4, 10], [2.2, 0, 0.4, 10], [0, -4.8, 4.8, 0.4], [0, 4.8, 4.8, 0.4]].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.03, z]} receiveShadow>
            <boxGeometry args={[w, 0.06, d]} />
            <meshStandardMaterial map={coping} roughness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, -0.75, 0]}>
          <boxGeometry args={[4.0, 1.5, 9.2]} />
          <meshStandardMaterial color="#7fd0e0" roughness={0.3} side={THREE.BackSide} emissive="#1d8fb0" emissiveIntensity={0.35} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
          <planeGeometry args={[4.0, 9.2]} />
          <meshPhysicalMaterial ref={waterMat} color="#2aa5c0" normalMap={water} normalScale={new THREE.Vector2(0.35, 0.35)} roughness={0.04} metalness={0} transparent opacity={0.82} clearcoat={1} clearcoatRoughness={0.05} />
        </mesh>
        <pointLight position={[0, -0.4, 0]} intensity={2.5} distance={6} color="#3fd0f0" />
        {[-2.6, 0, 2.6].map((z) => <Lounger key={z} position={[-3.0, 0, z]} rotation={Math.PI / 2 + 0.0} />)}
        <Parasol position={[-3.3, 0, -1.3]} />
        <Parasol position={[-3.3, 0, 1.3]} />
      </group>
      {/* Hecken */}
      {[z0 - 8, z1 + 8].map((z) => (
        <RoundedBox key={z} args={[24, 1.7, 1.0]} radius={0.25} position={[gx + 13, 0.85, z]}>
          <meshStandardMaterial map={hedgeA} roughness={1} />
        </RoundedBox>
      ))}
      <RoundedBox args={[1.0, 1.9, z1 - z0 + 17]} radius={0.25} position={[gx + 26, 0.95, zc]}>
        <meshStandardMaterial map={hedgeB} roughness={1} />
      </RoundedBox>
      {/* Zypressen und Laubbäume */}
      {cypresses.map((z, i) => <Cypress key={i} position={[gx + 24.6, 0, z]} h={4.5 + (i % 3) * 0.6} />)}
      {trees.map((t, i) => <Tree key={i} position={t.p} scale={t.s} seed={i + 1} leaf={leaf} />)}
      {/* Buchskugeln an der Terrasse */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[gx + 4.7, 0.32, z0 - 2 + i * ((z1 - z0 + 4) / 8)]} castShadow>
          <icosahedronGeometry args={[0.36, 3]} />
          <meshStandardMaterial map={hedgeA} roughness={1} />
        </mesh>
      ))}
      {/* Sonnenlicht */}
      <directionalLight position={[gx + 40, 18, zc + 12]} intensity={1.3} color="#ffe6c2" />
      <hemisphereLight args={['#bcd4ee', '#4b5c37', 0.15]} />
    </group>
  )
}
