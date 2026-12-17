import { describe, expect, it } from 'vitest'
import { describeStorageError, guardedStorage } from './persistHealth'

function fakeStorage(fail: Error | null): Storage {
  const m = new Map<string, string>()
  return {
    get length() { return m.size },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k) },
    setItem: (k, v) => { if (fail) throw fail; m.set(k, v) },
  }
}

describe('guardedStorage', () => {
  it('meldet vollen Speicher statt abzustürzen', () => {
    const quota = new Error('quota'); quota.name = 'QuotaExceededError'
    const reports: (string | null)[] = []
    const s = guardedStorage(fakeStorage(quota), (e) => reports.push(e))
    expect(() => s.setItem('a', 'b')).not.toThrow()
    expect(reports[0]).toMatch(/voll/)
  })
  it('setzt die Warnung nach erfolgreichem Speichern zurück', () => {
    const reports: (string | null)[] = []
    const s = guardedStorage(fakeStorage(null), (e) => reports.push(e))
    s.setItem('a', 'b')
    expect(reports).toEqual([null])
    expect(s.getItem('a')).toBe('b')
  })
  it('übersetzt unbekannte Fehler allgemein', () => {
    expect(describeStorageError(new Error('x'))).toMatch(/Fehler/)
  })
})
