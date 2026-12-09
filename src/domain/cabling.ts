import type { HardwareLookup } from './rackLogic'
import { deviceName } from './rackLogic'
import type { Cable, CableEnd, HardwareModel, PlacedDevice, Rack } from './types'
import { CABLE_TYPES } from './types'

/** Portnamen eines Geräts: Datenports 1..n; Stromanschlüsse PSU1/PSU2 bei Verbrauchern, Ausgänge bei PDUs/USVs. */
export function portsFor(hw: HardwareModel | undefined, kind: 'data' | 'power'): string[] {
  if (!hw) return []
  if (kind === 'data') return Array.from({ length: Math.max(0, Math.floor(hw.networkPorts)) }, (_, i) => String(i + 1))
  if (hw.category === 'power' && hw.type.match(/pdu|usv|verteiler/i)) return Array.from({ length: 12 }, (_, i) => `OUT${i + 1}`)
  if (hw.powerW <= 0) return []
  return hw.powerW >= 300 ? ['PSU1', 'PSU2'] : ['PSU1']
}

export function cableKind(c: Pick<Cable, 'type'>): 'data' | 'power' {
  return CABLE_TYPES[c.type].data ? 'data' : 'power'
}

const endKey = (e: CableEnd) => `${e.deviceId}#${e.port}`

/** Belegte Ports: Schlüssel "deviceId#port" → Kabel */
export function portUsage(cables: Cable[]): Map<string, Cable> {
  const m = new Map<string, Cable>()
  for (const c of cables) {
    m.set(endKey(c.from), c)
    m.set(endKey(c.to), c)
  }
  return m
}

