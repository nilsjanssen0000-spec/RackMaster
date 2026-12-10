import { deviceHw } from './modules'
import type { HardwareLookup } from './rackLogic'
import { deviceName, heatBtuH, occupiesUnits } from './rackLogic'
import type { CoolingConfig, FanLocation, PlacedDevice, Rack } from './types'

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

/** Volumenstrom der konfigurierten Lüfter je Position in m³/h */
export function fanAirflow(cfg: Pick<CoolingConfig, 'fans'>): Record<FanLocation, number> {
  const out: Record<FanLocation, number> = { roof: 0, rearDoor: 0, frontDoor: 0, floor: 0 }
  for (const f of cfg.fans ?? []) out[f.location] += Math.max(0, f.count) * Math.max(0, f.airflowM3h)
  return out
}

/** Wirkung von Lüftern: Anteil (0–max) abhängig vom Verhältnis Lüfter-Volumenstrom zu Luftbedarf */
const fanEffect = (airflow: number, required: number, max: number) => (required > 0 ? Math.min(max, (airflow / required) * max) : airflow > 0 ? max : 0)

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
  /** Volumenstrom der konfigurierten Schranklüfter in m³/h */
  fanAirflowM3h: number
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
    const hw = deviceHw(d, lookup)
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

  const required = (heatW * AIR_FACTOR) / DESIGN_DELTA_K
  const air = fanAirflow(cfg)
  // Dachlüfter mindern die Schichtung, Rücktür-Lüfter die Rückströmung, Front-/Bodenlüfter den Nachteil geschlossener Türen
  const strat = STRAT_PER_U * (1 - fanEffect(air.roof, required, 0.6))
  const doorK = ((rack.config.frontDoor === 'glass' ? GLASS_FRONT_K : 0) + (rack.config.rearDoor === 'glass' ? GLASS_REAR_K : 0))
    * (1 - fanEffect(air.frontDoor + air.floor + air.rearDoor, required, 0.7))
  const recirc = (cfg.containment ? GAP_RECIRC_K * 0.3 : GAP_RECIRC_K) * (1 - fanEffect(air.rearDoor + air.roof, required, 0.4))

  const estimateInlet = (i: number) => {
    let t = cfg.inletTempC + i * strat + doorK
    const gaps = (isGap(i - 1) ? 1 : 0) + (isGap(i + 1) ? 1 : 0) + (isGap(i) ? 1 : 0)
    t += gaps * recirc
    if (fans.some((f) => Math.abs(f - 1 - i) <= 3)) t -= FAN_BONUS_K
    return Math.max(cfg.inletTempC, t)
  }

  const devices: DeviceThermal[] = []
  const deviceInlet = new Map<string, number>()
  for (const d of rack.devices) {
    const hw = deviceHw(d, lookup)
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
  const fanTotal = air.roof + air.rearDoor + air.frontDoor + air.floor
  const closed = rack.config.frontDoor === 'glass' || rack.config.rearDoor === 'glass'
  if (closed && heatW > 0 && fanTotal < required) {
    hints.push(`Geschlossene Tür: Die Lüfter fördern ${Math.round(fanTotal)} m³/h, gebraucht werden etwa ${Math.round(required)} m³/h.`)
  }

  return {
    heatW,
    heatBtuH: heatBtu,
    airflowM3h: Math.round(required),
    fanAirflowM3h: Math.round(fanTotal),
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

export interface FailurePoint { minute: number; tempC: number }

/**
 * Grobe Abschätzung bei Ausfall der Klimatisierung mit zwei Wärmespeichern:
 * 1. Raumluft plus ein Teil der Gerätemasse (25 % von Gewicht × 470 J/(kg·K), Stahl) nimmt die Wärmelast auf.
 * 2. Wände, Decke und Boden (Würfelraum, Oberfläche 6·V^(2/3), wirksam 20 kJ/(m²·K)) nehmen Wärme über einen
 *    Wärmeübergang von 8 W/(m²·K) auf.
 * Lüftung, Türen und Außenluft bleiben unberücksichtigt. Ergebnis: schneller Anstieg in den ersten Minuten,
 * danach langsamer. Planungshilfe, keine Simulation des echten Raums.
 */
export function simulateFailure(heatW: number, startC: number, roomVolumeM3: number, equipmentKg: number, minutes = 30): FailurePoint[] {
  const v = Math.max(1, roomVolumeM3)
  const area = 6 * v ** (2 / 3)
  const cAir = 1.2 * 1005 * v + 0.25 * 470 * Math.max(0, equipmentKg)
  const cWall = area * 20_000
  const hA = 8 * area
  const dt = 5
  let air = startC
  let wall = startC
  const out: FailurePoint[] = [{ minute: 0, tempC: startC }]
  for (let m = 1; m <= minutes; m++) {
    for (let t = 0; t < 60; t += dt) {
      const q = hA * (air - wall)
      air += ((heatW - q) * dt) / cAir
      wall += (q * dt) / cWall
    }
    out.push({ minute: m, tempC: Math.round(air * 10) / 10 })
  }
  return out
}

/** Minute, ab der die Temperatur den Grenzwert überschreitet; null, wenn nie im Zeitraum */
export function minutesUntil(points: FailurePoint[], limitC: number): number | null {
  return points.find((p) => p.tempC > limitC)?.minute ?? null
}
