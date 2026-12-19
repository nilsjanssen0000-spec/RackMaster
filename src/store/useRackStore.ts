import { useMemo } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { guardedStorage } from './persistHealth'
import { HARDWARE_CATALOG } from '../data/hardwareCatalog'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import type { HardwareLookup, PlaceCheck } from '../domain/rackLogic'
import { canPlace, findFreeSlot, makeLookup, mountFits, occupiesUnits } from '../domain/rackLogic'
import type { DriveForm, RoomPlacement, SlotEntry } from '../domain/types'
import type { Cable, ChangeEntry, CircuitInfo, CoolingConfig, HardwareModel, InventoryInfo, NetworkInfo, PlacedDevice, PowerConfig, Rack, RackConfig, RackDocs, Reading } from '../domain/types'
import { pruneCables, validateCable } from '../domain/cabling'
import { DEFAULT_COOLING } from '../domain/cooling'
import { isValidIsoDate } from '../domain/inventory'
import { mergeReadings, validateReading } from '../domain/monitoring'
import { autoDistribute } from '../domain/powerDistribution'
import type { StorageItem } from '../domain/storage'
import { validateStorageItem } from '../domain/storage'
import { slotsOf, validateSlot } from '../domain/modules'
import { driveFits, isChassis, normalizeParts } from '../domain/drives'

export type Result = { ok: true; id?: string } | { ok: false; reason: string }

export type UserRole = 'admin' | 'planer' | 'viewer'
export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  planer: 'Planer',
  viewer: 'Betrachter',
}
export const ROLE_HINTS: Record<UserRole, string> = {
  admin: 'darf alles, auch Benutzer verwalten',
  planer: 'darf Schränke und Komponenten bearbeiten',
  viewer: 'darf nur ansehen (Ansichtsmodus, z. B. für Kundenpräsentationen)',
}
export interface AppUser {
  id: string
  name: string
  role: UserRole
  email?: string
}

/** Aktionen, die auch im Ansichtsmodus erlaubt sind */
const ALWAYS_ALLOWED = new Set(['setActiveRack', 'selectDevice', 'saveUser', 'deleteUser', 'setCurrentUser', 'setCompanyName', 'setRoom', 'resetRoom', 'setDeviceExtended'])
export const READONLY_REASON = 'Ansichtsmodus: Als Betrachter sind Änderungen gesperrt.'

export function currentUser(s: Pick<RackState, 'users' | 'currentUserId'>): AppUser | undefined {
  return s.users.find((u) => u.id === s.currentUserId)
}
export function isReadonly(s: Pick<RackState, 'users' | 'currentUserId'>): boolean {
  return currentUser(s)?.role === 'viewer'
}

interface RackState {
  racks: Rack[]
  customHardware: HardwareModel[]
  activeRackId: string | null
  /** Auswahl im Designer (nicht persistiert) */
  selectedDeviceId: string | null
  /** Benutzerprofile auf diesem Gerät */
  users: AppUser[]
  currentUserId: string | null
  /** Firma bzw. Kunde, erscheint z. B. auf der Dokumentation */
  companyName: string
  /** Zeitpunkt der letzten gesperrten Änderung im Ansichtsmodus (nicht persistiert) */
  blockedAt: number | null
  /** Raumansicht im Rack Designer (Foto als Umgebung) */
  room: RoomSettings
  setRoom: (patch: Partial<RoomSettings>) => void
  resetRoom: () => void
  /** Lager-Inventar im Sideboard: Geräte, die nicht im Schrank verbaut sind */
  storage: StorageItem[]
  saveStorageItem: (item: StorageItem) => Result
  removeStorageItem: (id: string) => void

  saveUser: (user: AppUser) => Result
  deleteUser: (id: string) => Result
  setCurrentUser: (id: string) => void
  setCompanyName: (name: string) => void

  setActiveRack: (id: string | null) => void
  selectDevice: (id: string | null) => void

  createRack: (name: string, config?: RackConfig) => string
  duplicateRack: (id: string) => string | null
  renameRack: (id: string, name: string, location?: string) => void
  deleteRack: (id: string) => void
  updateConfig: (id: string, patch: Partial<RackConfig>) => Result
  updatePower: (id: string, patch: Partial<PowerConfig>) => void
  updateCooling: (id: string, patch: Partial<CoolingConfig>) => void
  setMeasuredInlet: (rackId: string, deviceId: string, tempC: number | undefined) => void

