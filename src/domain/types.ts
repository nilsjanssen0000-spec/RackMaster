/**
 * Zentrales Datenmodell von RackMASTER.
 * Alle Maße in Millimetern, Leistung in Watt, Gewicht in Kilogramm.
 */

export const RACK_HEIGHTS_U = [4, 6, 8, 9, 12, 16, 18, 24, 27, 32, 36, 42, 45, 47] as const
export type RackHeightU = (typeof RACK_HEIGHTS_U)[number]

export const RACK_WIDTHS_MM = [280, 310, 550, 600, 800] as const
export type RackWidthMm = (typeof RACK_WIDTHS_MM)[number]

export const RACK_DEPTHS_MM = [200, 260, 330, 350, 450, 600, 800, 1000, 1200] as const
export type RackDepthMm = (typeof RACK_DEPTHS_MM)[number]

export type Mounting = 'floor' | 'wall'
/** Einbaubreite: 19 Zoll (Standard) oder 10 Zoll (Mini-Racks wie DeskPi/GeeekPi) */
export type MountInch = 19 | 10
export type DoorType = 'glass' | 'perforated' | 'none'
export type BaseType = 'feet' | 'castors' | 'plinth'

export interface PowerConfig {
  /** Spannung pro Einspeisung, z. B. 230 V */
  voltage: number
  /** Absicherung pro Einspeisung in Ampere, z. B. 16 A */
  ampsPerFeed: number
  /** Anzahl Einspeisungen (A/B = 2) */
  feeds: number
  /** Redundanz A/B: Gesamtlast muss von einer Einspeisung allein getragen werden */
  redundant: boolean
  /** USV-Kapazität in Watt (0 = keine USV) */
  upsCapacityW: number
  /** Warnschwelle in Prozent der Planungskapazität */
  warnThresholdPct: number
  /** Dokumentation der Stromkreise, Index = Einspeisung (0 = A, 1 = B, …) */
  circuits?: CircuitInfo[]
}

/** Dokumentation eines Stromkreises / einer Einspeisung */
export interface CircuitInfo {
  /** Unterverteilung, z. B. "UV-EG-02" */
  panel?: string
  /** Sicherung/Stromkreis, z. B. "F12" */
  breaker?: string
  /** Steckertyp, z. B. "CEE 32 A" */
  plug?: string
  notes?: string
}

export const FEED_NAMES = ['A', 'B', 'C', 'D'] as const

export interface CoolingConfig {
  /** Zulufttemperatur im Kaltgang in °C */
  inletTempC: number
  /** Verfügbare Kühlleistung für diesen Schrank in Watt (0 = unbekannt) */
  coolingCapacityW: number
  /** Kalt-/Warmgang-Einhausung vorhanden (weniger Rückströmung) */
  containment: boolean
  /** Zusätzliche Lüfter am Schrank (Dach, Türen, Boden) */
  fans?: FanUnit[]
  /** Raumvolumen für das Ausfallszenario in m³ */
  roomVolumeM3?: number
}

export type FanLocation = 'roof' | 'rearDoor' | 'frontDoor' | 'floor'

export const FAN_LOCATION_LABELS: Record<FanLocation, string> = {
  roof: 'Dachlüfter (oben, saugt Warmluft ab)',
  rearDoor: 'Rücktür (bläst nach hinten aus)',
  frontDoor: 'Fronttür (drückt Kaltluft hinein)',
  floor: 'Boden (Kaltluft von unten)',
}

/** Lüfterposition am Schrank */
export interface FanUnit {
  id: string
  location: FanLocation
  count: number
  /** Volumenstrom je Lüfter in m³/h */
  airflowM3h: number
}

export interface RackConfig {
  heightU: RackHeightU
  widthMm: RackWidthMm
  depthMm: RackDepthMm
  mounting: Mounting
  frontDoor: DoorType
  rearDoor: DoorType
  sideWallLeft: boolean
  sideWallRight: boolean
  base: BaseType
  /** Abstand der vorderen Montageschienen von der Front in mm */
  frontRailOffsetMm: number
  /** Abstand zwischen vorderen und hinteren Montageschienen in mm */
  railSpacingMm: number
  /** Höhe der Standfüße bzw. des Sockels in mm */
  baseHeightMm: number
  /** Maximale Traglast in kg */
  maxLoadKg: number
  /** Einbaubreite; fehlt der Wert, gilt 19 Zoll */
  mountInch?: MountInch
}

