import type { Category } from './types'
import { CATEGORY_LABELS } from './types'

/** Zustand eines eingelagerten Geräts */
export type StorageCondition = 'neu' | 'gut' | 'gebraucht' | 'defekt'
export const CONDITION_LABELS: Record<StorageCondition, string> = {
  neu: 'Neu / originalverpackt',
  gut: 'Gut',
  gebraucht: 'Gebraucht',
  defekt: 'Defekt / Ersatzteil',
}

/** Gerät oder Zubehör, das nicht im Schrank verbaut ist, sondern im Lager (Sideboard) liegt */
export interface StorageItem {
  id: string
  name: string
  category: Category | 'kabel' | 'sonstiges'
  manufacturer?: string
  model?: string
  quantity: number
  /** Fach im Sideboard, z. B. "Oben links" */
  location?: string
  serial?: string
  condition: StorageCondition
  notes?: string
  /** ISO-Datum der Einlagerung */
  addedAt: string
}

export const STORAGE_CATEGORY_LABELS: Record<StorageItem['category'], string> = {
  ...CATEGORY_LABELS,
  kabel: 'Kabel & Adapter',
  sonstiges: 'Sonstiges',
}

/** Fächer des Sideboards (3 Elemente × 2 Ebenen) */
export const SIDEBOARD_COMPARTMENTS = [
  'Oben links', 'Oben Mitte', 'Oben rechts',
  'Unten links', 'Unten Mitte', 'Unten rechts',
] as const

/** Prüft einen Lagereintrag; gibt eine Fehlermeldung oder null zurück */
export function validateStorageItem(item: Partial<StorageItem>): string | null {
  if (!item.name || !item.name.trim()) return 'Bitte eine Bezeichnung angeben.'
  if (item.name.length > 120) return 'Die Bezeichnung ist zu lang (max. 120 Zeichen).'
  if (!item.category || !(item.category in STORAGE_CATEGORY_LABELS)) return 'Bitte eine Kategorie wählen.'
  if (!Number.isInteger(item.quantity) || (item.quantity as number) < 1 || (item.quantity as number) > 9999) {
    return 'Die Anzahl muss eine ganze Zahl zwischen 1 und 9999 sein.'
  }
  if (!item.condition || !(item.condition in CONDITION_LABELS)) return 'Bitte einen Zustand wählen.'
  if (!item.addedAt || !/^\d{4}-\d{2}-\d{2}$/.test(item.addedAt)) return 'Das Einlagerungsdatum ist ungültig.'
  return null
}

/** Summen fürs Lager: Positionen, Stückzahl und Anzahl je Fach */
export function storageSummary(items: StorageItem[]): { positions: number; pieces: number; byLocation: Record<string, number> } {
  const byLocation: Record<string, number> = {}
  let pieces = 0
  for (const it of items) {
    pieces += it.quantity
    const loc = it.location?.trim() || 'Ohne Fach'
    byLocation[loc] = (byLocation[loc] ?? 0) + it.quantity
  }
  return { positions: items.length, pieces, byLocation }
}

/** Volltextfilter über Bezeichnung, Hersteller, Modell, Seriennummer, Fach und Notiz */
export function filterStorage(items: StorageItem[], query: string): StorageItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  return items.filter((it) =>
    [it.name, it.manufacturer, it.model, it.serial, it.location, it.notes, STORAGE_CATEGORY_LABELS[it.category]]
      .some((v) => v?.toLowerCase().includes(q)),
  )
}

export function isStorageItemLike(v: unknown): v is StorageItem {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string' && validateStorageItem(o as Partial<StorageItem>) === null
}
