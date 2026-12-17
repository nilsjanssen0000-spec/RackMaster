import { useEffect, useMemo, useState } from 'react'
import type { StorageCondition, StorageItem } from '../domain/storage'
import { CONDITION_LABELS, SIDEBOARD_COMPARTMENTS, STORAGE_CATEGORY_LABELS, filterStorage, storageSummary } from '../domain/storage'
import { useRackStore } from '../store/useRackStore'
import { Icon } from './Icon'
import { confirmAction } from '../store/useConfirm'

const today = () => new Date().toISOString().slice(0, 10)
const blank = (): StorageItem => ({ id: '', name: '', category: 'network', quantity: 1, condition: 'gut', addedAt: today(), location: SIDEBOARD_COMPARTMENTS[0] })

/**
 * Lager-Inventar im Sideboard: Geräte und Zubehör, die man besitzt, aber gerade nicht im Schrank
 * verbaut sind. Liste mit Suche und Fachfilter, Formular zum Anlegen und Bearbeiten.
 */
export function StorageDialog({ onClose }: { onClose: () => void }) {
  const items = useRackStore((s) => s.storage)
  const saveItem = useRackStore((s) => s.saveStorageItem)
  const removeItem = useRackStore((s) => s.removeStorageItem)
  const [query, setQuery] = useState('')
  const [fach, setFach] = useState<string>('')
  const [draft, setDraft] = useState<StorageItem | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (draft) setDraft(null); else onClose() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [draft, onClose])

  const summary = useMemo(() => storageSummary(items), [items])
  const shown = useMemo(() => {
    const list = filterStorage(items, query).filter((it) => !fach || (it.location?.trim() || 'Ohne Fach') === fach)
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  }, [items, query, fach])
  const fächer = useMemo(() => {
    const all = new Set<string>([...SIDEBOARD_COMPARTMENTS, ...Object.keys(summary.byLocation)])
    return [...all]
  }, [summary])

  const set = <K extends keyof StorageItem>(k: K, v: StorageItem[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d))
  const submit = () => {
    if (!draft) return
    const r = saveItem(draft)
    if (!r.ok) return setError(r.reason)
    setError(null)
    setDraft(null)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal storage-modal" role="dialog" aria-modal="true" aria-label="Lager-Inventar">
        <div className="row between">
          <div>
            <h2>Lager-Inventar · Sideboard</h2>
            <p className="muted small">Technik und Zubehör, das du besitzt, aber gerade nicht im Schrank verbaut hast.</p>
          </div>
          <button type="button" className="icon-btn" aria-label="Schließen" title="Schließen (Esc)" onClick={onClose}>✕</button>
        </div>

        <div className="storage-stats">
          <div><b>{summary.positions}</b><span>Positionen</span></div>
          <div><b>{summary.pieces}</b><span>Stück gesamt</span></div>
          <div><b>{Object.keys(summary.byLocation).length}</b><span>belegte Fächer</span></div>
        </div>

        {draft ? (
          <form className="storage-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <h3>{draft.id ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h3>
            <div className="form-grid">
              <label className="field wide"><span>Bezeichnung *</span><input required autoFocus maxLength={120} value={draft.name} placeholder="z. B. UniFi Switch Lite 8 PoE (Reserve)" onChange={(e) => set('name', e.target.value)} /></label>
              <label className="field"><span>Kategorie</span>
                <select value={draft.category} onChange={(e) => set('category', e.target.value as StorageItem['category'])}>
                  {Object.entries(STORAGE_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field"><span>Hersteller</span><input value={draft.manufacturer ?? ''} onChange={(e) => set('manufacturer', e.target.value || undefined)} /></label>
              <label className="field"><span>Modell</span><input value={draft.model ?? ''} onChange={(e) => set('model', e.target.value || undefined)} /></label>
              <label className="field"><span>Anzahl *</span><input type="number" min={1} max={9999} step={1} required value={Number.isNaN(draft.quantity) ? '' : draft.quantity} onChange={(e) => set('quantity', e.target.valueAsNumber)} /></label>
              <label className="field"><span>Fach</span>
                <input list="storage-faecher" value={draft.location ?? ''} onChange={(e) => set('location', e.target.value || undefined)} />
                <datalist id="storage-faecher">{fächer.filter((f) => f !== 'Ohne Fach').map((f) => <option key={f} value={f} />)}</datalist>
              </label>
              <label className="field"><span>Zustand</span>
                <select value={draft.condition} onChange={(e) => set('condition', e.target.value as StorageCondition)}>
                  {Object.entries(CONDITION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field"><span>Eingelagert am</span><input type="date" required value={draft.addedAt} onChange={(e) => set('addedAt', e.target.value)} /></label>
              <label className="field"><span>Seriennummer</span><input value={draft.serial ?? ''} onChange={(e) => set('serial', e.target.value || undefined)} /></label>
              <label className="field wide"><span>Notiz</span><input value={draft.notes ?? ''} placeholder="z. B. Netzteil fehlt, für Umbau im Frühjahr" onChange={(e) => set('notes', e.target.value || undefined)} /></label>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="row gap end">
              <button type="button" className="btn" onClick={() => { setDraft(null); setError(null) }}>Abbrechen</button>
              <button type="submit" className="btn primary">Speichern</button>
            </div>
          </form>
        ) : (
          <>
            <div className="row gap storage-toolbar">
              <input type="search" placeholder="Suchen: Name, Hersteller, Seriennummer, Notiz …" aria-label="Lager durchsuchen" value={query} onChange={(e) => setQuery(e.target.value)} />
              <select aria-label="Fach filtern" value={fach} onChange={(e) => setFach(e.target.value)}>
                <option value="">Alle Fächer</option>
                {fächer.map((f) => <option key={f} value={f}>{f}{summary.byLocation[f] ? ` (${summary.byLocation[f]})` : ''}</option>)}
              </select>
              <button type="button" className="btn primary" onClick={() => { setError(null); setDraft(blank()) }}><Icon name="plus" size={16} /> Gerät einlagern</button>
            </div>
            {items.length === 0 ? (
              <div className="empty muted">Noch nichts eingelagert. Trag hier Geräte ein, die du hast, aber gerade nicht nutzt.</div>
            ) : shown.length === 0 ? (
              <div className="empty muted">Keine Treffer.</div>
            ) : (
              <div className="table-wrap">
                <table className="table compact">
                  <thead><tr><th>Bezeichnung</th><th>Kategorie</th><th>Hersteller / Modell</th><th className="num">Anzahl</th><th>Fach</th><th>Zustand</th><th>Seit</th><th /></tr></thead>
                  <tbody>
                    {shown.map((it) => (
                      <tr key={it.id}>
                        <td title={it.notes}>{it.name}{it.serial && <span className="tiny muted">SN {it.serial}</span>}</td>
                        <td>{STORAGE_CATEGORY_LABELS[it.category]}</td>
                        <td>{[it.manufacturer, it.model].filter(Boolean).join(' ') || '–'}</td>
                        <td className="num">{it.quantity}</td>
                        <td>{it.location || '–'}</td>
                        <td>{CONDITION_LABELS[it.condition]}</td>
                        <td>{new Date(it.addedAt).toLocaleDateString('de-DE')}</td>
                        <td className="actions">
                          <button type="button" className="icon-btn" title="Bearbeiten" aria-label={`${it.name} bearbeiten`} onClick={() => { setError(null); setDraft(it) }}><Icon name="edit" /></button>
                          <button type="button" className="icon-btn danger" title="Entfernen" aria-label={`${it.name} entfernen`} onClick={async () => { if (await confirmAction({ title: `„${it.name}“ aus dem Lager entfernen?`, confirmLabel: 'Entfernen', danger: true })) removeItem(it.id) }}><Icon name="trash" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