export type Category =
  | 'server'
  | 'network'
  | 'patch'
  | 'power'
  | 'storage'
  | 'cooling'
  | 'security'
  | 'audio'
  | 'accessory'

export type MountType = 'rails' | 'ears' | 'shelf' | 'zeroU' | 'module'

/** Baureihen von Steckmodulen (Raspberry Pi), für Einschübe und Zubehör */
export type PiFamily = 'pi3' | 'pi3p' | 'pi4' | 'pi5' | 'zero' | 'zero2'
/** Bauform: Model-B-Format (85 × 56 mm) oder Zero-Format (65 × 30 mm) */
export type ModuleForm = 'pi-b' | 'pi-zero'

/** Bauform eines Laufwerks bzw. Laufwerksschachts */
export type DriveForm = '3.5' | '2.5' | 'm2'

/** Laufwerk (HDD/SSD): wird in einen Schacht eines Server- oder Speichergehäuses gesteckt */
export interface DriveSpec {
  form: DriveForm
  /** Kapazität in TB (dezimal, wie vom Hersteller angegeben) */
  capacityTB: number
  kind: 'HDD' | 'SSD'
  iface: 'SATA' | 'SAS' | 'NVMe'
}

/** Einbaukomponente eines Servergehäuses */
export type PartKind = 'cpu' | 'ram' | 'gpu' | 'nic' | 'hba'

/** Bestückbare Plätze eines Gehäuses (Laufwerksschächte, Sockel, Speicherplätze, Steckkarten) */
export interface ChassisSpec {
  bays35: number
  bays25: number
  m2: number
  cpu: number
  dimm: number
  pcie: number
}

export type RaidLevel = 'none' | 'raid0' | 'raid1' | 'raid5' | 'raid6' | 'raid10'

/** eingebaute Komponente mit Anzahl */
export interface PartEntry { hardwareId: string; qty: number }

export interface HardwareModel {
  id: string
  manufacturer: string
  model: string
  category: Category
  /** Unterkategorie, z. B. "Switch", "PDU", "Patchpanel" */
  type: string
  heightU: number
  widthMm: number
  depthMm: number
  weightKg: number
  /** Typische Leistungsaufnahme in Watt (Planungswert) */
  powerW: number
  /** Wärmeabgabe in BTU/h; wenn nicht gesetzt, aus powerW berechnet */
  heatBtuH?: number
  networkPorts: number
  connectors: string
  color: string
  material: string
  priceEur?: number
  serialNumber?: string
  mountType: MountType
  /** Produktbild als Data-URL oder https-URL */
  imageUrl?: string
  /** Importiertes 3D-Modell (GLB als Data-URL) oder https-Adresse */
  modelUrl?: string
  /** true für vom Benutzer angelegte Komponenten */
  custom?: boolean
  /** Angaben für die Frontansicht im 3D-Modell (optional, sonst aus Typ und Anschlüssen abgeleitet) */
  face?: FaceSpec
  /** Einbaubreite; fehlt der Wert, gilt 19 Zoll */
  mountInch?: MountInch
  /** Auszug: ausziehbarer Fachboden oder Schublade */
  extendable?: 'shelf' | 'drawer'
  /** true, wenn technische Werte geschätzt sind (keine Herstellerangabe gefunden) */
  estimated?: boolean
  /** Kurzbeschreibung der technischen Daten (CPU, RAM, Funk …) */
  specs?: string
  /** Steckmodul (z. B. Raspberry Pi): wird nicht direkt eingebaut, sondern in einen Einschub gesteckt */
  module?: { form: ModuleForm; family: PiFamily }
  /** Zubehör für Steckmodule (HAT, Kühler, Netzteil …): passt zu diesen Baureihen */
  addonFor?: PiFamily[]
  /** Einschub mit Steckplätzen für Module (Pi-Rackmount); families leer = alle der Bauform */
  bay?: { slots: number; form: ModuleForm; families?: PiFamily[] }
  /** Laufwerk: Bauform, Kapazität, Art, Schnittstelle */
  drive?: DriveSpec
  /** Einbaukomponente (CPU, RAM, GPU, Netzwerkkarte, HBA); sizeGB bei RAM */
  part?: { kind: PartKind; sizeGB?: number }
  /** Gehäuse: Schächte und Plätze (fehlt der Wert, wird er aus Typ und Höhe abgeleitet) */
  chassis?: Partial<ChassisSpec>
}

