import { cableKind, portsFor } from './cabling'
import type { HardwareLookup } from './rackLogic'
import { deviceName } from './rackLogic'
import type { HardwareModel, PlacedDevice, Rack } from './types'

/** Ebenen der Netzwerktopologie, von oben nach unten */
export const LAYERS = ['Gateway / Firewall', 'Switches', 'Patchfelder', 'Server, Storage, Endgeräte'] as const
export type Layer = 0 | 1 | 2 | 3

export function layerFor(hw: HardwareModel | undefined): Layer {
  if (!hw) return 3
  if (/firewall|gateway|router/i.test(hw.type)) return 0
  if (hw.category === 'network') return 1
  if (hw.category === 'patch') return 2
  return 3
}

export interface TopoNode {
  id: string
  name: string
  device: PlacedDevice
  hw?: HardwareModel
  layer: Layer
  /** Anzahl angeschlossener Datenkabel */
  links: number
  x: number
  y: number
}

export interface TopoEdge {
  /** Schlüssel aus beiden Geräte-IDs (sortiert) */
  key: string
  a: string
  b: string
  cableIds: string[]
  color: string
  vlans: number[]
}

export interface Topology {
  nodes: TopoNode[]
  edges: TopoEdge[]
  width: number
  height: number
  /** Ebenen, die tatsächlich Knoten enthalten, mit x-Position (Spaltenmitte) */
  columns: { layer: Layer; x: number }[]
}

export const NODE_W = 170
export const NODE_H = 46
const GAP_Y = 14
const MIN_GAP_X = 90
const PAD = 30
const HEAD = 24

/**
 * Baut eine automatische Topologie aus den Datenkabeln eines Schranks, von links (Gateway) nach rechts (Endgeräte).
 * Knoten sind Geräte mit Datenports; parallele Kabel zwischen zwei Geräten werden zu einer Kante zusammengefasst.
 * Innerhalb einer Spalte werden Knoten nach dem Mittelwert der Positionen ihrer Nachbarn in den Spalten links davon
 * sortiert (Baryzentrum), damit sich möglichst wenige Linien kreuzen.
 */
