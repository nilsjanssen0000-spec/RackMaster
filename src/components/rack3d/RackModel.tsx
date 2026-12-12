import { Edges } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { HardwareLookup } from '../../domain/rackLogic'
import { extendKind, FRAME_BOTTOM_MM, occupiesUnits } from '../../domain/rackLogic'
import type { DoorType, HardwareModel, PlacedDevice, Rack } from '../../domain/types'
import { U_MM } from '../../domain/types'
import type { MountGeo } from './geometry'
import { mm, mountGeo, rackDimensions } from './geometry'
import { Cables3D } from './Cables3D'
import { ImportedModel } from './ImportedModel'
import { faceGlowTexture, faceTexture, perforationTexture, railTexture, uLabelTexture } from './textures'
import { deviceHw } from '../../domain/modules'
import { useHoverStore } from '../../store/useHoverStore'

/** vorderstes Gerät unter dem Zeiger (Glastüren und Rahmen direkt davor zählen nicht) */
function frontDeviceId(e: ThreeEvent<PointerEvent>): string | null {
  const first = e.intersections[0]?.distance ?? 0
  for (const hit of e.intersections) {
    // Wände oder Möbel davor verdecken das Gerät, Glastür und Rahmen direkt davor nicht
    if (hit.distance - first > 0.6) return null
    let o: THREE.Object3D | null = hit.object
    while (o) {
      if (typeof o.userData.deviceId === 'string') return o.userData.deviceId
      o = o.parent
    }
  }
  return null
}

/** Info-Pop-up: Gerät unter der Maus merken, nur ohne gedrückte Maustaste (nicht beim Kameraziehen) */
function hoverDevice(e: ThreeEvent<PointerEvent>, rackId: string, deviceId: string) {
  const st = useHoverStore.getState()
  if (e.nativeEvent.buttons !== 0) { if (st.tip) st.clearTip(); return }
  if (frontDeviceId(e) !== deviceId) return
  st.setTip({ rackId, deviceId, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
}


const FRAME_COLOR = '#2a2d33'
const POST = 0.04
const PANEL = 0.012
const RAIL_W = 0.018
const RAIL_D = 0.04


export interface RackModelProps {
  rack: Rack
  lookup: HardwareLookup
  selectedId: string | null
  doorsOpen: boolean
  showSideWalls: boolean
  errorDeviceIds: Set<string>
  onSelect: (id: string | null) => void
  /** Optionale Heatmap: Gerätefarbe nach Ansaugtemperatur und Abluftfarbe je HE (Index 0 = U1) */
  heat?: { deviceColors: Map<string, string>; exhaustColors: string[] }
  /** Kabelverbindungen anzeigen; optional ein hervorgehobenes Kabel */
  showCables?: boolean
  highlightCableId?: string | null
  /** Doppelklick auf einen ausziehbaren Fachboden / eine Schublade */
  onToggleExtend?: (id: string) => void
  /** Graue Montagewand hinter Wandschränken zeigen (Einzelansicht); im Raum hängt der Schrank an der Nischenwand */
  showMountWall?: boolean
}


function Box({ size, position, color = FRAME_COLOR, metalness = 0.6, roughness = 0.45 }: {
  size: [number, number, number]
  position: [number, number, number]
  color?: string
  metalness?: number
  roughness?: number
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  )
}

function Door({ type, width, height, hingeX, z, open, rear }: {
  type: DoorType
  width: number
  height: number
  hingeX: number
  z: number
  open: boolean
  rear?: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const target = open ? (rear ? 1.9 : -1.9) : 0
  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target, 6, dt)
  })

  const perf = useMemo(() => {
    if (type !== 'perforated') return null
    const t = perforationTexture().clone()
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
    t.repeat.set(width / 0.012, height / 0.012)
    t.needsUpdate = true
    return t
  }, [type, width, height])

  if (type === 'none') return null
  const frame = 0.03
  const dir = rear ? -1 : 1
  return (
    <group ref={group} position={[hingeX, 0, z]}>
      {/* Türrahmen */}
      <group position={[(dir * width) / 2, 0, 0]}>
        <Box size={[width, frame, 0.02]} position={[0, height / 2 - frame / 2, 0]} />
        <Box size={[width, frame, 0.02]} position={[0, -height / 2 + frame / 2, 0]} />
        <Box size={[frame, height, 0.02]} position={[-width / 2 + frame / 2, 0, 0]} />
        <Box size={[frame, height, 0.02]} position={[width / 2 - frame / 2, 0, 0]} />
        {/* Griff */}
        <Box size={[0.015, 0.18, 0.025]} position={[(dir * (width / 2 - 0.05)), 0, rear ? -0.02 : 0.02]} color="#9aa1ab" />
        <mesh>
          <planeGeometry args={[width - frame * 2, height - frame * 2]} />
          {type === 'glass' ? (
            <meshPhysicalMaterial color="#9fb7c9" transparent opacity={0.18} roughness={0.05} metalness={0} side={THREE.DoubleSide} depthWrite={false} />
          ) : (
            <meshStandardMaterial color="#2a2d33" metalness={0.4} roughness={0.5} alphaMap={perf ?? undefined} transparent alphaTest={0.5} side={THREE.DoubleSide} />
          )}
        </mesh>
      </group>
    </group>
  )
}

