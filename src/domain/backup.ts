import type { HardwareModel, Rack } from './types'
import type { StorageItem } from './storage'
import { isStorageItemLike } from './storage'
import { CATEGORY_LABELS, MOUNT_LABELS, RACK_HEIGHTS_U } from './types'

export const BACKUP_FORMAT = 'rackmaster-backup'
export const BACKUP_VERSION = 1

export interface BackupData {
  racks: Rack[]
  customHardware: HardwareModel[]
  /** Lager-Inventar (Sideboard); fehlt in älteren Sicherungen */
  storage?: StorageItem[]
}

export interface BackupFile extends BackupData {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
}

export function createBackup(data: BackupData, now: Date = new Date()): BackupFile {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), ...structuredClone(data) }
}

export type ParseResult = { ok: true; data: BackupData; exportedAt: string } | { ok: false; reason: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function checkRack(r: unknown, i: number): string | null {
  const where = `Schrank ${i + 1}`
  if (!isObj(r) || !isStr(r.id) || !isStr(r.name)) return `${where}: id oder name fehlt.`
  if (!isObj(r.config) || !RACK_HEIGHTS_U.includes(r.config.heightU as never)) return `${where}: ungültige Konfiguration.`
  if (!isObj(r.power) || !isNum(r.power.voltage) || !isNum(r.power.ampsPerFeed)) return `${where}: ungültige Stromdaten.`
  if (!Array.isArray(r.devices)) return `${where}: Geräteliste fehlt.`
  for (const [j, d] of r.devices.entries()) {
    if (!isObj(d) || !isStr(d.id) || !isStr(d.hardwareId) || !Number.isInteger(d.positionU)) {
      return `${where}, Gerät ${j + 1}: ungültige Daten.`
    }
  }
  if (r.cables !== undefined) {
    if (!Array.isArray(r.cables)) return `${where}: Kabelliste ist ungültig.`
    for (const [j, c] of r.cables.entries()) {
      if (!isObj(c) || !isStr(c.id) || !isStr(c.number) || !isObj(c.from) || !isObj(c.to) || !isStr(c.from.deviceId) || !isStr(c.to.deviceId)) {
        return `${where}, Kabel ${j + 1}: ungültige Daten.`
      }
    }
  }
  if (r.cooling !== undefined) {
    if (!isObj(r.cooling)) return `${where}: Kühlungsdaten sind ungültig.`
    const fans = r.cooling.fans
    if (fans !== undefined && (!Array.isArray(fans) || fans.some((f) => !isObj(f) || !isStr(f.location) || !isNum(f.count) || !isNum(f.airflowM3h)))) {
      return `${where}: Lüfterangaben sind ungültig.`
    }
  }
  if (r.power.circuits !== undefined && (!Array.isArray(r.power.circuits) || r.power.circuits.some((c) => !isObj(c)))) {
    return `${where}: Stromkreise sind ungültig.`
  }
  if (r.readings !== undefined) {
    if (!Array.isArray(r.readings)) return `${where}: Messwerte sind ungültig.`
    for (const [j, m] of r.readings.entries()) {
      if (!isObj(m) || !isStr(m.id) || !isStr(m.at)) return `${where}, Messwert ${j + 1}: ungültige Daten.`
      for (const k of ['inletC', 'outletC', 'humidityPct', 'powerW']) {
        if (m[k] !== undefined && !isNum(m[k])) return `${where}, Messwert ${j + 1}: ${k} ist keine Zahl.`
      }
    }
  }
  if (r.docs !== undefined) {
    if (!isObj(r.docs)) return `${where}: Dokumentation ist ungültig.`
    if (r.docs.changelog !== undefined) {
      if (!Array.isArray(r.docs.changelog)) return `${where}: Änderungsprotokoll ist ungültig.`
      for (const [j, e] of r.docs.changelog.entries()) {
        if (!isObj(e) || !isStr(e.id) || !isStr(e.date) || !isStr(e.text)) return `${where}, Änderung ${j + 1}: ungültige Daten.`
      }
    }
  }
  return null
}

function checkHardware(h: unknown, i: number): string | null {
  const where = `Komponente ${i + 1}`
  if (!isObj(h) || !isStr(h.id) || !isStr(h.manufacturer) || !isStr(h.model)) return `${where}: id, Hersteller oder Modell fehlt.`
  if (!(isStr(h.category) && h.category in CATEGORY_LABELS)) return `${where}: unbekannte Kategorie.`
  if (!(isStr(h.mountType) && h.mountType in MOUNT_LABELS)) return `${where}: unbekannte Montageart.`
  for (const k of ['heightU', 'widthMm', 'depthMm', 'weightKg', 'powerW', 'networkPorts']) {
    if (!isNum(h[k]) || (h[k] as number) < 0) return `${where}: ${k} ist ungültig.`
  }
  if (isStr(h.imageUrl) && !/^(data:image\/|https:\/\/)/.test(h.imageUrl)) return `${where}: Produktbild muss eine Bilddatei oder https-Adresse sein.`
  if (isStr(h.modelUrl) && !/^(data:model\/gltf-binary;|https:\/\/)/.test(h.modelUrl)) return `${where}: 3D-Modell muss eine GLB-Datei oder https-Adresse sein.`
  return null
}

/** Liest eine Backup-Datei und prüft Struktur und Verweise, bevor etwas überschrieben wird. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'Die Datei ist kein gültiges JSON.' }
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, reason: 'Das ist keine RackMaster-Sicherung.' }
  if (!isNum(raw.version) || raw.version > BACKUP_VERSION) {
    return { ok: false, reason: 'Die Sicherung stammt aus einer neueren RackMaster-Version.' }
  }
  if (!Array.isArray(raw.racks) || !Array.isArray(raw.customHardware)) return { ok: false, reason: 'Schränke oder Komponenten fehlen.' }
  for (const [i, r] of raw.racks.entries()) {
    const e = checkRack(r, i)
    if (e) return { ok: false, reason: e }
  }
  for (const [i, h] of raw.customHardware.entries()) {
    const e = checkHardware(h, i)
    if (e) return { ok: false, reason: e }
  }
  const ids = new Set<string>()
  for (const r of raw.racks as Rack[]) {
    if (ids.has(r.id)) return { ok: false, reason: `Schrank-ID „${r.id}“ ist doppelt.` }
    ids.add(r.id)
  }
  let storage: StorageItem[] | undefined
  if (raw.storage !== undefined) {
    if (!Array.isArray(raw.storage)) return { ok: false, reason: 'Das Lager-Inventar ist ungültig.' }
    for (const [i, it] of raw.storage.entries()) {
      if (!isStorageItemLike(it)) return { ok: false, reason: `Lager-Eintrag ${i + 1}: ungültige Daten.` }
    }
    storage = raw.storage as StorageItem[]
  }
  const hw = (raw.customHardware as HardwareModel[]).map((h) => ({ ...h, custom: true }))
  return { ok: true, data: { racks: raw.racks as Rack[], customHardware: hw, ...(storage ? { storage } : {}) }, exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '' }
}
