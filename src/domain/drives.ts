import type { HardwareLookup } from './rackLogic'
import type { ChassisSpec, DriveForm, HardwareModel, PartEntry, PartKind, PlacedDevice, RaidLevel } from './types'

/*
 * Bearbeitbare Server- und Speichergehäuse (Nils' Wunsch 2026-12-12): Laufwerksschächte (3,5", 2,5", M.2)
 * mit HDDs/SSDs bestücken, Komponenten (CPU, RAM, GPU, Netzwerkkarten, HBA) einbauen, Kapazität mit RAID
 * berechnen. Schächte und Plätze kommen aus dem Katalog oder werden aus Typ und Höhe abgeleitet
 * (Planungswerte) und lassen sich pro eingebautem Gerät ändern. UI-unabhängig.
 */

export const DRIVE_FORM_LABELS: Record<DriveForm, string> = { '3.5': '3,5"', '2.5': '2,5"', m2: 'M.2' }
export const PART_KIND_LABELS: Record<PartKind, string> = { cpu: 'Prozessor', ram: 'Arbeitsspeicher', gpu: 'Grafikkarte', nic: 'Netzwerkkarte', hba: 'HBA/RAID-Controller' }
export const RAID_LABELS: Record<RaidLevel, string> = { none: 'Kein RAID (JBOD)', raid0: 'RAID 0', raid1: 'RAID 1', raid5: 'RAID 5', raid6: 'RAID 6', raid10: 'RAID 10' }
export const CHASSIS_LABELS: Record<keyof ChassisSpec, string> = { bays35: '3,5"-Schächte', bays25: '2,5"-Schächte', m2: 'M.2-Plätze', cpu: 'CPU-Sockel', dimm: 'RAM-Steckplätze', pcie: 'PCIe-Steckplätze' }
export const CHASSIS_MAX: Record<keyof ChassisSpec, number> = { bays35: 106, bays25: 48, m2: 8, cpu: 8, dimm: 64, pcie: 16 }

/** Server- oder Speichergehäuse, das bestückt werden kann */
export const isChassis = (hw: HardwareModel | undefined): boolean =>
  !!hw && hw.mountType !== 'module' && !hw.bay && (hw.category === 'server' || hw.category === 'storage') && hw.heightU > 0

/** Laufwerksschächte vorn, wie sie die Frontansicht zeigt (Katalog oder aus Typ und Höhe abgeleitet) */
export function frontBays(hw: HardwareModel): { count: number; format: 'sff' | 'lff' } {
  const hU = Math.max(1, hw.heightU)
  if (hw.face?.bays !== undefined) return { count: hw.face.bays, format: hw.face.bayFormat ?? (hU === 1 ? 'sff' : 'lff') }
  const t = hw.type.toLowerCase()
  if (hw.category === 'storage') {
    if (t.includes('san')) return { count: hU * 12, format: 'sff' }
    return { count: hU * 6 > 12 ? hU * 4 : hU === 1 ? 4 : 12, format: 'lff' }
  }
  if (hw.category === 'server') {
    if (hU === 1) return { count: hw.depthMm < 500 ? 4 : 10, format: hw.depthMm < 500 ? 'lff' : 'sff' }
    if (hU === 2) return { count: 24, format: 'sff' }
    return { count: 8 * Math.min(4, hU - 2), format: 'sff' }
  }
  return { count: 0, format: 'sff' }
}

/** Standardausstattung des Gehäuses (Planungswerte, wenn der Katalog nichts angibt) */
export function defaultChassis(hw: HardwareModel): ChassisSpec {
  const hU = Math.max(1, hw.heightU)
  const fb = frontBays(hw)
  const server = hw.category === 'server'
  const base: ChassisSpec = {
    bays35: fb.format === 'lff' ? fb.count : 0,
    bays25: fb.format === 'sff' ? fb.count : 0,
    m2: 2,
    cpu: server ? (hU >= 4 ? 4 : 2) : 0,
    dimm: server ? (hU === 1 ? 16 : hU === 2 ? 32 : 48) : 2,
    pcie: server ? (hU === 1 ? 3 : hU === 2 ? 6 : 8) : 1,
  }
  return { ...base, ...hw.chassis }
}

/** Ausstattung dieses eingebauten Geräts (Katalog + Änderungen am Gerät) */
export function chassisOf(d: PlacedDevice, hw: HardwareModel): ChassisSpec {
  return { ...defaultChassis(hw), ...d.chassis }
}

const FORMS: DriveForm[] = ['3.5', '2.5', 'm2']
const countFor = (c: ChassisSpec, f: DriveForm) => (f === '3.5' ? c.bays35 : f === '2.5' ? c.bays25 : c.m2)

/** Schächte je Bauform, auf die Anzahl normiert (überzählige Laufwerke fallen weg) */
export function driveSlots(d: PlacedDevice, hw: HardwareModel): Record<DriveForm, (string | null)[]> {
  const c = chassisOf(d, hw)
  const out = {} as Record<DriveForm, (string | null)[]>
  for (const f of FORMS) out[f] = Array.from({ length: countFor(c, f) }, (_, i) => d.drives?.[f]?.[i] ?? null)
  return out
}