function Device({ device, hw, rack, frontRailZ, baseY, selected, hasError, onSelect, heatColor, geo, onToggleExtend }: {
  device: PlacedDevice
  hw: HardwareModel
  rack: Rack
  frontRailZ: number
  baseY: number
  selected: boolean
  hasError: boolean
  onSelect: (id: string) => void
  heatColor?: string
  geo: MountGeo
  onToggleExtend?: (id: string) => void
}) {
  const tex = useMemo(() => faceTexture(hw), [hw])
  const glowTex = useMemo(() => faceGlowTexture(hw), [hw])
  const kind = extendKind(hw)
  const slide = useRef<THREE.Group>(null)
  const depthM = Math.max(0.02, mm(hw.depthMm))
  // Auszug: Vollauszug ca. 75 % der Tiefe, weich animiert
  const slideTarget = kind && device.extended ? depthM * 0.75 : 0
  useFrame((_, dt) => {
    const g = slide.current
    if (!g) return
    g.position.z = THREE.MathUtils.damp(g.position.z, slideTarget, 7, dt)
  })
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    // nur echter Linksklick, kein Ende einer Kamera-Drehung oder Rechtsklick
    if (e.delta > 4 || e.nativeEvent.button !== 0 || e.nativeEvent.ctrlKey) return
    onSelect(device.id)
  }
  const dbl = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (kind) onToggleExtend?.(device.id)
  }
  const FACE_W = geo.faceW
  const BODY_W = geo.bodyW

  if (!occupiesUnits(hw)) {
    // 0U-Gerät (z. B. vertikale PDU) seitlich hinten
    const { W, D, H } = rackDimensions(rack)
    const h = H * 0.85
    return (
      <mesh position={[W / 2 - 0.07, baseY + H / 2, -D / 2 + 0.08]} onClick={click} castShadow>
        <boxGeometry args={[0.05, h, 0.06]} />
        <meshStandardMaterial color={hw.color} metalness={0.4} roughness={0.5} emissive={selected ? '#2f6bff' : '#000'} emissiveIntensity={selected ? 0.5 : 0} />
      </mesh>
    )
  }

  const h = mm(hw.heightU * U_MM) - 0.0015
  const y = baseY + mm(FRAME_BOTTOM_MM + (device.positionU - 1) * U_MM) + h / 2 + 0.00075
  const depth = depthM
  const bodyColor = heatColor ? new THREE.Color(heatColor).multiplyScalar(0.6) : new THREE.Color(hw.color).multiplyScalar(0.7)
  if (hw.modelUrl && /^(data:|https:\/\/)/.test(hw.modelUrl)) {
    const w = Math.min(FACE_W, mm(hw.widthMm))
    const box = (
      <mesh position={[0, y, frontRailZ - depth / 2]}>
        <boxGeometry args={[w, h * 0.98, depth]} />
        <meshStandardMaterial color={bodyColor} metalness={0.55} roughness={0.5} />
      </mesh>
    )
    return (
      <group onClick={click}>
        <group position={[0, y, frontRailZ + 0.004 - depth / 2]}>
          <ImportedModel url={hw.modelUrl} size={[w, h, depth + 0.008]} fallback={<group position={[0, -y, -(frontRailZ + 0.004 - depth / 2)]}>{box}</group>} highlight={heatColor ?? (selected ? '#2f6bff' : hasError ? '#ff3b3b' : undefined)} />
        </group>
        {selected && (
          <mesh position={[0, y, frontRailZ - depth / 2]}>
            <boxGeometry args={[w, h, depth]} />
            <meshBasicMaterial transparent opacity={0} />
            <Edges color="#5b8cff" lineWidth={2} />
          </mesh>
        )}
      </group>
    )
  }
  if (kind) {
    const bw = Math.min(BODY_W, mm(hw.widthMm))
    const plate = 0.0025
    const wallH = kind === 'drawer' ? h * 0.86 : Math.min(h * 0.35, 0.018)
    const bottomY = y - h / 2 + 0.006
    const metal = { color: bodyColor, metalness: 0.5, roughness: 0.55 }
    const railLen = Math.max(0.05, depth - 0.02)
    return (
      <group onClick={click} onDoubleClick={dbl}>
        {/* feste Teleskopschienen an beiden Seiten und Befestigungswinkel */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * (bw / 2 + 0.006), bottomY + 0.012, frontRailZ - railLen / 2 - 0.004]}>
              <boxGeometry args={[0.006, 0.02, railLen]} />
              <meshStandardMaterial color="#8c939d" metalness={0.85} roughness={0.3} />
            </mesh>
            <mesh position={[s * (geo.railX + 0.004), bottomY + 0.012, frontRailZ - 0.002]}>
              <boxGeometry args={[(FACE_W - bw) / 2, 0.03, 0.003]} />
              <meshStandardMaterial color={hw.color} metalness={0.5} roughness={0.5} />
            </mesh>
          </group>
        ))}
        <group ref={slide}>
          {/* Boden */}
          <mesh position={[0, bottomY, frontRailZ - depth / 2]} castShadow receiveShadow>
            <boxGeometry args={[bw, plate, depth]} />
            <meshStandardMaterial {...metal} />
          </mesh>
          {/* Seiten und Rückwand */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (bw / 2 - plate / 2), bottomY + wallH / 2, frontRailZ - depth / 2]} castShadow>
              <boxGeometry args={[plate, wallH, depth]} />
              <meshStandardMaterial {...metal} />
            </mesh>
          ))}
          <mesh position={[0, bottomY + wallH / 2, frontRailZ - depth + plate / 2]}>
            <boxGeometry args={[bw, wallH, plate]} />
            <meshStandardMaterial {...metal} />
          </mesh>
          {/* bewegliche Innenschienen */}
          {[-1, 1].map((s) => (
            <mesh key={`r${s}`} position={[s * (bw / 2 + 0.003), bottomY + 0.012, frontRailZ - railLen / 2 - 0.004]}>
              <boxGeometry args={[0.003, 0.014, railLen]} />
              <meshStandardMaterial color="#b4bac2" metalness={0.9} roughness={0.25} />
            </mesh>
          ))}
          {kind === 'drawer' ? (
            <mesh position={[0, y, frontRailZ + 0.003]} castShadow>
              <boxGeometry args={[bw + 0.012, h, 0.004]} />
              <meshStandardMaterial attach="material-0" color={hw.color} />
              <meshStandardMaterial attach="material-1" color={hw.color} />
              <meshStandardMaterial attach="material-2" color={hw.color} />
              <meshStandardMaterial attach="material-3" color={hw.color} />
              <meshStandardMaterial attach="material-4" map={tex} color={heatColor ?? '#ffffff'} metalness={0.15} roughness={0.6} emissive={heatColor ?? (selected ? '#2f6bff' : hasError ? '#ff3b3b' : '#000000')} emissiveIntensity={heatColor ? 0.35 : selected ? 0.12 : hasError ? 0.2 : 0} />
              <meshStandardMaterial attach="material-5" color={hw.color} />
              {selected && <Edges color="#5b8cff" lineWidth={2} />}
            </mesh>
          ) : (
            <>
              {/* Frontlippe mit Griffmulde */}
              <mesh position={[0, bottomY + wallH / 2, frontRailZ + 0.002]} castShadow>
                <boxGeometry args={[bw + 0.012, wallH, 0.004]} />
                <meshStandardMaterial color={hw.color} metalness={0.5} roughness={0.5} emissive={selected ? '#2f6bff' : hasError ? '#ff3b3b' : '#000'} emissiveIntensity={selected ? 0.25 : hasError ? 0.3 : 0} />
              </mesh>
              <mesh position={[0, bottomY + wallH / 2, frontRailZ + 0.006]}>
                <boxGeometry args={[Math.min(0.12, bw * 0.4), Math.max(0.006, wallH * 0.4), 0.006]} />
                <meshStandardMaterial color="#9aa1ab" metalness={0.85} roughness={0.3} />
              </mesh>
              {/* unsichtbare Trefferfläche über die volle Höhe */}
              <mesh position={[0, y, frontRailZ - depth / 2]}>
                <boxGeometry args={[bw, h, depth]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                {selected && <Edges color="#5b8cff" lineWidth={2} />}
              </mesh>
            </>
          )}
        </group>
      </group>
    )
  }
  return (
    <group onClick={click}>
      <mesh position={[0, y, frontRailZ - depth / 2]} castShadow receiveShadow>
        <boxGeometry args={[Math.min(BODY_W, mm(hw.widthMm)), h * 0.98, depth]} />
        <meshStandardMaterial color={bodyColor} metalness={0.55} roughness={0.5} />
      </mesh>
      <mesh position={[0, y, frontRailZ + 0.003]} castShadow>
        <boxGeometry args={[FACE_W, h, 0.004]} />
        <meshStandardMaterial attach="material-0" color={hw.color} />
        <meshStandardMaterial attach="material-1" color={hw.color} />
        <meshStandardMaterial attach="material-2" color={hw.color} />
        <meshStandardMaterial attach="material-3" color={hw.color} />
        <meshStandardMaterial key={heatColor || selected || hasError ? 'flat' : 'glow'} attach="material-4" map={tex} color={heatColor ?? '#ffffff'} metalness={0.15} roughness={0.6} emissiveMap={heatColor || selected || hasError ? null : glowTex} emissive={heatColor ?? (selected ? '#2f6bff' : hasError ? '#ff3b3b' : '#ffffff')} emissiveIntensity={heatColor ? 0.35 : selected ? 0.12 : hasError ? 0.2 : 1.1} />
        <meshStandardMaterial attach="material-5" color={hw.color} />
        {selected && <Edges color="#5b8cff" lineWidth={2} />}
      </mesh>
    </group>
  )
}

