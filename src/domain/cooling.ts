import type { HardwareLookup } from './rackLogic'
import { deviceName, heatBtuH, occupiesUnits } from './rackLogic'
import type { CoolingConfig, PlacedDevice, Rack } from './types'

/**
 * Vereinfachtes thermisches Planungsmodell, keine CFD-Simulation.
 * Annahmen: Luftstrom von vorn nach hinten, Kaltgang vorn, Warmgang hinten.
 */
export const DEFAULT_COOLING: CoolingConfig = { inletTempC: 22, coolingCapacityW: 0, containment: false }

/** ASHRAE-Empfehlung für Zuluft (Klasse A1): 18–27 °C, zulässig bis 32 °C */
export const RECOMMENDED_MAX_C = 27
export const ALLOWABLE_MAX_C = 32

/** Anstieg der Ansaugtemperatur je Höheneinheit (Schichtung), K */
const STRAT_PER_U = 0.06
/** Rückströmung warmer Luft durch eine offene HE ohne Blende, K pro angrenzender Lücke */
const GAP_RECIRC_K = 1.2
/** Aufschlag bei geschlossener Glastür vorn bzw. hinten, K */
const GLASS_FRONT_K = 3
const GLASS_REAR_K = 2
/** Abkühlung durch Lüftereinschübe im Umkreis von 3 HE, K */
const FAN_BONUS_K = 1.5
/** Auslegungs-Temperaturdifferenz zwischen Zu- und Abluft für den Luftbedarf, K */
const DESIGN_DELTA_K = 12
/** Volumenstrom-Konstante: V̇ [m³/h] = P [W] · 3600 / (ρ · cp · ΔT) mit ρ=1,2 kg/m³, cp=1005 J/(kg·K) */
const AIR_FACTOR = 3600 / (1.2 * 1005)

export type Zone = 'ok' | 'warn' | 'critical'

export function zoneFor(tempC: number): Zone {
  if (tempC > ALLOWABLE_MAX_C) return 'critical'
  if (tempC > RECOMMENDED_MAX_C) return 'warn'
  return 'ok'
}

export interface DeviceThermal {
  device: PlacedDevice
  name: string
  powerW: number
  inletC: number
  /** true, wenn die Ansaugtemperatur gemessen und nicht geschätzt ist */
  measured: boolean
  exhaustC: number
  zone: Zone
}

export interface UnitThermal {
  u: number
  deviceId: string | null
  inletC: number
  exhaustC: number
  zone: Zone
}

export interface CoolingSummary {
  heatW: number
  heatBtuH: number
  /** Benötigter Luftvolumenstrom bei Auslegungs-ΔT in m³/h */
  airflowM3h: number
  capacityW: number
  utilizationPct: number | null
  openGapsU: number
  fanUnits: number
  maxInletC: number
  devices: DeviceThermal[]
  units: UnitThermal[]
  hints: string[]
}

/** Temperaturanstieg durch ein Gerät, abhängig von der Leistungsdichte (W je HE), begrenzt auf 25 K */
export function exhaustRiseK(powerW: number, heightU: number): number {
  if (powerW <= 0) return 0
  return Math.min(25, powerW / Math.max(1, heightU) / 30)
}

