import { deviceHw } from './modules'
import { validateChassis } from './drives'
import type { HardwareModel, PlacedDevice, Rack, RackConfig } from './types'
import { U_MM, W_TO_BTU } from './types'

/** Rahmenhöhe oberhalb bzw. unterhalb des 19"-Montagebereichs in mm */
export const FRAME_TOP_MM = 80
export const FRAME_BOTTOM_MM = 80
/** Mindestabstand hinter dem Gerät bis zur Rückseite, damit die Tür schließt */
export const REAR_CLEARANCE_MM = 50

export type HardwareLookup = (id: string) => HardwareModel | undefined

export function makeLookup(models: HardwareModel[]): HardwareLookup {
  const map = new Map(models.map((m) => [m.id, m]))
  return (id) => map.get(id)
}

/** Einbaubreite in Zoll (Standard 19) */
export const rackInch = (c: RackConfig) => c.mountInch ?? 19
export const hwInch = (hw: HardwareModel) => hw.mountInch ?? 19

/** Lichte Breite zwischen den Schienen eines 10"-Schranks in mm */
export const TEN_INCH_INNER_MM = 222

/** Tischgerät (steht auf einem Fachboden), das schmal genug für einen 10"-Fachboden ist */
export const fitsTenInchShelf = (hw: HardwareModel) => hw.mountType === 'shelf' && hw.mountInch === undefined && hw.widthMm <= TEN_INCH_INNER_MM

/**
 * Passt die Einbaubreite des Geräts zum Schrank? 0U-Geräte (seitlich) passen immer,
 * schmale Tischgeräte (Mini-PC, kleines NAS) stehen auch auf einem 10"-Fachboden.
 */
export function mountFits(c: RackConfig, hw: HardwareModel): boolean {
  if (!occupiesUnits(hw) || hwInch(hw) === rackInch(c)) return true
  return rackInch(c) === 10 && fitsTenInchShelf(hw)
}

/** Art des Auszugs: aus `extendable`, sonst aus Modell/Typ ("ausziehbar", "Schublade") abgeleitet */
export function extendKind(hw: HardwareModel): 'shelf' | 'drawer' | null {
  if (hw.extendable) return hw.extendable
  const t = `${hw.model} ${hw.type}`
  if (/schublade|drawer/i.test(t)) return 'drawer'
  if (/auszieh|teleskop/i.test(t)) return 'shelf'
  return null
}

export function occupiesUnits(hw: HardwareModel): boolean {
  return hw.mountType !== 'zeroU' && hw.heightU > 0
}

/** Außenhöhe des Schranks ohne Sockel/Füße in mm */
export function cabinetHeightMm(config: RackConfig): number {
  return config.heightU * U_MM + FRAME_TOP_MM + FRAME_BOTTOM_MM
}

/** Maximale Gerätetiefe ab vorderer Montageschiene */
export function usableDepthMm(config: RackConfig): number {
  return Math.max(0, config.depthMm - config.frontRailOffsetMm - REAR_CLEARANCE_MM)
}

/**
 * Belegungsplan: Index 0 entspricht U1 (unten). Wert ist die ID des PlacedDevice oder null.
 */
export function occupancy(rack: Rack, lookup: HardwareLookup, ignoreDeviceId?: string): (string | null)[] {
  const slots: (string | null)[] = Array.from({ length: rack.config.heightU }, () => null)
  for (const d of rack.devices) {
    if (d.id === ignoreDeviceId) continue
    const hw = deviceHw(d, lookup)
    if (!hw || !occupiesUnits(hw)) continue
    for (let u = d.positionU; u < d.positionU + hw.heightU; u++) {
      if (u >= 1 && u <= rack.config.heightU && slots[u - 1] === null) slots[u - 1] = d.id
    }
  }
  return slots
}

export type PlaceCheck = { ok: true } | { ok: false; reason: string }