  addDevice: (rackId: string, hardwareId: string, positionU?: number) => Result
  moveDevice: (rackId: string, deviceId: string, positionU: number) => Result
  removeDevice: (rackId: string, deviceId: string) => void
  setDeviceLabel: (rackId: string, deviceId: string, label: string) => void
  /** Ausziehbaren Fachboden/Schublade heraus- oder hineinschieben (nur Darstellung) */
  setDeviceExtended: (rackId: string, deviceId: string, extended: boolean) => void
  /** Standort eines Schranks im Studio setzen; undefined = automatisch auf den nächsten freien Stellplatz */
  setRackPlacement: (rackId: string, placement: RoomPlacement | undefined) => void
  /** Steckplatz eines Einschubs belegen (Modul mit Zubehör) oder leeren (null) */
  setDeviceSlot: (rackId: string, deviceId: string, index: number, entry: SlotEntry | null) => Result
  /** Gehäuse bearbeiten: Schächte/Plätze, Laufwerke, Komponenten, RAID, belegter Speicher */
  updateChassis: (rackId: string, deviceId: string, patch: Partial<Pick<PlacedDevice, 'chassis' | 'drives' | 'parts' | 'raid' | 'usedTB'>>) => Result
  updateInventory: (rackId: string, deviceId: string, patch: Partial<InventoryInfo>) => void
  setNetwork: (rackId: string, deviceId: string, network: NetworkInfo) => void
  saveCable: (rackId: string, cable: Cable) => Result
  removeCable: (rackId: string, cableId: string) => void
  /** Legt mehrere Kabel an; bricht beim ersten ungültigen Kabel ohne Änderung ab */
  addCables: (rackId: string, cables: Cable[]) => Result
  setPowerFeed: (rackId: string, deviceId: string, feed: number) => void
  updateCircuit: (rackId: string, feed: number, patch: CircuitInfo) => void
  updateDocs: (rackId: string, patch: Pick<RackDocs, 'owner' | 'notes'>) => void
  addChange: (rackId: string, entry: Omit<ChangeEntry, 'id'>) => Result
  removeChange: (rackId: string, entryId: string) => void
  addReadings: (rackId: string, readings: Omit<Reading, 'id'>[]) => Result
  removeReading: (rackId: string, readingId: string) => void
  clearReadings: (rackId: string) => void

  saveCustomHardware: (hw: HardwareModel) => Result
  /** Ersetzt alle Daten, z. B. beim Einspielen einer Sicherung */
  replaceAll: (racks: Rack[], customHardware: HardwareModel[], storage?: StorageItem[]) => void
  /** Setzt auf den Auslieferungszustand mit Demo-Schrank zurück */
  resetToDemo: () => void
  deleteCustomHardware: (id: string) => Result
}

/** localStorage, wenn vorhanden; sonst (z. B. Tests unter neueren Node-Versionen) ein flüchtiger Speicher */
function storageOrMemory(): Storage {
  try {
    if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.setItem === 'function') return localStorage
  } catch {
    // Zugriff verweigert, z. B. in privaten Fenstern mancher Browser
  }
  const m = new Map<string, string>()
  return {
    get length() { return m.size },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k) },
    setItem: (k, v) => { m.set(k, String(v)) },
  }
}

const newId = () => crypto.randomUUID()
const now = () => new Date().toISOString()

export function allHardware(custom: HardwareModel[]): HardwareModel[] {
  return [...HARDWARE_CATALOG, ...custom]
}

function lookupFor(state: Pick<RackState, 'customHardware'>): HardwareLookup {
  return makeLookup(allHardware(state.customHardware))
}

function makeRack(name: string, config: RackConfig = DEFAULT_RACK_CONFIG): Rack {
  const ts = now()
  return {
    id: newId(),
    name: name.trim() || 'Neuer Schrank',
    location: '',
    config: { ...config },
    power: { ...DEFAULT_POWER },
    devices: [],
    createdAt: ts,
    updatedAt: ts,
  }
}

/** Beispielwerte der letzten 7 Tage, stündlich; am fünften Tag ein kurzer Temperaturanstieg */
function demoReadings(now = new Date()): Reading[] {
  const end = new Date(now)
  end.setMinutes(0, 0, 0)
  const out: Reading[] = []
  for (let h = 7 * 24; h >= 0; h--) {
    const t = new Date(end.getTime() - h * 3_600_000)
    const day = Math.sin(((t.getHours() - 9) / 24) * 2 * Math.PI)
    const noise = Math.sin(h * 1.7) * 0.4 + Math.sin(h * 0.37) * 0.3
    const spike = h >= 62 && h <= 66 ? 5.5 - Math.abs(h - 64) * 1.2 : 0
    const inlet = 22 + day * 1.3 + noise + spike
    out.push({
      id: newId(), at: t.toISOString(), source: 'demo',
      inletC: Math.round(inlet * 10) / 10,
      outletC: Math.round((inlet + 11 + day * 1.5 + noise) * 10) / 10,
      humidityPct: Math.round(45 - day * 4 + Math.sin(h * 0.9) * 2),
      powerW: Math.round(4450 + day * 260 + Math.sin(h * 2.3) * 90 + (t.getDay() % 6 === 0 ? -250 : 0)),
    })
  }
  return out
}