export function computeCooling(rack: Rack, lookup: HardwareLookup, override?: Partial<CoolingConfig>): CoolingSummary {
  const cfg: CoolingConfig = { ...DEFAULT_COOLING, ...rack.cooling, ...override }
  const n = rack.config.heightU
  const slot: (PlacedDevice | null)[] = Array.from({ length: n }, () => null)
  const fans: number[] = []
  let heatW = 0
  let heatBtu = 0

  for (const d of rack.devices) {
    const hw = lookup(d.hardwareId)
    if (!hw) continue
    heatW += hw.powerW
    heatBtu += heatBtuH(hw)
    if (!occupiesUnits(hw)) continue
    for (let u = d.positionU; u < d.positionU + hw.heightU && u <= n; u++) if (u >= 1) slot[u - 1] = d
    if (hw.category === 'cooling') fans.push(d.positionU)
  }

  // Lücken zählen: freie HE zwischen der untersten und obersten belegten HE (darüber/darunter meist Blenden/Dach)
  const usedIdx = slot.map((s, i) => (s ? i : -1)).filter((i) => i >= 0)
  const lo = usedIdx.length ? usedIdx[0] : 0
  const hi = usedIdx.length ? usedIdx[usedIdx.length - 1] : -1
  const isGap = (i: number) => i >= lo && i <= hi && slot[i] === null
  const openGapsU = slot.filter((_, i) => isGap(i)).length

  const doorK = (rack.config.frontDoor === 'glass' ? GLASS_FRONT_K : 0) + (rack.config.rearDoor === 'glass' ? GLASS_REAR_K : 0)
  const recirc = cfg.containment ? GAP_RECIRC_K * 0.3 : GAP_RECIRC_K

  const estimateInlet = (i: number) => {
    let t = cfg.inletTempC + i * STRAT_PER_U + doorK
    const gaps = (isGap(i - 1) ? 1 : 0) + (isGap(i + 1) ? 1 : 0) + (isGap(i) ? 1 : 0)
    t += gaps * recirc
    if (fans.some((f) => Math.abs(f - 1 - i) <= 3)) t -= FAN_BONUS_K
    return Math.max(cfg.inletTempC, t)
  }

  const devices: DeviceThermal[] = []
  const deviceInlet = new Map<string, number>()
  for (const d of rack.devices) {
    const hw = lookup(d.hardwareId)
    if (!hw || !occupiesUnits(hw)) continue
    const measured = d.measuredInletC !== undefined && Number.isFinite(d.measuredInletC)
    const idx = Math.max(0, Math.min(n - 1, d.positionU - 1))
    let inlet = measured ? d.measuredInletC! : 0
    if (!measured) {
      for (let k = 0; k < hw.heightU && idx + k < n; k++) inlet = Math.max(inlet, estimateInlet(idx + k))
    }
    inlet = Math.round(inlet * 10) / 10
    deviceInlet.set(d.id, inlet)
    const exhaust = Math.round((inlet + exhaustRiseK(hw.powerW, hw.heightU)) * 10) / 10
    devices.push({ device: d, name: deviceName(d, hw), powerW: hw.powerW, inletC: inlet, measured, exhaustC: exhaust, zone: zoneFor(inlet) })
  }
  devices.sort((a, b) => b.inletC - a.inletC || b.powerW - a.powerW)

  const units: UnitThermal[] = slot.map((d, i) => {
    const hw = d ? lookup(d.hardwareId) : undefined
    const inlet = d ? deviceInlet.get(d.id)! : Math.round(estimateInlet(i) * 10) / 10
    const exhaust = hw ? inlet + exhaustRiseK(hw.powerW, hw.heightU) : inlet
    return { u: i + 1, deviceId: d?.id ?? null, inletC: inlet, exhaustC: Math.round(exhaust * 10) / 10, zone: zoneFor(inlet) }
  })

  const maxInletC = devices.filter((d) => d.powerW > 0).reduce((m, d) => Math.max(m, d.inletC), cfg.inletTempC)
  const utilizationPct = cfg.coolingCapacityW > 0 ? (heatW / cfg.coolingCapacityW) * 100 : null

  const hints: string[] = []
  // Passive Komponenten (Patchpanel, Blende) erzeugen keine Wärme und brauchen keine Kühlluft
  const active = devices.filter((d) => d.powerW > 0)
  const critical = active.filter((d) => d.zone === 'critical')
  const warn = active.filter((d) => d.zone === 'warn')
  const names = (list: DeviceThermal[]) => {
    const unique = [...new Set(list.map((d) => d.name))]
    return unique.length > 4 ? `${unique.slice(0, 4).join(', ')} und ${unique.length - 4} weitere` : unique.join(', ')
  }
  if (critical.length) hints.push(`${critical.length} Gerät(e) über ${ALLOWABLE_MAX_C} °C Ansaugtemperatur: ${names(critical)}.`)
  if (warn.length) hints.push(`${warn.length} Gerät(e) über der Empfehlung von ${RECOMMENDED_MAX_C} °C.`)
  if (openGapsU > 0) hints.push(`${openGapsU} offene HE zwischen Geräten: Blindblenden verhindern Rückströmung warmer Luft.`)
  if (rack.config.frontDoor === 'glass') hints.push('Die Glastür vorn behindert die Luftzufuhr. Für Server ist eine perforierte Tür besser.')
  if (utilizationPct !== null && utilizationPct > 100) hints.push(`Die Wärmelast (${Math.round(heatW)} W) übersteigt die Kühlleistung (${cfg.coolingCapacityW} W).`)
  if (cfg.inletTempC < 18) hints.push('Die Zuluft liegt unter 18 °C; das kostet Energie ohne Nutzen für die Geräte.')

  return {
    heatW,
    heatBtuH: heatBtu,
    airflowM3h: Math.round(heatW * AIR_FACTOR / DESIGN_DELTA_K),
    capacityW: cfg.coolingCapacityW,
    utilizationPct,
    openGapsU,
    fanUnits: fans.length,
    maxInletC,
    devices,
    units,
    hints,
  }
}

/** Farbe für die Heatmap: blau (kühl) über grün und gelb nach rot (≥ 35 °C) */
export function heatColor(tempC: number): string {
  const t = Math.max(0, Math.min(1, (tempC - 18) / (35 - 18)))
  const hue = (1 - t) * 220
  return `hsl(${Math.round(hue)}, 85%, ${Math.round(50 + (1 - Math.abs(t - 0.5) * 2) * 5)}%)`
}