/** Passt das Laufwerk in diesen Schacht? 2,5"-Laufwerke passen mit Adapter auch in 3,5"-Schächte. */
export function driveFits(slot: DriveForm, drive: HardwareModel): string | null {
  if (!drive.drive) return `${drive.model} ist kein Laufwerk.`
  const f = drive.drive.form
  if (f === slot || (slot === '3.5' && f === '2.5')) return null
  return `${drive.model} (${DRIVE_FORM_LABELS[f]}) passt nicht in einen ${DRIVE_FORM_LABELS[slot]}-Schacht.`
}

/** Nutzbare Kapazität nach RAID-Level; bei zu wenigen Laufwerken mit Hinweis */
export function raidUsable(sizes: number[], level: RaidLevel): { usableTB: number; note?: string } {
  const n = sizes.length
  if (!n) return { usableTB: 0 }
  const sum = sizes.reduce((a, b) => a + b, 0)
  const min = Math.min(...sizes)
  const r = (v: number) => Math.round(v * 100) / 100
  switch (level) {
    case 'none':
    case 'raid0':
      return { usableTB: r(sum) }
    case 'raid1':
      return n >= 2 ? { usableTB: r(min) } : { usableTB: r(sum), note: 'RAID 1 braucht mindestens 2 Laufwerke.' }
    case 'raid5':
      return n >= 3 ? { usableTB: r((n - 1) * min) } : { usableTB: r(sum), note: 'RAID 5 braucht mindestens 3 Laufwerke.' }
    case 'raid6':
      return n >= 4 ? { usableTB: r((n - 2) * min) } : { usableTB: r(sum), note: 'RAID 6 braucht mindestens 4 Laufwerke.' }
    case 'raid10':
      return n >= 4 && n % 2 === 0 ? { usableTB: r((n / 2) * min) } : { usableTB: r(sum), note: 'RAID 10 braucht eine gerade Anzahl, mindestens 4 Laufwerke.' }
  }
}

export interface DeviceStorage {
  bays: number
  usedBays: number
  drives: number
  hdd: number
  ssd: number
  rawTB: number
  usableTB: number
  usedTB: number
  /** Anteil belegt (0–1), null ohne nutzbare Kapazität */
  utilization: number | null
  note?: string
}

/** Speicherkapazität eines Geräts: RAID über die 3,5"/2,5"-Laufwerke, M.2 zählt einzeln (Cache/Boot) */
export function deviceStorage(d: PlacedDevice, lookup: HardwareLookup): DeviceStorage {
  const hw = lookup(d.hardwareId)
  const empty: DeviceStorage = { bays: 0, usedBays: 0, drives: 0, hdd: 0, ssd: 0, rawTB: 0, usableTB: 0, usedTB: 0, utilization: null }
  if (!hw || !isChassis(hw)) return empty
  const slots = driveSlots(d, hw)
  const data: number[] = []
  let m2TB = 0
  const s = { ...empty }
  for (const f of FORMS) {
    for (const id of slots[f]) {
      s.bays++
      const dr = id ? lookup(id)?.drive : undefined
      if (!dr) continue
      s.usedBays++
      s.drives++
      if (dr.kind === 'HDD') s.hdd++
      else s.ssd++
      s.rawTB += dr.capacityTB
      if (f === 'm2') m2TB += dr.capacityTB
      else data.push(dr.capacityTB)
    }
  }
  const raid = raidUsable(data, d.raid ?? 'none')
  s.rawTB = Math.round(s.rawTB * 100) / 100
  s.usableTB = Math.round((raid.usableTB + m2TB) * 100) / 100
  s.usedTB = Math.max(0, Math.min(d.usedTB ?? 0, s.usableTB))
  s.utilization = s.usableTB > 0 ? s.usedTB / s.usableTB : null
  if (raid.note) s.note = raid.note
  return s
}

/** Summe über mehrere Geräte (z. B. alle Schränke im Speicherraum) */
export function sumStorage(list: DeviceStorage[]): DeviceStorage {
  const s = list.reduce<DeviceStorage>((a, b) => ({
    bays: a.bays + b.bays, usedBays: a.usedBays + b.usedBays, drives: a.drives + b.drives, hdd: a.hdd + b.hdd, ssd: a.ssd + b.ssd,
    rawTB: a.rawTB + b.rawTB, usableTB: a.usableTB + b.usableTB, usedTB: a.usedTB + b.usedTB, utilization: null,
  }), { bays: 0, usedBays: 0, drives: 0, hdd: 0, ssd: 0, rawTB: 0, usableTB: 0, usedTB: 0, utilization: null })
  s.rawTB = Math.round(s.rawTB * 100) / 100
  s.usableTB = Math.round(s.usableTB * 100) / 100
  s.usedTB = Math.round(s.usedTB * 100) / 100
  s.utilization = s.usableTB > 0 ? s.usedTB / s.usableTB : null
  return s
}