export function demoRack(): Rack {
  const rack = makeRack('Demo: Serverraum A-01')
  rack.location = 'Gebäude A, Raum 0.12'
  const place: [string, number][] = [
    ['apc-srt3000', 1],
    ['apc-srt3000', 3],
    ['dell-me5024', 6],
    ['synology-rs3621xs', 9],
    ['dell-r760', 12],
    ['dell-r760', 14],
    ['hpe-dl380-g11', 16],
    ['dell-r660', 19],
    ['dell-r660', 20],
    ['hpe-dl360-g11', 21],
    ['kvm-console-1u', 24],
    ['patch-24-cat6a', 36],
    ['cable-mgr-1u', 37],
    ['cisco-c9300-48p', 38],
    ['cable-mgr-1u', 39],
    ['patch-24-cat6a', 40],
    ['ubnt-udm-pro', 42],
  ]
  rack.devices = place.map(([hardwareId, positionU]) => ({ id: newId(), hardwareId, positionU }))
  // Beispiel-Inventardaten für einige Geräte
  const inv: Record<number, PlacedDevice['inventory']> = {
    4: { serialNumber: 'DL7X9K3', assetTag: 'INV-1001', purchaseDate: '2024-03-12', warrantyUntil: '2027-03-11', supplier: 'Dell Direkt' },
    5: { serialNumber: 'DL7X9K4', assetTag: 'INV-1002', purchaseDate: '2024-03-12', warrantyUntil: '2027-03-11', supplier: 'Dell Direkt' },
    6: { serialNumber: 'CZ2381ABC', assetTag: 'INV-1003', purchaseDate: '2021-11-02', warrantyUntil: '2024-11-01', status: 'installed' },
    13: { serialNumber: 'FOC2741X0AB', assetTag: 'INV-1010', purchaseDate: '2023-06-20', warrantyUntil: '2028-06-19' },
  }
  rack.devices.forEach((d, i) => { if (inv[i]) d.inventory = inv[i] })
  // Beispiel-Netzwerkdaten und Verkabelung
  const dv = rack.devices
  const net: Record<number, PlacedDevice['network']> = {
    16: { ipAddress: '10.0.0.1/24', vlans: [1, 10, 20, 30] },
    13: { ipAddress: '10.0.0.2/24', vlans: [1, 10, 20, 30] },
    4: { ipAddress: '10.0.10.11/24', macAddress: 'a4:bf:01:2c:10:11', vlans: [10] },
    5: { ipAddress: '10.0.10.12/24', macAddress: 'a4:bf:01:2c:10:12', vlans: [10] },
    6: { ipAddress: '10.0.10.13/24', vlans: [10] },
    7: { ipAddress: '10.0.10.21/24', vlans: [10] },
    8: { ipAddress: '10.0.10.22/24', vlans: [10] },
    9: { ipAddress: '10.0.10.23/24', vlans: [10] },
    3: { ipAddress: '10.0.20.5/24', vlans: [20] },
    2: { ipAddress: '10.0.20.6/24', vlans: [20] },
  }
  dv.forEach((d, i) => { if (net[i]) d.network = net[i] })
  let k = 0
  const cable = (type: Cable['type'], color: string, a: [number, string], b: [number, string], extra: Partial<Cable> = {}): Cable => ({
    id: newId(), number: `K-${String(++k).padStart(3, '0')}`, type, color,
    from: { deviceId: dv[a[0]].id, port: a[1] }, to: { deviceId: dv[b[0]].id, port: b[1] }, ...extra,
  })
  rack.cables = [
    cable('cat6a', '#e53935', [16, '1'], [13, '1'], { lengthM: 0.5, vlan: 1, route: 'vorn, direkt' }),
    ...[1, 2, 3, 4, 5, 6].map((p) => cable('cat6a', '#2f6bff', [13, String(p + 1)], [11, String(p)], { lengthM: 0.3, route: 'vorn, Kabelführung U37' })),
    cable('cat6a', '#2fbf5f', [13, '10'], [4, '1'], { lengthM: 2, vlan: 10, route: 'rechte Seite' }),
    cable('cat6a', '#2fbf5f', [13, '11'], [5, '1'], { lengthM: 2, vlan: 10, route: 'rechte Seite' }),
    cable('cat6a', '#2fbf5f', [13, '12'], [6, '1'], { lengthM: 2, vlan: 10, route: 'rechte Seite' }),
    cable('cat6a', '#2fbf5f', [13, '13'], [7, '1'], { lengthM: 1.5, vlan: 10, route: 'rechte Seite' }),
    cable('cat6a', '#2fbf5f', [13, '14'], [8, '1'], { lengthM: 1.5, vlan: 10, route: 'rechte Seite' }),
    cable('cat6a', '#8e44ad', [13, '20'], [3, '1'], { lengthM: 2.5, vlan: 20, route: 'linke Seite' }),
    cable('cat6a', '#8e44ad', [13, '21'], [2, '1'], { lengthM: 3, vlan: 20, route: 'linke Seite' }),
    cable('power', '#3a3a3a', [0, 'OUT1'], [4, 'PSU1'], { lengthM: 1.5, route: 'hinten links' }),
    cable('power', '#3a3a3a', [1, 'OUT1'], [4, 'PSU2'], { lengthM: 1.5, route: 'hinten rechts' }),
  ]
  rack.docs = {
    owner: 'IT-Betrieb',
    notes: 'Zugang nur mit Schlüssel aus dem IT-Büro. USV-Batterietest quartalsweise.',
    changelog: [
      { id: newId(), date: '2026-11-20', author: 'IT-Betrieb', text: 'Zwei Dell R660 eingebaut und an VLAN 10 angeschlossen.' },
      { id: newId(), date: '2026-09-02', author: 'IT-Betrieb', text: 'Schrank in Betrieb genommen.' },
    ],
  }
  rack.readings = demoReadings()
  dv[0].powerFeed = 0
  dv[1].powerFeed = 1
  rack.power.circuits = [
    { panel: 'UV-EG-02', breaker: 'F12', plug: 'CEE 32 A' },
    { panel: 'UV-EG-03', breaker: 'F07', plug: 'CEE 32 A' },
  ]
  rack.power.ampsPerFeed = 32
  rack.power.upsCapacityW = 6000
  rack.cables = [...rack.cables, ...autoDistribute(rack, makeLookup(HARDWARE_CATALOG))]
  return rack
}