export function canPlace(
  rack: Rack,
  hw: HardwareModel,
  positionU: number,
  lookup: HardwareLookup,
  ignoreDeviceId?: string,
): PlaceCheck {
  if (!occupiesUnits(hw)) return { ok: true }
  if (!mountFits(rack.config, hw)) {
    return { ok: false, reason: `${hw.model} ist ein ${hwInch(hw)}"-Gerät und passt nicht in einen ${rackInch(rack.config)}"-Schrank.` }
  }
  if (!Number.isInteger(positionU) || positionU < 1) {
    return { ok: false, reason: 'Ungültige Höheneinheit.' }
  }
  const top = positionU + hw.heightU - 1
  if (top > rack.config.heightU) {
    return { ok: false, reason: `Gerät (${hw.heightU}U) passt ab U${positionU} nicht mehr in den ${rack.config.heightU}U-Schrank.` }
  }
  const slots = occupancy(rack, lookup, ignoreDeviceId)
  for (let u = positionU; u <= top; u++) {
    if (slots[u - 1] !== null) return { ok: false, reason: `U${u} ist bereits belegt.` }
  }
  return { ok: true }
}

/** Erste freie Position von unten, an der das Gerät vollständig passt; null wenn kein Platz. */
export function findFreeSlot(rack: Rack, hw: HardwareModel, lookup: HardwareLookup): number | null {
  if (!occupiesUnits(hw)) return 1
  for (let u = 1; u + hw.heightU - 1 <= rack.config.heightU; u++) {
    if (canPlace(rack, hw, u, lookup).ok) return u
  }
  return null
}

export function heatBtuH(hw: HardwareModel): number {
  return hw.heatBtuH ?? Math.round(hw.powerW * W_TO_BTU)
}

export type PowerStatus = 'ok' | 'warn' | 'over'

export interface PowerSummary {
  totalW: number
  /** Planungskapazität: bei Redundanz eine Einspeisung, sonst Summe aller Einspeisungen */
  capacityW: number
  reserveW: number
  utilizationPct: number
  status: PowerStatus
  /** Last pro Einspeisung bei gleichmäßiger Verteilung (Normalbetrieb) */
  perFeedW: number
  upsUtilizationPct: number | null
  upsStatus: PowerStatus | null
  byCategory: Record<string, number>
}

function statusFor(pct: number, warnPct: number): PowerStatus {
  if (pct > 100) return 'over'
  if (pct >= warnPct) return 'warn'
  return 'ok'
}

export function computePower(rack: Rack, lookup: HardwareLookup): PowerSummary {
  const p = rack.power
  let totalW = 0
  const byCategory: Record<string, number> = {}
  for (const d of rack.devices) {
    const hw = deviceHw(d, lookup)
    if (!hw) continue
    totalW += hw.powerW
    byCategory[hw.category] = (byCategory[hw.category] ?? 0) + hw.powerW
  }
  const feeds = Math.max(1, Math.floor(p.feeds))
  const perFeedCapacity = Math.max(0, p.voltage * p.ampsPerFeed)
  const capacityW = p.redundant && feeds >= 2 ? perFeedCapacity : perFeedCapacity * feeds
  const utilizationPct = capacityW > 0 ? (totalW / capacityW) * 100 : totalW > 0 ? Infinity : 0
  const upsUtilizationPct = p.upsCapacityW > 0 ? (totalW / p.upsCapacityW) * 100 : null
  return {
    totalW,
    capacityW,
    reserveW: capacityW - totalW,
    utilizationPct,
    status: statusFor(utilizationPct, p.warnThresholdPct),
    perFeedW: totalW / feeds,
    upsUtilizationPct,
    upsStatus: upsUtilizationPct === null ? null : statusFor(upsUtilizationPct, p.warnThresholdPct),
    byCategory,
  }
}

export interface RackStats {
  usedU: number
  freeU: number
  weightKg: number
  heatBtuH: number
  priceEur: number
  deviceCount: number
  networkPorts: number
}

export function computeStats(rack: Rack, lookup: HardwareLookup): RackStats {
  const slots = occupancy(rack, lookup)
  const usedU = slots.filter((s) => s !== null).length
  let weightKg = 0
  let heat = 0
  let price = 0
  let ports = 0
  for (const d of rack.devices) {
    const hw = deviceHw(d, lookup)
    if (!hw) continue
    weightKg += hw.weightKg
    heat += heatBtuH(hw)
    price += hw.priceEur ?? 0
    ports += hw.networkPorts
  }
  return {
    usedU,
    freeU: rack.config.heightU - usedU,
    weightKg: Math.round(weightKg * 10) / 10,
    heatBtuH: heat,
    priceEur: price,
    deviceCount: rack.devices.length,
    networkPorts: ports,
  }
}