/** Wie viele Plätze eine Komponente belegt: Sockel, RAM-Steckplatz oder PCIe-Steckplatz */
const partSlot = (k: PartKind): keyof ChassisSpec => (k === 'cpu' ? 'cpu' : k === 'ram' ? 'dimm' : 'pcie')

/** Belegung der Plätze durch Komponenten */
export function partUsage(d: PlacedDevice, lookup: HardwareLookup): Record<'cpu' | 'dimm' | 'pcie', number> & { ramGB: number } {
  const u = { cpu: 0, dimm: 0, pcie: 0, ramGB: 0 }
  for (const p of d.parts ?? []) {
    const hw = lookup(p.hardwareId)
    if (!hw?.part) continue
    const k = partSlot(hw.part.kind) as 'cpu' | 'dimm' | 'pcie'
    u[k] += p.qty
    if (hw.part.kind === 'ram') u.ramGB += (hw.part.sizeGB ?? 0) * p.qty
  }
  return u
}

/** Prüft Laufwerke und Komponenten eines Gehäuses; Meldungen für die Warnliste */
export function validateChassis(d: PlacedDevice, hw: HardwareModel, lookup: HardwareLookup): { level: 'warn' | 'error'; message: string }[] {
  if (!isChassis(hw)) return []
  const out: { level: 'warn' | 'error'; message: string }[] = []
  const name = d.label || `${hw.manufacturer} ${hw.model}`
  const c = chassisOf(d, hw)
  for (const f of FORMS) {
    const ids = d.drives?.[f] ?? []
    const extra = ids.slice(countFor(c, f)).filter(Boolean).length
    if (extra) out.push({ level: 'warn', message: `${name}: ${extra} Laufwerk(e) ohne ${DRIVE_FORM_LABELS[f]}-Schacht (Gehäuse verkleinert).` })
    ids.slice(0, countFor(c, f)).forEach((id, i) => {
      if (!id) return
      const dr = lookup(id)
      const e = dr ? driveFits(f, dr) : 'Unbekanntes Laufwerk.'
      if (e) out.push({ level: 'error', message: `${name}, Schacht ${DRIVE_FORM_LABELS[f]} ${i + 1}: ${e}` })
    })
  }
  const u = partUsage(d, lookup)
  if (u.cpu > c.cpu) out.push({ level: 'error', message: `${name}: ${u.cpu} Prozessoren, aber nur ${c.cpu} Sockel.` })
  if (u.dimm > c.dimm) out.push({ level: 'error', message: `${name}: ${u.dimm} RAM-Module, aber nur ${c.dimm} Steckplätze.` })
  if (u.pcie > c.pcie) out.push({ level: 'error', message: `${name}: ${u.pcie} Steckkarten, aber nur ${c.pcie} PCIe-Steckplätze.` })
  const st = deviceStorage(d, lookup)
  if (st.note) out.push({ level: 'warn', message: `${name}: ${st.note}` })
  if ((d.usedTB ?? 0) > st.usableTB + 1e-9) out.push({ level: 'warn', message: `${name}: Belegt (${d.usedTB} TB) ist mehr als die nutzbare Kapazität (${st.usableTB} TB).` })
  return out
}

/** Laufwerke und Komponenten des Geräts (für Leistung, Gewicht, Preis) */
export function chassisParts(d: PlacedDevice, hw: HardwareModel, lookup: HardwareLookup): HardwareModel[] {
  if (!isChassis(hw)) return []
  const out: HardwareModel[] = []
  const slots = driveSlots(d, hw)
  for (const f of FORMS) for (const id of slots[f]) { const x = id ? lookup(id) : undefined; if (x) out.push(x) }
  for (const p of d.parts ?? []) { const x = lookup(p.hardwareId); if (x) for (let i = 0; i < p.qty; i++) out.push(x) }
  return out
}

/** Frontansicht: Schächte nach Bearbeitung und welche bestückt sind */
export function chassisFace(d: PlacedDevice, hw: HardwareModel): HardwareModel['face'] {
  const c = chassisOf(d, hw)
  const slots = driveSlots(d, hw)
  const lff = c.bays35 >= c.bays25 && c.bays35 > 0
  const list = lff ? slots['3.5'] : slots['2.5']
  const anyDrives = FORMS.some((f) => slots[f].some(Boolean))
  return { ...hw.face, bays: lff ? c.bays35 : c.bays25, bayFormat: lff ? 'lff' : 'sff', bayFilled: anyDrives || d.drives ? list.map(Boolean) : undefined }
}

/** gespeicherte Komponentenliste aufräumen: gleiche Teile zusammenfassen, Anzahl ≥ 1 */
export function normalizeParts(parts: PartEntry[]): PartEntry[] | undefined {
  const m = new Map<string, number>()
  for (const p of parts) if (p.qty > 0) m.set(p.hardwareId, (m.get(p.hardwareId) ?? 0) + Math.round(p.qty))
  const out = [...m.entries()].map(([hardwareId, qty]) => ({ hardwareId, qty }))
  return out.length ? out : undefined
}
