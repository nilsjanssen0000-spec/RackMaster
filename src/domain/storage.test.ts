import { describe, expect, it } from 'vitest'
import type { StorageItem } from './storage'
import { filterStorage, isStorageItemLike, storageSummary, validateStorageItem } from './storage'

const base: StorageItem = { id: 'a', name: 'Raspberry Pi 5', category: 'server', quantity: 2, condition: 'neu', addedAt: '2026-12-10', location: 'Oben links' }

describe('Lager-Inventar', () => {
  it('prüft Pflichtfelder und Anzahl', () => {
    expect(validateStorageItem(base)).toBeNull()
    expect(validateStorageItem({ ...base, name: ' ' })).not.toBeNull()
    expect(validateStorageItem({ ...base, quantity: 0 })).not.toBeNull()
    expect(validateStorageItem({ ...base, quantity: 1.5 })).not.toBeNull()
    expect(validateStorageItem({ ...base, category: 'xyz' as never })).not.toBeNull()
    expect(validateStorageItem({ ...base, addedAt: '10.12.2026' })).not.toBeNull()
  })
  it('summiert Stückzahlen je Fach', () => {
    const s = storageSummary([base, { ...base, id: 'b', quantity: 3, location: '' }])
    expect(s).toEqual({ positions: 2, pieces: 5, byLocation: { 'Oben links': 2, 'Ohne Fach': 3 } })
  })
  it('filtert über mehrere Felder', () => {
    const items = [base, { ...base, id: 'b', name: 'Patchkabel', category: 'kabel' as const, notes: 'Cat6a 0,5 m' }]
    expect(filterStorage(items, 'cat6a').map((i) => i.id)).toEqual(['b'])
    expect(filterStorage(items, 'kabel').map((i) => i.id)).toEqual(['b'])
    expect(filterStorage(items, '').length).toBe(2)
  })
  it('erkennt gültige Einträge aus Sicherungen', () => {
    expect(isStorageItemLike(base)).toBe(true)
    expect(isStorageItemLike({ name: 'x' })).toBe(false)
  })
})