export type WarningLevel = 'warn' | 'error'
export interface RackWarning {
  level: WarningLevel
  message: string
  deviceId?: string
}

export function validateRack(rack: Rack, lookup: HardwareLookup): RackWarning[] {
  const out: RackWarning[] = []
  const c = rack.config
  const maxDepth = usableDepthMm(c)
  const seen = new Map<number, string>()

  for (const d of rack.devices) {
    const hw = deviceHw(d, lookup)
    if (!hw) {
      out.push({ level: 'error', message: 'Gerät verweist auf eine gelöschte Komponente.', deviceId: d.id })
      continue
    }
    const name = d.label || `${hw.manufacturer} ${hw.model}`
    if (occupiesUnits(hw)) {
      if (d.positionU < 1 || d.positionU + hw.heightU - 1 > c.heightU) {
        out.push({ level: 'error', message: `${name} liegt außerhalb des Schranks (U${d.positionU}).`, deviceId: d.id })
      }
      for (let u = d.positionU; u < d.positionU + hw.heightU; u++) {
        const other = seen.get(u)
        if (other && other !== d.id) {
          out.push({ level: 'error', message: `${name} überschneidet sich auf U${u} mit einem anderen Gerät.`, deviceId: d.id })
          break
        }
        seen.set(u, d.id)
      }
    }
    if (hw.depthMm > maxDepth) {
      out.push({ level: 'warn', message: `${name} ist ${hw.depthMm} mm tief, nutzbar sind ${maxDepth} mm. Die hintere Tür schließt evtl. nicht.`, deviceId: d.id })
    }
    if (!mountFits(c, hw)) {
      out.push({ level: 'error', message: `${name} ist ein ${hwInch(hw)}"-Gerät, der Schrank hat ${rackInch(c)}"-Schienen.`, deviceId: d.id })
    } else if (hw.widthMm > c.widthMm - (rackInch(c) === 10 ? 20 : 100)) {
      out.push({ level: 'warn', message: `${name} ist mit ${hw.widthMm} mm zu breit für den Schrank.`, deviceId: d.id })
    }
    // Gehäuse: Laufwerke und Komponenten
    const base = lookup(d.hardwareId)
    if (base) for (const w of validateChassis(d, base, lookup)) out.push({ ...w, deviceId: d.id })
  }

  const stats = computeStats(rack, lookup)
  if (stats.weightKg > c.maxLoadKg) {
    out.push({ level: 'error', message: `Gesamtgewicht ${stats.weightKg} kg überschreitet die Traglast von ${c.maxLoadKg} kg.` })
  }
  if (c.mounting === 'wall') {
    if (c.heightU > 27) out.push({ level: 'warn', message: 'Wandmontage ist für Schränke über 27U unüblich.' })
    if (c.depthMm > 800) out.push({ level: 'warn', message: 'Wandmontage mit über 800 mm Tiefe ist unüblich.' })
  }
  const power = computePower(rack, lookup)
  if (power.status === 'over') {
    out.push({ level: 'error', message: `Leistungsaufnahme ${power.totalW} W überschreitet die Planungskapazität von ${power.capacityW} W.` })
  } else if (power.status === 'warn') {
    out.push({ level: 'warn', message: `Leistung bei ${power.utilizationPct.toFixed(0)} % der Planungskapazität.` })
  }
  if (power.upsStatus === 'over') {
    out.push({ level: 'error', message: `USV-Kapazität (${rack.power.upsCapacityW} W) reicht nicht für ${power.totalW} W.` })
  }
  return out
}

export function deviceName(d: PlacedDevice, hw: HardwareModel | undefined): string {
  if (d.label) return d.label
  return hw ? `${hw.manufacturer} ${hw.model}` : 'Unbekanntes Gerät'
}
