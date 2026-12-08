/**
 * Zentrales Datenmodell von RackMaster.
 * Alle Maße in Millimetern, Leistung in Watt, Gewicht in Kilogramm.
 */

export const RACK_HEIGHTS_U = [6, 9, 12, 18, 24, 27, 36, 42, 45, 47] as const
export type RackHeightU = (typeof RACK_HEIGHTS_U)[number]

export const RACK_WIDTHS_MM = [600, 800] as const
export type RackWidthMm = (typeof RACK_WIDTHS_MM)[number]

export const RACK_DEPTHS_MM = [600, 800, 1000, 1200] as const
export type RackDepthMm = (typeof RACK_DEPTHS_MM)[number]

export type Mounting = 'floor' | 'wall'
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
}

export interface CoolingConfig {
  /** Zulufttemperatur im Kaltgang in °C */
  inletTempC: number
  /** Verfügbare Kühlleistung für diesen Schrank in Watt (0 = unbekannt) */
  coolingCapacityW: number
  /** Kalt-/Warmgang-Einhausung vorhanden (weniger Rückströmung) */
  containment: boolean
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
}

export type Category =
  | 'server'
  | 'network'
  | 'patch'
  | 'power'
  | 'storage'
  | 'cooling'
  | 'security'
  | 'accessory'

export type MountType = 'rails' | 'ears' | 'shelf' | 'zeroU'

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
  /** Verweis auf ein 3D-Modell (Import folgt in einer späteren Version) */
  modelUrl?: string
  /** true für vom Benutzer angelegte Komponenten */
  custom?: boolean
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

export interface PlacedDevice {
  id: string
  hardwareId: string
  /** Unterste belegte Höheneinheit, 1-basiert von unten */
  positionU: number
  label?: string
  inventory?: InventoryInfo
  /** Gemessene Ansaugtemperatur in °C (überschreibt die Schätzung) */
  measuredInletC?: number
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
  accessory: 'Zubehör',
}

export const MOUNT_LABELS: Record<MountType, string> = {
  rails: 'Gleitschienen',
  ears: 'Rackwinkel (direkt)',
  shelf: 'Fachboden',
  zeroU: '0U seitlich',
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