export function RackModel({ rack, lookup, selectedId, doorsOpen, showSideWalls, errorDeviceIds, onSelect, heat, showCables, highlightCableId, onToggleExtend, showMountWall = true }: RackModelProps) {
  const c = rack.config
  const geo = mountGeo(c.mountInch ?? 19)
  const RAIL_X = geo.railX
  const FACE_W = geo.faceW
  const { W, D, H, lift } = rackDimensions(rack)
  const cx = H / 2 + lift
  const frontZ = D / 2
  const frontRailZ = frontZ - mm(c.frontRailOffsetMm)
  const rearRailZ = Math.max(-D / 2 + 0.05, frontRailZ - mm(c.railSpacingMm))
  const mountH = mm(c.heightU * U_MM)
  const mountY = lift + mm(FRAME_BOTTOM_MM) + mountH / 2

  const railTex = useMemo(() => railTexture(c.heightU), [c.heightU])
  const labelTex = useMemo(() => uLabelTexture(c.heightU), [c.heightU])

  const posts: [number, number][] = [
    [-W / 2 + POST / 2, frontZ - POST / 2],
    [W / 2 - POST / 2, frontZ - POST / 2],
    [-W / 2 + POST / 2, -frontZ + POST / 2],
    [W / 2 - POST / 2, -frontZ + POST / 2],
  ]

  return (
    <group onPointerMissed={(e) => { if (e.button === 0) onSelect(null) }}>
      {/* Rahmen */}
      {posts.map(([x, z], i) => (
        <Box key={i} size={[POST, H, POST]} position={[x, cx, z]} />
      ))}
      <Box size={[W, PANEL, D]} position={[0, lift + H - PANEL / 2, 0]} />
      <Box size={[W, PANEL * 2, D]} position={[0, lift + PANEL, 0]} />
      {/* Querstreben */}
      {[lift + mm(FRAME_BOTTOM_MM) - 0.02, lift + H - mm(80) + 0.02].map((y, i) => (
        <group key={i}>
          <Box size={[W, 0.03, 0.03]} position={[0, y, frontZ - 0.02]} />
          <Box size={[W, 0.03, 0.03]} position={[0, y, -frontZ + 0.02]} />
        </group>
      ))}

      {/* Seitenwände */}
      {showSideWalls && c.sideWallLeft && <Box size={[PANEL, H - 0.02, D - 0.02]} position={[-W / 2 - PANEL / 2, cx, 0]} color="#30343b" metalness={0.35} roughness={0.55} />}
      {showSideWalls && c.sideWallRight && <Box size={[PANEL, H - 0.02, D - 0.02]} position={[W / 2 + PANEL / 2, cx, 0]} color="#30343b" metalness={0.35} roughness={0.55} />}

      {/* 19"-Montageschienen vorne und hinten */}
      {[frontRailZ, rearRailZ].map((z, zi) =>
        [-1, 1].map((s) => (
          <mesh key={`${zi}${s}`} position={[s * (RAIL_X + RAIL_W / 2 - 0.004), mountY, z - RAIL_D / 2]} castShadow>
            <boxGeometry args={[RAIL_W, mountH, RAIL_D]} />
            <meshStandardMaterial attach="material-0" color="#23262b" />
            <meshStandardMaterial attach="material-1" color="#23262b" />
            <meshStandardMaterial attach="material-2" color="#23262b" />
            <meshStandardMaterial attach="material-3" color="#23262b" />
            <meshStandardMaterial attach="material-4" map={railTex} metalness={0.5} roughness={0.5} />
            <meshStandardMaterial attach="material-5" map={railTex} metalness={0.5} roughness={0.5} />
          </mesh>
        )),
      )}
      {/* Seitliche Verbindungsprofile der Schienen */}
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.01, 0.02, Math.max(0.01, frontRailZ - rearRailZ)]} position={[s * (RAIL_X + 0.02), lift + mm(FRAME_BOTTOM_MM) - 0.01, (frontRailZ + rearRailZ) / 2]} color="#2b2f36" />
      ))}
      {/* U-Nummern */}
      <mesh position={[-(RAIL_X + RAIL_W + 0.0035), mountY, frontRailZ + 0.001]}>
        <planeGeometry args={[0.0125, mountH]} />
        <meshBasicMaterial map={labelTex} transparent depthWrite={false} />
      </mesh>

      {/* Geräte */}
      {rack.devices.map((d) => {
        const hw = deviceHw(d, lookup)
        if (!hw) return null
        return (
          <group
            key={d.id}
            userData={{ deviceId: d.id }}
            onPointerOver={(e) => hoverDevice(e, rack.id, d.id)}
            onPointerMove={(e) => hoverDevice(e, rack.id, d.id)}
            onPointerOut={() => useHoverStore.getState().clearTip(d.id)}
          >
          <Device
            device={d}
            hw={hw}
            rack={rack}
            frontRailZ={frontRailZ}
            baseY={lift}
            selected={d.id === selectedId}
            hasError={errorDeviceIds.has(d.id)}
            onSelect={onSelect}
            heatColor={heat?.deviceColors.get(d.id)}
            geo={geo}
            onToggleExtend={onToggleExtend}
          />
          </group>
        )
      })}

      {showCables && <Cables3D rack={rack} lookup={lookup} frontRailZ={frontRailZ} baseY={lift} highlightId={highlightCableId} />}

      {/* Abluftfahne der Heatmap hinter den Geräten */}
      {heat &&
        heat.exhaustColors.map((color, i) => (
          <mesh key={`hx${i}`} position={[0, lift + mm(FRAME_BOTTOM_MM + (i + 0.5) * U_MM), rearRailZ - 0.06]}>
            <boxGeometry args={[FACE_W * 0.95, mm(U_MM) * 0.98, 0.1]} />
            <meshBasicMaterial color={color} transparent opacity={0.28} depthWrite={false} />
          </mesh>
        ))}

      {/* Türen */}
      <group position={[0, cx, 0]}>
        <Door type={c.frontDoor} width={W - 0.01} height={H - 0.03} hingeX={-W / 2 + 0.005} z={frontZ + 0.012} open={doorsOpen} />
        <Door type={c.rearDoor} width={W - 0.01} height={H - 0.03} hingeX={W / 2 - 0.005} z={-frontZ - 0.012} open={doorsOpen} rear />
      </group>

      {/* Sockel / Füße / Rollen */}
      {c.mounting === 'floor' && c.base === 'plinth' && lift > 0 && (
        <Box size={[W - 0.02, lift, D - 0.02]} position={[0, lift / 2, 0]} color="#121315" />
      )}
      {c.mounting === 'floor' && c.base !== 'plinth' && lift > 0 &&
        posts.map(([x, z], i) => (
          <group key={i} position={[x * 0.92, 0, z * 0.92]}>
            {c.base === 'feet' ? (
              <>
                <mesh position={[0, lift / 2, 0]} castShadow>
                  <cylinderGeometry args={[0.008, 0.008, lift, 12]} />
                  <meshStandardMaterial color="#9aa1ab" metalness={0.9} roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.006, 0]} castShadow>
                  <cylinderGeometry args={[0.025, 0.028, 0.012, 20]} />
                  <meshStandardMaterial color="#202226" />
                </mesh>
              </>
            ) : (
              <>
                <Box size={[0.05, 0.01, 0.05]} position={[0, lift - 0.005, 0]} color="#3a3f47" />
                <mesh position={[0, Math.min(0.03, lift / 2), 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[Math.min(0.03, lift / 2), Math.min(0.03, lift / 2), 0.02, 20]} />
                  <meshStandardMaterial color="#111" roughness={0.8} />
                </mesh>
              </>
            )}
          </group>
        ))}

      {/* Wand bei Wandmontage */}
      {c.mounting === 'wall' && showMountWall && (
        <mesh position={[0, 1.4, -D / 2 - 0.01]} receiveShadow>
          <planeGeometry args={[3, 2.8]} />
          <meshStandardMaterial color="#6d7179" roughness={0.95} />
        </mesh>
      )}
    </group>
  )
}
