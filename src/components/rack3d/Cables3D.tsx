import { useMemo } from 'react'
import * as THREE from 'three'
import { cableKind, portsFor } from '../../domain/cabling'
import type { HardwareLookup } from '../../domain/rackLogic'
import { FRAME_BOTTOM_MM, occupiesUnits } from '../../domain/rackLogic'
import type { Cable, Rack } from '../../domain/types'
import { U_MM } from '../../domain/types'
import { mm } from './geometry'

const PORT_SPAN = 0.34

interface Props {
  rack: Rack
  lookup: HardwareLookup
  frontRailZ: number
  baseY: number
  highlightId?: string | null
}

/** Kabelverbindungen als Röhren: Datenkabel vorn, Stromkabel hinten. */
export function Cables3D({ rack, lookup, frontRailZ, baseY, highlightId }: Props) {
  const tubes = useMemo(() => {
    const out: { id: string; geometry: THREE.TubeGeometry; color: string }[] = []
    const portPos = (cable: Cable, end: Cable['from']) => {
      const dev = rack.devices.find((d) => d.id === end.deviceId)
      const hw = dev ? lookup(dev.hardwareId) : undefined
      if (!dev || !hw || !occupiesUnits(hw)) return null
      const kind = cableKind(cable)
      const ports = portsFor(hw, kind)
      const idx = Math.max(0, ports.indexOf(end.port))
      const h = mm(hw.heightU * U_MM)
      const y = baseY + mm(FRAME_BOTTOM_MM + (dev.positionU - 1) * U_MM) + h / 2
      if (kind === 'power') {
        const x = (ports.length > 1 ? idx / (ports.length - 1) - 0.5 : 0) * 0.3
        return new THREE.Vector3(x, y, frontRailZ - mm(hw.depthMm) - 0.005)
      }
      // Ports in zwei Reihen bei mehr als 24 Ports
      const rows = ports.length > 24 || hw.heightU >= 2 ? 2 : 1
      const perRow = Math.ceil(ports.length / rows)
      const col = idx % perRow
      const row = Math.floor(idx / perRow)
      const x = -PORT_SPAN / 2 + 0.06 + (perRow > 1 ? col / (perRow - 1) : 0.5) * (PORT_SPAN - 0.06)
      const dy = rows === 2 ? (row === 0 ? 0.006 : -0.006) : 0
      return new THREE.Vector3(x, y + dy, frontRailZ + 0.008)
    }
    for (const c of rack.cables ?? []) {
      const a = portPos(c, c.from)
      const b = portPos(c, c.to)
      if (!a || !b) continue
      const dir = cableKind(c) === 'power' ? -1 : 1
      const bulge = 0.04 + Math.min(0.12, Math.abs(a.y - b.y) * 0.25)
      // Kabel laufen zur nächstgelegenen Seite (Kabelführung) und dort vertikal
      const side = (a.x + b.x) / 2 < 0 ? -1 : 1
      const sx = side * 0.23
      const pts = [
        a,
        new THREE.Vector3(a.x, a.y, a.z + dir * 0.03),
        new THREE.Vector3((a.x + sx) / 2, a.y, a.z + dir * bulge),
        new THREE.Vector3(sx, (a.y + b.y) / 2, a.z + dir * (bulge + 0.02)),
        new THREE.Vector3((b.x + sx) / 2, b.y, b.z + dir * bulge),
        new THREE.Vector3(b.x, b.y, b.z + dir * 0.03),
        b,
      ]
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
      out.push({ id: c.id, geometry: new THREE.TubeGeometry(curve, 48, 0.0028, 6, false), color: c.color })
    }
    return out
  }, [rack, lookup, frontRailZ, baseY])

  return (
    <group>
      {tubes.map((t) => (
        <mesh key={t.id} geometry={t.geometry} castShadow>
          <meshStandardMaterial color={t.color} roughness={0.55} emissive={t.id === highlightId ? t.color : '#000'} emissiveIntensity={t.id === highlightId ? 0.8 : 0} />
        </mesh>
      ))}
    </group>
  )
}