/** Belegung eines Steckplatzes in einem Einschub */
export interface SlotEntry {
  hardwareId: string
  /** Zubehör am Modul (HATs, Kühler …) */
  addons?: string[]
  /** Hostname o. Ä. */
  label?: string
}

/** Details der Frontblende für die 3D-Darstellung */
export interface FaceSpec {
  /** Anzahl Laufwerksschächte vorn */
  bays?: number
  /** 2,5-Zoll (sff) oder 3,5-Zoll (lff) */
  bayFormat?: 'sff' | 'lff'
  /** SFP-/QSFP-Ports (rechts neben den RJ45-Ports) */
  sfp?: number
  /** belegte Schächte (sonst alle als bestückt gezeichnet) */
  bayFilled?: boolean[]
  /** Display vorn (USV, PDU, Firewall) */
  display?: boolean
  /** Einbausatz: Anzahl sichtbarer Gerätefenster und Farbe der eingebauten Geräte */
  kit?: { slots: number; color: string; filled?: boolean[] }
}

export type InventoryStatus = 'planned' | 'ordered' | 'installed' | 'defective' | 'retired'

export const INVENTORY_STATUS_LABELS: Record<InventoryStatus, string> = {
  planned: 'Geplant',
  ordered: 'Bestellt',
  installed: 'Installiert',
  defective: 'Defekt',
  retired: 'Ausgemustert',
}

/** Inventardaten eines konkreten Geräts im Schrank */
export interface InventoryInfo {
  status?: InventoryStatus
  serialNumber?: string
  assetTag?: string
  /** ISO-Datum JJJJ-MM-TT */
  purchaseDate?: string
  /** ISO-Datum JJJJ-MM-TT */
  warrantyUntil?: string
  /** Tatsächlicher Kaufpreis; sonst gilt der Katalogpreis */
  priceEur?: number
  supplier?: string
  notes?: string
}

/** Netzwerkdaten eines Geräts */
export interface NetworkInfo {
  /** IPv4-Adresse, optional mit Präfix, z. B. 10.0.10.5/24 */
  ipAddress?: string
  /** MAC-Adresse im Format aa:bb:cc:dd:ee:ff */
  macAddress?: string
  /** Zugeordnete VLAN-IDs (1–4094) */
  vlans?: number[]
}

export const CABLE_TYPES = {
  cat6a: { label: 'Cat6A (Kupfer)', data: true },
  cat6: { label: 'Cat6 (Kupfer)', data: true },
  cat5e: { label: 'Cat5e (Kupfer)', data: true },
  om4: { label: 'LWL OM4 (Multimode)', data: true },
  os2: { label: 'LWL OS2 (Singlemode)', data: true },
  dac: { label: 'DAC (Twinax)', data: true },
  power: { label: 'Strom (C13/C14)', data: false },
} as const
export type CableType = keyof typeof CABLE_TYPES

/** Übliche Kabelfarben: Hex-Wert und Name */
export const CABLE_COLORS = [
  ['#2f6bff', 'Blau'], ['#e8e8e8', 'Weiß'], ['#f0c419', 'Gelb'], ['#2fbf5f', 'Grün'], ['#e53935', 'Rot'],
  ['#8e44ad', 'Violett'], ['#ff8c1a', 'Orange'], ['#3a3a3a', 'Schwarz'], ['#9aa4b2', 'Grau'], ['#3cc8e0', 'Aqua (OM4)'],
] as const

export const cableColorName = (hex: string) => CABLE_COLORS.find(([h]) => h === hex)?.[1] ?? hex

export interface CableEnd {
  deviceId: string
  /** Portbezeichnung, z. B. "1", "24", "PSU1" */
  port: string
}

export interface Cable {
  id: string
  /** Kabelnummer/Beschriftung, z. B. K-001 */
  number: string
  type: CableType
  /** Hex-Farbe des Kabelmantels */
  color: string
  lengthM?: number
  from: CableEnd
  to: CableEnd
  /** Kabelweg, z. B. "rechte Kabelführung, oben" */
  route?: string
  vlan?: number
  notes?: string
}