export function nextCableNumber(cables: Cable[], prefix = 'K-'): string {
  let max = 0
  for (const c of cables) {
    const m = c.number.match(/(\d+)\s*$/)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`
}

export type CableCheck = { ok: true } | { ok: false; reason: string }

export function validateCable(rack: Rack, cable: Cable, lookup: HardwareLookup): CableCheck {
  const cables = (rack.cables ?? []).filter((c) => c.id !== cable.id)
  if (!cable.number.trim()) return { ok: false, reason: 'Kabelnummer fehlt.' }
  if (cables.some((c) => c.number.trim().toLowerCase() === cable.number.trim().toLowerCase())) {
    return { ok: false, reason: `Kabelnummer „${cable.number}“ ist bereits vergeben.` }
  }
  if (!(cable.type in CABLE_TYPES)) return { ok: false, reason: 'Unbekannter Kabeltyp.' }
  if (cable.lengthM !== undefined && (!Number.isFinite(cable.lengthM) || cable.lengthM <= 0 || cable.lengthM > 500)) {
    return { ok: false, reason: 'Länge muss zwischen 0 und 500 m liegen.' }
  }
  if (cable.vlan !== undefined && !isValidVlan(cable.vlan)) return { ok: false, reason: 'VLAN muss zwischen 1 und 4094 liegen.' }
  const kind = cableKind(cable)
  const used = portUsage(cables)
  for (const [label, end] of [['Start', cable.from], ['Ende', cable.to]] as const) {
    const dev = rack.devices.find((d) => d.id === end.deviceId)
    if (!dev) return { ok: false, reason: `${label}: Gerät wählen.` }
    const hw = lookup(dev.hardwareId)
    const ports = portsFor(hw, kind)
    if (ports.length === 0) {
      return { ok: false, reason: `${label}: ${deviceName(dev, hw)} hat keine ${kind === 'data' ? 'Datenports' : 'Stromanschlüsse'}.` }
    }
    if (!end.port) return { ok: false, reason: `${label}: Port wählen.` }
    if (!ports.includes(end.port)) {
      return { ok: false, reason: `${label}: ${deviceName(dev, hw)} hat keinen ${kind === 'data' ? 'Datenport' : 'Stromanschluss'} „${end.port}“.` }
    }
    const other = used.get(endKey(end))
    if (other) return { ok: false, reason: `${label}: Port ${end.port} an ${deviceName(dev, hw)} ist schon mit ${other.number} belegt.` }
  }
  if (endKey(cable.from) === endKey(cable.to)) return { ok: false, reason: 'Start und Ende dürfen nicht derselbe Port sein.' }
  return { ok: true }
}

/** Entfernt Kabel, die an ein nicht mehr vorhandenes Gerät angeschlossen sind. */
export function pruneCables(cables: Cable[] | undefined, devices: PlacedDevice[]): Cable[] {
  const ids = new Set(devices.map((d) => d.id))
  return (cables ?? []).filter((c) => ids.has(c.from.deviceId) && ids.has(c.to.deviceId))
}

// --- Netzwerkadressen ---------------------------------------------------------

export function isValidVlan(v: number): boolean {
  return Number.isInteger(v) && v >= 1 && v <= 4094
}

/** IPv4 mit optionalem Präfix (/0–/32), ohne führende Nullen */
export function isValidIPv4(v: string): boolean {
  const m = v.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/)
  if (!m) return false
  const octets = m.slice(1, 5)
  if (octets.some((o) => Number(o) > 255 || (o.length > 1 && o.startsWith('0')))) return false
  return m[5] === undefined || Number(m[5]) <= 32
}

/** Normalisiert MAC-Adressen (aa-bb-…, AABB.CCDD.EEFF, aabbccddeeff) auf aa:bb:cc:dd:ee:ff; null wenn ungültig */
export function normalizeMac(v: string): string | null {
  const hex = v.trim().toLowerCase().replace(/[:\-.]/g, '')
  if (!/^[0-9a-f]{12}$/.test(hex)) return null
  return hex.match(/.{2}/g)!.join(':')
}

/** Parst "10, 20, 30-32" zu [10, 20, 30, 31, 32]; null bei Fehlern */
export function parseVlanList(v: string): number[] | null {
  const out = new Set<number>()
  for (const part of v.split(/[,;\s]+/).filter(Boolean)) {
    const range = part.match(/^(\d+)-(\d+)$/)
    if (range) {
      const a = Number(range[1])
      const b = Number(range[2])
      if (!isValidVlan(a) || !isValidVlan(b) || b < a || b - a > 256) return null
      for (let i = a; i <= b; i++) out.add(i)
    } else {
      const n = Number(part)
      if (!isValidVlan(n)) return null
      out.add(n)
    }
  }
  return [...out].sort((a, b) => a - b)
}

export interface AddressConflict {
  kind: 'ip' | 'mac'
  value: string
  devices: { rack: Rack; device: PlacedDevice }[]
}

/** Doppelte IP- oder MAC-Adressen über alle Schränke */
export function addressConflicts(racks: Rack[]): AddressConflict[] {
  const maps = { ip: new Map<string, AddressConflict['devices']>(), mac: new Map<string, AddressConflict['devices']>() }
  for (const rack of racks) {
    for (const device of rack.devices) {
      const ip = device.network?.ipAddress?.split('/')[0].trim()
      const mac = device.network?.macAddress ? normalizeMac(device.network.macAddress) : null
      if (ip) maps.ip.set(ip, [...(maps.ip.get(ip) ?? []), { rack, device }])
      if (mac) maps.mac.set(mac, [...(maps.mac.get(mac) ?? []), { rack, device }])
    }
  }
  const out: AddressConflict[] = []
  for (const kind of ['ip', 'mac'] as const) {
    for (const [value, devices] of maps[kind]) if (devices.length > 1) out.push({ kind, value, devices })
  }
  return out
}

/** VLAN → Geräte-IDs (aus Gerätezuordnung und Kabel-VLANs) */
export function vlanMembers(rack: Rack): Map<number, Set<string>> {
  const m = new Map<number, Set<string>>()
  const add = (v: number, id: string) => m.set(v, (m.get(v) ?? new Set()).add(id))
  for (const d of rack.devices) for (const v of d.network?.vlans ?? []) add(v, d.id)
  for (const c of rack.cables ?? []) {
    if (c.vlan === undefined) continue
    add(c.vlan, c.from.deviceId)
    add(c.vlan, c.to.deviceId)
  }
  return new Map([...m.entries()].sort((a, b) => a[0] - b[0]))
}