/** Raumansicht im Rack Designer: modelliertes Studio, Schrank in einer Wandnische */
export interface RoomSettings {
  enabled: boolean
  /** veraltet (frühere Wohnraum-Ansicht), wird nicht mehr verwendet */
  wallOffset: number
  /** veraltet: früher Nische links/rechts, die Stellplätze liegen jetzt im Serverraum */
  niche?: 'left' | 'right'
  /** Glastür zum Serverraum offen */
  serverDoor?: boolean
  /** Glastür zum Speicherraum (Galerie) offen */
  storageDoor?: boolean
}

export const DEFAULT_ROOM: RoomSettings = { enabled: false, wallOffset: 0, niche: 'left' }

const touch = (r: Rack): Rack => ({ ...r, updatedAt: now() })

export const useRackStore = create<RackState>()(
  persist(
    (set, get) => {
      const updateRack = (id: string, fn: (r: Rack) => Rack) =>
        set((s) => ({ racks: s.racks.map((r) => (r.id === id ? touch(fn(r)) : r)) }))

      const initial = demoRack()
      const admin: AppUser = { id: newId(), name: 'Administrator', role: 'admin' }

      const state: RackState = {
        racks: [initial],
        customHardware: [],
        activeRackId: initial.id,
        selectedDeviceId: null,
        users: [admin],
        currentUserId: admin.id,
        companyName: '',
        blockedAt: null,
        room: { ...DEFAULT_ROOM },
        setRoom: (patch) => set((s) => ({ room: { ...DEFAULT_ROOM, enabled: s.room.enabled, wallOffset: s.room.wallOffset ?? 0, niche: s.room.niche ?? 'left', serverDoor: s.room.serverDoor ?? false, storageDoor: s.room.storageDoor ?? false, ...patch } })),
        resetRoom: () => set((s) => ({ room: { ...DEFAULT_ROOM, enabled: s.room.enabled } })),
        storage: [],
        saveStorageItem: (item) => {
          const err = validateStorageItem(item)
          if (err) return { ok: false, reason: err }
          const clean: StorageItem = { ...item, name: item.name.trim(), id: item.id || newId() }
          set((s) => ({
            storage: s.storage.some((i) => i.id === clean.id)
              ? s.storage.map((i) => (i.id === clean.id ? clean : i))
              : [...s.storage, clean],
          }))
          return { ok: true, id: clean.id }
        },
        removeStorageItem: (id) => set((s) => ({ storage: s.storage.filter((i) => i.id !== id) })),

        saveUser: (user) => {
          const s = get()
          const name = user.name.trim()
          if (!name) return { ok: false, reason: 'Name fehlt.' }
          if (user.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(user.email.trim())) return { ok: false, reason: 'E-Mail-Adresse ist ungültig.' }
          const me = currentUser(s)
          if (s.users.length && me?.role !== 'admin') return { ok: false, reason: 'Nur Administratoren dürfen Benutzer verwalten.' }
          const item: AppUser = { ...user, id: user.id || newId(), name, email: user.email?.trim() || undefined }
          const next = s.users.some((u) => u.id === item.id) ? s.users.map((u) => (u.id === item.id ? item : u)) : [...s.users, item]
          if (!next.some((u) => u.role === 'admin')) return { ok: false, reason: 'Es muss mindestens ein Administrator bleiben.' }
          set({ users: next })
          return { ok: true, id: item.id }
        },

        deleteUser: (id) => {
          const s = get()
          if (currentUser(s)?.role !== 'admin') return { ok: false, reason: 'Nur Administratoren dürfen Benutzer verwalten.' }
          if (id === s.currentUserId) return { ok: false, reason: 'Der angemeldete Benutzer kann sich nicht selbst löschen.' }
          const next = s.users.filter((u) => u.id !== id)
          if (!next.some((u) => u.role === 'admin')) return { ok: false, reason: 'Es muss mindestens ein Administrator bleiben.' }
          set({ users: next })
          return { ok: true }
        },

        setCurrentUser: (id) => { if (get().users.some((u) => u.id === id)) set({ currentUserId: id }) },
        setCompanyName: (name) => set({ companyName: name }),

        setActiveRack: (id) => set({ activeRackId: id, selectedDeviceId: null }),
        selectDevice: (id) => set({ selectedDeviceId: id }),

        createRack: (name, config) => {
          const rack = makeRack(name, config)
          set((s) => ({ racks: [...s.racks, rack], activeRackId: rack.id, selectedDeviceId: null }))
          return rack.id
        },

        duplicateRack: (id) => {
          const src = get().racks.find((r) => r.id === id)
          if (!src) return null
          const ts = now()
          const copy: Rack = {
            ...structuredClone(src),
            id: newId(),
            name: `${src.name} (Kopie)`,
            devices: src.devices.map((d) => ({ ...d, id: newId() })),
            createdAt: ts,
            updatedAt: ts,
          }
          set((s) => ({ racks: [...s.racks, copy] }))
          return copy.id
        },

        renameRack: (id, name, location) =>
          updateRack(id, (r) => ({ ...r, name: name.trim() || r.name, location: location ?? r.location })),

        deleteRack: (id) =>
          set((s) => {
            const racks = s.racks.filter((r) => r.id !== id)
            const activeRackId = s.activeRackId === id ? (racks[0]?.id ?? null) : s.activeRackId
            return { racks, activeRackId, selectedDeviceId: null }
          }),

        updateConfig: (id, patch) => {
          const s = get()
          const rack = s.racks.find((r) => r.id === id)
          if (!rack) return { ok: false, reason: 'Schrank nicht gefunden.' }
          const next = { ...rack.config, ...patch }
          if (next.heightU < rack.config.heightU) {
            const lookup = lookupFor(s)
            const blocking = rack.devices.some((d) => {
              const hw = lookup(d.hardwareId)
              return hw && occupiesUnits(hw) && d.positionU + hw.heightU - 1 > next.heightU
            })
            if (blocking) {
              return { ok: false, reason: `Geräte oberhalb von U${next.heightU} müssen zuerst verschoben oder entfernt werden.` }
            }
          }
          updateRack(id, (r) => ({ ...r, config: next }))
          return { ok: true }
        },

        updatePower: (id, patch) => updateRack(id, (r) => ({ ...r, power: { ...r.power, ...patch } })),

        updateCooling: (id, patch) =>
          updateRack(id, (r) => ({ ...r, cooling: { ...DEFAULT_COOLING, ...r.cooling, ...patch } })),

        setMeasuredInlet: (rackId, deviceId, tempC) =>
          updateRack(rackId, (r) => ({
            ...r,
            devices: r.devices.map((d) => {
              if (d.id !== deviceId) return d
              const { measuredInletC: _old, ...rest } = d
              return tempC === undefined || !Number.isFinite(tempC) ? rest : { ...rest, measuredInletC: tempC }
            }),
          })),

        addDevice: (rackId, hardwareId, positionU) => {
          const s = get()
          const rack = s.racks.find((r) => r.id === rackId)
          const lookup = lookupFor(s)
          const hw = lookup(hardwareId)
          if (!rack || !hw) return { ok: false, reason: 'Schrank oder Komponente nicht gefunden.' }
          if (hw.mountType === 'module') {
            return { ok: false, reason: hw.drive || hw.part
              ? `${hw.model} wird in ein Gehäuse eingebaut: Server oder Speichergerät im Schrank wählen, dann unter „Gehäuse bestücken“ einsetzen.`
              : hw.module
              ? `${hw.model} ist ein Steckmodul: Erst einen passenden Pi-Einschub einbauen, dann den Pi dort in einen Steckplatz stecken.`
              : `${hw.model} ist Zubehör: Es wird im Steckplatz eines Einschubs an einem Pi ausgewählt.` }
          }
          if (!mountFits(rack.config, hw)) return canPlace(rack, hw, 1, lookup)
          const pos = positionU ?? findFreeSlot(rack, hw, lookup)
          if (pos === null) return { ok: false, reason: `Kein zusammenhängender Platz für ${hw.heightU}U frei.` }
          const check: PlaceCheck = canPlace(rack, hw, pos, lookup)
          if (!check.ok) return check
          const id = newId()
          updateRack(rackId, (r) => ({ ...r, devices: [...r.devices, { id, hardwareId, positionU: pos }] }))
          set({ selectedDeviceId: id })
          return { ok: true, id }
        },

        moveDevice: (rackId, deviceId, positionU) => {
          const s = get()
          const rack = s.racks.find((r) => r.id === rackId)
          const dev = rack?.devices.find((d) => d.id === deviceId)
          const lookup = lookupFor(s)
          const hw = dev && lookup(dev.hardwareId)
          if (!rack || !dev || !hw) return { ok: false, reason: 'Gerät nicht gefunden.' }
          const check = canPlace(rack, hw, positionU, lookup, deviceId)
          if (!check.ok) return check
          updateRack(rackId, (r) => ({
            ...r,
            devices: r.devices.map((d) => (d.id === deviceId ? { ...d, positionU } : d)),
          }))
          return { ok: true }
        },

        removeDevice: (rackId, deviceId) => {
          updateRack(rackId, (r) => {
            const devices = r.devices.filter((d) => d.id !== deviceId)
            // Kabel am entfernten Gerät mit entfernen
            return { ...r, devices, cables: pruneCables(r.cables, devices) }
          })
          if (get().selectedDeviceId === deviceId) set({ selectedDeviceId: null })
        },

        setDeviceLabel: (rackId, deviceId, label) =>
          updateRack(rackId, (r) => ({
            ...r,
            devices: r.devices.map((d) => (d.id === deviceId ? { ...d, label: label.trim() || undefined } : d)),
          })),

        setRackPlacement: (rackId, placement) => updateRack(rackId, (r) => ({ ...r, placement })),

        updateChassis: (rackId, deviceId, patch) => {
          const s = get()
          const lookup = lookupFor(s)
          const rack = s.racks.find((r) => r.id === rackId)
          const d = rack?.devices.find((x) => x.id === deviceId)
          const hw = d && lookup(d.hardwareId)
          if (!rack || !d || !hw) return { ok: false, reason: 'Gerät nicht gefunden.' }
          if (!isChassis(hw)) return { ok: false, reason: `${hw.model} ist kein Server- oder Speichergehäuse.` }
          if (patch.drives) {
            for (const [form, ids] of Object.entries(patch.drives) as [DriveForm, (string | null)[]][]) {
              for (const id of ids ?? []) {
                if (!id) continue
                const dr = lookup(id)
                const err = dr ? driveFits(form, dr) : 'Unbekanntes Laufwerk.'
                if (err) return { ok: false, reason: err }
              }
            }
          }
          if (patch.parts) {
            for (const p of patch.parts) if (!lookup(p.hardwareId)?.part) return { ok: false, reason: 'Unbekannte Komponente.' }
          }
          if (patch.usedTB !== undefined && (!Number.isFinite(patch.usedTB) || patch.usedTB < 0)) return { ok: false, reason: 'Belegter Speicher muss eine Zahl ab 0 sein.' }
          const next: PlacedDevice = { ...d, ...patch }
          if (patch.parts) next.parts = normalizeParts(patch.parts)
          if (patch.chassis && !Object.keys(patch.chassis).length) next.chassis = undefined
          updateRack(rackId, (r) => ({ ...r, devices: r.devices.map((x) => (x.id === deviceId ? next : x)) }))
          return { ok: true }
        },
        setDeviceSlot: (rackId, deviceId, index, entry) => {
          const s = get()
          const lookup = lookupFor(s)
          const rack = s.racks.find((r) => r.id === rackId)
          const d = rack?.devices.find((x) => x.id === deviceId)
          const hw = d && lookup(d.hardwareId)
          if (!rack || !d || !hw) return { ok: false, reason: 'Gerät nicht gefunden.' }
          if (!hw.bay) return { ok: false, reason: `${hw.model} hat keine Steckplätze.` }
          if (!Number.isInteger(index) || index < 0 || index >= hw.bay.slots) return { ok: false, reason: 'Ungültiger Steckplatz.' }
          if (entry) {
            const err = validateSlot(hw, entry, lookup)
            if (err) return { ok: false, reason: err }
          }
          const slots = slotsOf(d, hw)
          slots[index] = entry ? { ...entry, addons: entry.addons?.length ? [...new Set(entry.addons)] : undefined } : null
          const clean = slots.some(Boolean) ? slots : undefined
          updateRack(rackId, (r) => ({ ...r, devices: r.devices.map((x) => (x.id === deviceId ? { ...x, slots: clean } : x)) }))
          return { ok: true }
        },

        setDeviceExtended: (rackId, deviceId, extended) =>
          set((s) => ({
            racks: s.racks.map((r) =>
              r.id !== rackId ? r : { ...r, devices: r.devices.map((d) => (d.id === deviceId ? { ...d, extended: extended || undefined } : d)) },
            ),
          })),

        updateInventory: (rackId, deviceId, patch) =>
          updateRack(rackId, (r) => ({
            ...r,
            devices: r.devices.map((d) => {
              if (d.id !== deviceId) return d
              const merged: InventoryInfo = { ...d.inventory, ...patch }
              // Leere Werte entfernen, damit die gespeicherten Daten schlank bleiben
              for (const k of Object.keys(merged) as (keyof InventoryInfo)[]) {
                const v = merged[k]
                if (v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v))) delete merged[k]
              }
              return { ...d, inventory: Object.keys(merged).length ? merged : undefined }
            }),
          })),

        setNetwork: (rackId, deviceId, network) =>
          updateRack(rackId, (r) => ({
            ...r,
            devices: r.devices.map((d) => {
              if (d.id !== deviceId) return d
              const n: NetworkInfo = {
                ipAddress: network.ipAddress?.trim() || undefined,
                macAddress: network.macAddress?.trim() || undefined,
                vlans: network.vlans?.length ? network.vlans : undefined,
              }
              const empty = !n.ipAddress && !n.macAddress && !n.vlans
              return { ...d, network: empty ? undefined : n }
            }),
          })),

        saveCable: (rackId, cable) => {
          const s = get()
          const rack = s.racks.find((r) => r.id === rackId)
          if (!rack) return { ok: false, reason: 'Schrank nicht gefunden.' }
          const item: Cable = { ...cable, id: cable.id || newId(), number: cable.number.trim(), route: cable.route?.trim() || undefined, notes: cable.notes?.trim() || undefined }
          const check = validateCable(rack, item, lookupFor(s))
          if (!check.ok) return check
          updateRack(rackId, (r) => {
            const list = r.cables ?? []
            const exists = list.some((c) => c.id === item.id)
            return { ...r, cables: exists ? list.map((c) => (c.id === item.id ? item : c)) : [...list, item] }
          })
          return { ok: true, id: item.id }
        },

        removeCable: (rackId, cableId) =>
          updateRack(rackId, (r) => ({ ...r, cables: (r.cables ?? []).filter((c) => c.id !== cableId) })),

        addCables: (rackId, cables) => {
          const rack = get().racks.find((r) => r.id === rackId)
          if (!rack) return { ok: false, reason: 'Schrank nicht gefunden.' }
          const lookup = lookupFor(get())
          let next = rack
          for (const c of cables) {
            const item = { ...c, id: c.id || newId() }
            const check = validateCable(next, item, lookup)
            if (!check.ok) return { ok: false, reason: `${c.number}: ${check.reason}` }
            next = { ...next, cables: [...(next.cables ?? []), item] }
          }
          updateRack(rackId, () => next)
          return { ok: true }
        },

        setPowerFeed: (rackId, deviceId, feed) =>
          updateRack(rackId, (r) => ({ ...r, devices: r.devices.map((d) => (d.id === deviceId ? { ...d, powerFeed: feed } : d)) })),

        updateCircuit: (rackId, feed, patch) =>
          updateRack(rackId, (r) => {
            const circuits = [...(r.power.circuits ?? [])]
            while (circuits.length <= feed) circuits.push({})
            circuits[feed] = { ...circuits[feed], ...patch }
            return { ...r, power: { ...r.power, circuits } }
          }),

        updateDocs: (rackId, patch) => updateRack(rackId, (r) => ({ ...r, docs: { ...r.docs, ...patch } })),

        addChange: (rackId, entry) => {
          const text = entry.text.trim()
          if (!text) return { ok: false, reason: 'Beschreibung der Änderung fehlt.' }
          if (!isValidIsoDate(entry.date)) return { ok: false, reason: 'Datum ist ungültig.' }
          const item: ChangeEntry = { id: newId(), date: entry.date, author: entry.author.trim(), text }
          updateRack(rackId, (r) => ({
            ...r,
            docs: { ...r.docs, changelog: [item, ...(r.docs?.changelog ?? [])].sort((a, b) => b.date.localeCompare(a.date)) },
          }))
          return { ok: true, id: item.id }
        },

        addReadings: (rackId, readings) => {
          for (const r of readings) {
            const problem = validateReading(r)
            if (problem) return { ok: false, reason: problem }
          }
          const items: Reading[] = readings.map((r) => ({ ...r, at: new Date(r.at).toISOString(), id: newId() }))
          updateRack(rackId, (rk) => ({ ...rk, readings: mergeReadings(rk.readings ?? [], items) }))
          return { ok: true }
        },

        removeReading: (rackId, readingId) =>
          updateRack(rackId, (r) => ({ ...r, readings: (r.readings ?? []).filter((x) => x.id !== readingId) })),

        clearReadings: (rackId) => updateRack(rackId, (r) => ({ ...r, readings: [] })),

        removeChange: (rackId, entryId) =>
          updateRack(rackId, (r) => ({ ...r, docs: { ...r.docs, changelog: (r.docs?.changelog ?? []).filter((e) => e.id !== entryId) } })),

        saveCustomHardware: (hw) => {
          if (!hw.manufacturer.trim() || !hw.model.trim()) {
            return { ok: false, reason: 'Hersteller und Modell sind Pflichtfelder.' }
          }
          if (!Number.isInteger(hw.heightU) || hw.heightU < 0 || hw.heightU > 47) {
            return { ok: false, reason: 'Höhe muss eine ganze Zahl zwischen 0 und 47 U sein.' }
          }
          const numeric: [string, number][] = [
            ['Breite', hw.widthMm],
            ['Tiefe', hw.depthMm],
            ['Gewicht', hw.weightKg],
            ['Stromverbrauch', hw.powerW],
            ['Netzwerkports', hw.networkPorts],
          ]
          for (const [label, v] of numeric) {
            if (!Number.isFinite(v) || v < 0) return { ok: false, reason: `${label} muss eine Zahl ≥ 0 sein.` }
          }
          if (hw.modelUrl && !/^(data:model\/gltf-binary;|https:\/\/)/.test(hw.modelUrl)) {
            return { ok: false, reason: '3D-Modell: bitte eine GLB-Datei hochladen oder eine https-Adresse angeben.' }
          }
          const isCatalog = HARDWARE_CATALOG.some((m) => m.id === hw.id)
          if (isCatalog) return { ok: false, reason: 'Katalogeinträge können nicht überschrieben werden.' }
          const item: HardwareModel = { ...hw, id: hw.id || newId(), custom: true }
          set((s) => {
            const exists = s.customHardware.some((m) => m.id === item.id)
            return {
              customHardware: exists
                ? s.customHardware.map((m) => (m.id === item.id ? item : m))
                : [...s.customHardware, item],
            }
          })
          return { ok: true, id: item.id }
        },

        replaceAll: (racks, customHardware, storage) =>
          set((s) => ({ racks, customHardware, storage: storage ?? s.storage, activeRackId: racks[0]?.id ?? null, selectedDeviceId: null })),

        resetToDemo: () => {
          const demo = demoRack()
          set({ racks: [demo], customHardware: [], activeRackId: demo.id, selectedDeviceId: null })
        },

        deleteCustomHardware: (id) => {
          const used = get().racks.filter((r) => r.devices.some((d) => d.hardwareId === id))
          if (used.length > 0) {
            return { ok: false, reason: `Wird noch verwendet in: ${used.map((r) => r.name).join(', ')}.` }
          }
          set((s) => ({ customHardware: s.customHardware.filter((m) => m.id !== id) }))
          return { ok: true }
        },
      }

      // Ansichtsmodus: Alle ändernden Aktionen sperren, solange ein Betrachter angemeldet ist
      const guarded = state as unknown as Record<string, unknown>
      for (const [key, fn] of Object.entries(guarded)) {
        if (typeof fn !== 'function' || ALWAYS_ALLOWED.has(key)) continue
        guarded[key] = (...args: unknown[]) => {
          if (isReadonly(get())) {
            const at = Date.now()
            set({ blockedAt: at })
            setTimeout(() => { if (get().blockedAt === at) set({ blockedAt: null }) }, 3500)
            return key === 'createRack' || key === 'duplicateRack' ? null : { ok: false, reason: READONLY_REASON }
          }
          return (fn as (...a: unknown[]) => unknown)(...args)
        }
      }
      return state
    },
    {
      name: 'rackmaster-v1',
      version: 1,
      storage: createJSONStorage(() => guardedStorage(storageOrMemory())),
      partialize: (s) => ({ racks: s.racks, customHardware: s.customHardware, activeRackId: s.activeRackId, users: s.users, currentUserId: s.currentUserId, companyName: s.companyName, room: s.room, storage: s.storage }),
    },
  ),
)

/** Hook: Lookup über Katalog + eigene Komponenten */
export function useHardwareLookup(): { lookup: HardwareLookup; all: HardwareModel[] } {
  const custom = useRackStore((s) => s.customHardware)
  return useMemo(() => {
    const all = allHardware(custom)
    return { lookup: makeLookup(all), all }
  }, [custom])
}

export function useActiveRack(): Rack | undefined {
  return useRackStore((s) => s.racks.find((r) => r.id === s.activeRackId))
}