export interface PlacedDevice {
  id: string
  hardwareId: string
  /** Unterste belegte Höheneinheit, 1-basiert von unten */
  positionU: number
  label?: string
  inventory?: InventoryInfo
  /** Gemessene Ansaugtemperatur in °C (überschreibt die Schätzung) */
  measuredInletC?: number
  network?: NetworkInfo
  /** Für PDU/USV: an welcher Einspeisung (0 = A, 1 = B, …) sie hängt */
  powerFeed?: number
  /** Ausziehbarer Fachboden/Schublade ist herausgezogen (nur Darstellung) */
  extended?: boolean
  /** Bei Einschüben mit Steckplätzen: eingesteckte Module (Index = Steckplatz) */
  slots?: (SlotEntry | null)[]
  /** Gehäuse bearbeitet: abweichende Schächte/Plätze für dieses Gerät */
  chassis?: Partial<ChassisSpec>
  /** Laufwerke je Schachtart (Index = Schacht) */
  drives?: Partial<Record<DriveForm, (string | null)[]>>
  /** eingebaute Komponenten */
  parts?: PartEntry[]
  /** RAID-Level der Laufwerke in den 3,5"- und 2,5"-Schächten */
  raid?: RaidLevel
  /** belegter Speicher in TB (eingetragen) */
  usedTB?: number
}

/** Platz eines Schranks im Studio */
export type RoomPlacement =
  /** niche: Reihe im Serverraum (0/1) oder 2 = Speicherraum auf der Galerie */
  | { mode: 'slot'; niche: 0 | 1 | 2; index: number }
  | { mode: 'free'; x: number; z: number; rotDeg: number }

/** Eintrag im Änderungsprotokoll eines Schranks */
export interface ChangeEntry {
  id: string
  /** Datum im Format JJJJ-MM-TT */
  date: string
  author: string
  text: string
}

/** Dokumentationsangaben eines Schranks */
export interface RackDocs {
  /** Verantwortliche Person oder Abteilung */
  owner?: string
  notes?: string
  changelog?: ChangeEntry[]
}

/** Messwert eines Schranks (manuell erfasst oder importiert) */
export interface Reading {
  id: string
  /** Zeitpunkt als ISO-Datum mit Uhrzeit */
  at: string
  /** Zuluft-/Ansaugtemperatur vorn in °C */
  inletC?: number
  /** Ablufttemperatur hinten in °C */
  outletC?: number
  /** Relative Luftfeuchte in % */
  humidityPct?: number
  /** Gemessene Gesamtleistung in W */
  powerW?: number
  /** Herkunft: manuell, CSV-Import oder Beispielwerte der Demo */
  source?: 'manual' | 'import' | 'demo'
}

export interface Rack {
  id: string
  name: string
  location: string
  config: RackConfig
  power: PowerConfig
  /** Optional, damit ältere Daten ohne Kühlungsangaben gültig bleiben */
  cooling?: CoolingConfig
  devices: PlacedDevice[]
  /** Kabelverbindungen innerhalb des Schranks (optional für ältere Daten) */
  cables?: Cable[]
  /** Dokumentation (optional für ältere Daten) */
  docs?: RackDocs
  /** Messwerte für das Monitoring (optional für ältere Daten) */
  readings?: Reading[]
  /** Standort im Studio ("Im Raum"): Stellplatz in einer Wandnische oder frei im Raum (Meter, Drehung in Grad) */
  placement?: RoomPlacement
  createdAt: string
  updatedAt: string
}

export const CATEGORY_LABELS: Record<Category, string> = {
  server: 'Server',
  network: 'Netzwerk',
  patch: 'Patchmanagement',
  power: 'Strom',
  storage: 'Speicher',
  cooling: 'Kühlung',
  security: 'Sicherheit',
  audio: 'Audio & Medientechnik',
  accessory: 'Zubehör',
}

export const MOUNT_LABELS: Record<MountType, string> = {
  rails: 'Gleitschienen',
  ears: 'Rackwinkel (direkt)',
  shelf: 'Fachboden',
  zeroU: '0U seitlich',
  module: 'Steckmodul / Zubehör (in Einschub)',
}

export const DOOR_LABELS: Record<DoorType, string> = {
  glass: 'Glastür',
  perforated: 'Perforiert',
  none: 'Offen',
}

export const BASE_LABELS: Record<BaseType, string> = {
  feet: 'Standfüße',
  castors: 'Rollen',
  plinth: 'Sockel',
}

/** 1 Höheneinheit = 1,75 Zoll = 44,45 mm */
export const U_MM = 44.45
/** 1 Watt ≈ 3,412 BTU/h */
export const W_TO_BTU = 3.412
