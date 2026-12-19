import { create } from 'zustand'

interface PersistHealth {
  /** Letzter Speicherfehler als verständlicher Satz, null = alles gespeichert */
  error: string | null
  set: (error: string | null) => void
}

/** Zustand des lokalen Speichers (nicht selbst gespeichert). */
export const usePersistHealth = create<PersistHealth>()((set) => ({
  error: null,
  set: (error) => set({ error }),
}))

/** Speicherfehler in einen Satz für die Oberfläche übersetzen. */
export function describeStorageError(e: unknown): string {
  const name = e instanceof Error ? e.name : ''
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || /quota/i.test(String(e))) {
    return 'Der lokale Speicher ist voll (z. B. durch große Produktbilder oder 3D-Modelle).'
  }
  if (name === 'SecurityError') return 'Der Browser erlaubt hier keinen lokalen Speicher (privates Fenster?).'
  return 'Der lokale Speicher hat einen Fehler gemeldet.'
}

/**
 * Speicher, der Schreibfehler nicht still verschluckt und nicht abstürzt:
 * schlägt setItem fehl, bleibt der Stand im Speicher erhalten und die App zeigt eine Warnung.
 */
export function guardedStorage(base: Storage, report: (error: string | null) => void = (e) => usePersistHealth.getState().set(e)): Storage {
  return {
    get length() { return base.length },
    clear: () => base.clear(),
    key: (i) => base.key(i),
    removeItem: (k) => base.removeItem(k),
    getItem: (k) => {
      try { return base.getItem(k) } catch (e) { report(describeStorageError(e)); return null }
    },
    setItem: (k, v) => {
      try {
        base.setItem(k, v)
        report(null)
      } catch (e) {
        report(describeStorageError(e))
      }
    },
  }
}