export function buildTopology(rack: Rack, lookup: HardwareLookup, minWidth = 0): Topology {
  const nodes = new Map<string, TopoNode>()
  for (const d of rack.devices) {
    const hw = lookup(d.hardwareId)
    if (portsFor(hw, 'data').length === 0) continue
    nodes.set(d.id, { id: d.id, name: deviceName(d, hw), device: d, hw, layer: layerFor(hw), links: 0, x: 0, y: 0 })
  }

  const edges = new Map<string, TopoEdge>()
  for (const c of rack.cables ?? []) {
    if (cableKind(c) !== 'data') continue
    const { deviceId: a } = c.from
    const { deviceId: b } = c.to
    if (a === b || !nodes.has(a) || !nodes.has(b)) continue
    const [x, y] = a < b ? [a, b] : [b, a]
    const key = `${x}|${y}`
    const e = edges.get(key) ?? { key, a: x, b: y, cableIds: [], color: c.color, vlans: [] }
    e.cableIds.push(c.id)
    if (c.vlan !== undefined && !e.vlans.includes(c.vlan)) e.vlans.push(c.vlan)
    edges.set(key, e)
    nodes.get(a)!.links++
    nodes.get(b)!.links++
  }
  for (const e of edges.values()) e.vlans.sort((p, q) => p - q)

  const neighbours = new Map<string, string[]>()
  for (const e of edges.values()) {
    neighbours.set(e.a, [...(neighbours.get(e.a) ?? []), e.b])
    neighbours.set(e.b, [...(neighbours.get(e.b) ?? []), e.a])
  }

  const byLayer: TopoNode[][] = [[], [], [], []]
  for (const n of nodes.values()) byLayer[n.layer].push(n)
  // Startreihenfolge: von oben nach unten im Schrank (wie man vor dem Schrank steht)
  for (const col of byLayer) col.sort((p, q) => q.device.positionU - p.device.positionU)

  const used = byLayer.map((col, i) => ({ col, layer: i as Layer })).filter((c) => c.col.length > 0)
  const maxCount = Math.max(1, ...used.map((c) => c.col.length))
  const height = used.length ? PAD * 2 + HEAD + maxCount * NODE_H + (maxCount - 1) * GAP_Y : 0
  const n = used.length
  const naturalWidth = PAD * 2 + n * NODE_W + Math.max(0, n - 1) * MIN_GAP_X
  const width = Math.max(minWidth, naturalWidth)
  const gapX = n > 1 ? (width - PAD * 2 - n * NODE_W) / (n - 1) : 0

  const columns: Topology['columns'] = []
  const placed = new Set<string>()
  used.forEach(({ col, layer }, i) => {
    if (i > 0) {
      const start = new Map(col.map((nd, idx) => [nd.id, idx]))
      const center = (nd: TopoNode) => {
        const ys = (neighbours.get(nd.id) ?? []).filter((id) => placed.has(id)).map((id) => nodes.get(id)!.y)
        return ys.length ? ys.reduce((s, v) => s + v, 0) / ys.length : Number.POSITIVE_INFINITY
      }
      const keys = new Map(col.map((nd) => [nd.id, center(nd)]))
      col.sort((p, q) => keys.get(p.id)! - keys.get(q.id)! || start.get(p.id)! - start.get(q.id)!)
    }
    const x = n > 1 ? PAD + NODE_W / 2 + i * (NODE_W + gapX) : width / 2
    const total = col.length * NODE_H + (col.length - 1) * GAP_Y
    let y = PAD + HEAD + (height - PAD * 2 - HEAD - total) / 2 + NODE_H / 2
    for (const nd of col) {
      nd.x = x
      nd.y = y
      y += NODE_H + GAP_Y
    }
    col.forEach((nd) => placed.add(nd.id))
    columns.push({ layer, x })
  })

  return { nodes: used.flatMap((c) => c.col), edges: [...edges.values()], width, height, columns }
}

/** Geräte mit Datenports, an denen kein Datenkabel hängt */
export function unconnected(topo: Topology): TopoNode[] {
  return topo.nodes.filter((n) => n.links === 0)
}

/** Netzadresse einer IPv4 mit Präfix, z. B. "10.0.10.11/24" → "10.0.10.0/24"; null ohne Präfix oder bei Fehlern */
export function subnetOf(v: string): string | null {
  const m = v.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/)
  if (!m) return null
  const parts = m.slice(1, 5).map(Number)
  const prefix = Number(m[5])
  if (parts.some((p) => p > 255) || prefix > 32) return null
  const n = ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const net = (n & mask) >>> 0
  return `${net >>> 24}.${(net >>> 16) & 255}.${(net >>> 8) & 255}.${net & 255}/${prefix}`
}

export interface SubnetRow {
  subnet: string
  vlans: number[]
  devices: PlacedDevice[]
}

/** Gruppiert die Geräte eines Schranks nach IP-Netz */
export function subnets(rack: Rack): SubnetRow[] {
  const m = new Map<string, SubnetRow>()
  for (const d of rack.devices) {
    const net = d.network?.ipAddress ? subnetOf(d.network.ipAddress) : null
    if (!net) continue
    const row = m.get(net) ?? { subnet: net, vlans: [], devices: [] }
    row.devices.push(d)
    for (const v of d.network?.vlans ?? []) if (!row.vlans.includes(v)) row.vlans.push(v)
    m.set(net, row)
  }
  const key = (s: string) => s.split(/[./]/).map((x) => x.padStart(3, '0')).join('.')
  return [...m.values()].map((r) => ({ ...r, vlans: r.vlans.sort((a, b) => a - b) })).sort((a, b) => key(a.subnet).localeCompare(key(b.subnet)))
}
