import { deviceHw } from './modules'
import type { HardwareLookup } from './rackLogic'
import { deviceName } from './rackLogic'
import type { HardwareModel, InventoryStatus, PlacedDevice, Rack } from './types'

export type WarrantyState = 'none' | 'ok' | 'expiring' | 'expired'

/** Tage, ab denen eine auslaufende Garantie hervorgehoben wird */
export const WARRANTY_WARN_DAYS = 90

const DAY_MS = 24 * 60 * 60 * 1000

function parseIsoDate(v: string | undefined): Date | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(`${v}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

export function warrantyState(until: string | undefined, today: Date = new Date()): WarrantyState {
  const d = parseIsoDate(until)
  if (!d) return 'none'
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.floor((d.getTime() - t) / DAY_MS)
  if (days < 0) return 'expired'
  if (days <= WARRANTY_WARN_DAYS) return 'expiring'
  return 'ok'
}

export interface InventoryRow {
  rack: Rack
  device: PlacedDevice
  hw: HardwareModel | undefined
  name: string
  status: InventoryStatus
  priceEur: number | undefined
  warranty: WarrantyState
}

export function inventoryRows(racks: Rack[], lookup: HardwareLookup, today: Date = new Date()): InventoryRow[] {
  const rows: InventoryRow[] = []
  for (const rack of racks) {
    for (const device of rack.devices) {
      const hw = deviceHw(device, lookup)
      const inv = device.inventory ?? {}
      rows.push({
        rack,
        device,
        hw,
        name: deviceName(device, hw),
        status: inv.status ?? 'installed',
        priceEur: inv.priceEur ?? hw?.priceEur,
        warranty: warrantyState(inv.warrantyUntil, today),
      })
    }
  }
  return rows.sort(
    (a, b) => a.rack.name.localeCompare(b.rack.name, 'de') || b.device.positionU - a.device.positionU,
  )
}

/** Prüft, ob eine Inventarnummer bereits an einem anderen Gerät vergeben ist. */
export function duplicateAssetTag(racks: Rack[], tag: string, exceptDeviceId: string): boolean {
  const t = tag.trim().toLowerCase()
  if (!t) return false
  return racks.some((r) =>
    r.devices.some((d) => d.id !== exceptDeviceId && d.inventory?.assetTag?.trim().toLowerCase() === t),
  )
}

export function isValidIsoDate(v: string): boolean {
  return v === '' || parseIsoDate(v) !== null
}
