/*
 * Statusanzeige des Serverraums (Curved-Monitor an der Glasfront): Kennzahlen aller Schränke,
 * die auf den zehn Stellplätzen im Serverraum stehen. UI-unabhängig.
 */
import { computePower, computeStats, validateRack } from './rackLogic'
import type { HardwareLookup } from './rackLogic'
import type { Rack } from './types'

export interface ServerRoomStatus {
  racks: number
  slots: number
  usedU: number
  totalU: number
  powerW: number
  capacityW: number
  heatBtuH: number
  weightKg: number
  devices: number
  warnings: number
  errors: number
  level: 'ok' | 'warn' | 'error'
}

export function serverRoomStatus(racks: Rack[], lookup: HardwareLookup, slots = 10): ServerRoomStatus {
  const s: ServerRoomStatus = { racks: racks.length, slots, usedU: 0, totalU: 0, powerW: 0, capacityW: 0, heatBtuH: 0, weightKg: 0, devices: 0, warnings: 0, errors: 0, level: 'ok' }
  for (const r of racks) {
    const st = computeStats(r, lookup)
    const p = computePower(r, lookup)
    s.usedU += st.usedU
    s.totalU += r.config.heightU
    s.powerW += p.totalW
    s.capacityW += p.capacityW
    s.heatBtuH += st.heatBtuH
    s.weightKg += st.weightKg
    s.devices += st.deviceCount
    for (const w of validateRack(r, lookup)) {
      if (w.level === 'error') s.errors++
      else s.warnings++
    }
  }
  s.weightKg = Math.round(s.weightKg * 10) / 10
  s.level = s.errors > 0 ? 'error' : s.warnings > 0 ? 'warn' : 'ok'
  return s
}
