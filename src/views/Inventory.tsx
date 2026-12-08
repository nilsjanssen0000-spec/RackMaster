import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import type { InventoryRow, WarrantyState } from '../domain/inventory'
import { duplicateAssetTag, inventoryRows, isValidIsoDate } from '../domain/inventory'
import type { InventoryInfo, InventoryStatus } from '../domain/types'
import { CATEGORY_LABELS, INVENTORY_STATUS_LABELS } from '../domain/types'
import { fmtEur } from '../lib/format'
import { navigate } from '../lib/router'
import { useHardwareLookup, useRackStore } from '../store/useRackStore'

const WARRANTY_TEXT: Record<WarrantyState, string> = {
  none: '–',
  ok: 'gültig',
  expiring: 'läuft bald ab',
  expired: 'abgelaufen',
}

const fmtDate = (v?: string) => (v ? new Date(`${v}T00:00:00`).toLocaleDateString('de-DE') : '–')

export function Inventory() {
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const selectDevice = useRackStore((s) => s.selectDevice)
  const { lookup } = useHardwareLookup()
  const [query, setQuery] = useState('')
  const [rackId, setRackId] = useState('all')
  const [status, setStatus] = useState<InventoryStatus | 'all'>('all')
  const [warrantyOnly, setWarrantyOnly] = useState(false)
  const [editing, setEditing] = useState<InventoryRow | null>(null)

  const all = useMemo(() => inventoryRows(racks, lookup), [racks, lookup])
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter((r) => {
      if (rackId !== 'all' && r.rack.id !== rackId) return false
      if (status !== 'all' && r.status !== status) return false
      if (warrantyOnly && r.warranty !== 'expiring' && r.warranty !== 'expired') return false
      if (!q) return true
      const inv = r.device.inventory
      return [r.name, r.hw?.manufacturer, r.hw?.model, inv?.serialNumber, inv?.assetTag, inv?.supplier]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q))
    })
  }, [all, query, rackId, status, warrantyOnly])

  const total = rows.reduce((a, r) => a + (r.priceEur ?? 0), 0)
  const warnCount = all.filter((r) => r.warranty === 'expiring' || r.warranty === 'expired').length
  const missingSerial = all.filter((r) => !r.device.inventory?.serialNumber).length

  return (
    <section className="page">
      <header className="page-head">
        <h1>Inventory</h1>
        <p className="muted">Hardwareinventar aller Schränke. Hostname und Position pflegst du im Rack Designer, Inventardaten hier.</p>
      </header>

      <div className="kpis">
        <div className="kpi"><span>Geräte</span><b>{all.length}</b></div>
        <div className="kpi"><span>Inventarwert (Auswahl)</span><b>{fmtEur(total)}</b></div>
        <div className="kpi"><span>Garantie prüfen</span><b className={warnCount ? 'pw-warn' : ''}>{warnCount}</b><small>abgelaufen oder ≤ 90 Tage</small></div>
        <div className="kpi"><span>Ohne Seriennummer</span><b>{missingSerial}</b></div>
      </div>

      <div className="filters">
        <input type="search" placeholder="Name, Seriennr., Inventarnr. suchen…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Suchen" />
        <select value={rackId} onChange={(e) => setRackId(e.target.value)} aria-label="Schrank">
          <option value="all">Alle Schränke</option>
          {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as InventoryStatus | 'all')} aria-label="Status">
          <option value="all">Alle Status</option>
          {Object.entries(INVENTORY_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="check-row"><input type="checkbox" checked={warrantyOnly} onChange={(e) => setWarrantyOnly(e.target.checked)} /> nur Garantie prüfen</label>
        <span className="muted">{rows.length} Einträge</span>
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Gerät</th><th>Schrank</th><th className="num">HE</th><th>Status</th><th>Seriennummer</th><th>Inventarnr.</th>
              <th>Kauf</th><th>Garantie bis</th><th className="num">Preis</th><th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const inv = r.device.inventory ?? {}
              return (
                <tr key={r.device.id}>
                  <td>
                    <div className="hw-cell">
                      <span className={`cat-dot cat-${r.hw?.category ?? 'accessory'}`} aria-hidden="true" />
                      <div>
                        <strong>{r.name}</strong>
                        <div className="muted small">{r.hw ? `${r.device.label ? `${r.hw.manufacturer} ${r.hw.model} · ` : ''}${CATEGORY_LABELS[r.hw.category]}` : 'Komponente gelöscht'}</div>
                      </div>
                    </div>
                  </td>
                  <td>{r.rack.name}</td>
                  <td className="num">U{r.device.positionU}</td>
                  <td><span className={`pill status-${r.status}`}>{INVENTORY_STATUS_LABELS[r.status]}</span></td>
                  <td>{inv.serialNumber ?? <span className="muted">–</span>}</td>
                  <td>{inv.assetTag ?? <span className="muted">–</span>}</td>
                  <td>{fmtDate(inv.purchaseDate)}</td>
                  <td>
                    {fmtDate(inv.warrantyUntil)}
                    {r.warranty !== 'none' && r.warranty !== 'ok' && (
                      <span className={`pill ${r.warranty === 'expired' ? 'error' : 'warn'}`} style={{ marginLeft: 6 }}>{WARRANTY_TEXT[r.warranty]}</span>
                    )}
                  </td>
                  <td className="num">{r.priceEur != null ? fmtEur(r.priceEur) : '–'}</td>
                  <td className="actions">
                    <button type="button" className="icon-btn" title="Inventardaten bearbeiten" aria-label={`Inventardaten von ${r.name} bearbeiten`} onClick={() => setEditing(r)}><Icon name="edit" /></button>
                    <button type="button" className="icon-btn" title="Im Rack Designer zeigen" aria-label={`${r.name} im Rack Designer zeigen`} onClick={() => { setActive(r.rack.id); selectDevice(r.device.id); navigate('designer') }}><Icon name="designer" /></button>
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && <tr><td colSpan={10} className="muted">Keine Geräte gefunden.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && <InventoryForm row={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function InventoryForm({ row, onClose }: { row: InventoryRow; onClose: () => void }) {
  const racks = useRackStore((s) => s.racks)
  const update = useRackStore((s) => s.updateInventory)
  const [inv, setInv] = useState<InventoryInfo>({ status: row.status, ...row.device.inventory })
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof InventoryInfo>(k: K, v: InventoryInfo[K]) => setInv((p) => ({ ...p, [k]: v }))

  const submit = () => {
    if (!isValidIsoDate(inv.purchaseDate ?? '') || !isValidIsoDate(inv.warrantyUntil ?? '')) return setError('Ungültiges Datum.')
    if (inv.purchaseDate && inv.warrantyUntil && inv.warrantyUntil < inv.purchaseDate) return setError('Garantieende liegt vor dem Kaufdatum.')
    if (inv.priceEur != null && (!Number.isFinite(inv.priceEur) || inv.priceEur < 0)) return setError('Preis muss eine Zahl ≥ 0 sein.')
    if (inv.assetTag && duplicateAssetTag(racks, inv.assetTag, row.device.id)) return setError(`Inventarnummer „${inv.assetTag}“ ist bereits vergeben.`)
    update(row.rack.id, row.device.id, {
      ...inv,
      serialNumber: inv.serialNumber?.trim(),
      assetTag: inv.assetTag?.trim(),
      supplier: inv.supplier?.trim(),
      notes: inv.notes?.trim(),
    })
    onClose()
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form className="modal" role="dialog" aria-modal="true" aria-label="Inventardaten bearbeiten" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <h2>Inventardaten: {row.name}</h2>
        <p className="muted" style={{ marginTop: -8 }}>{row.rack.name} · U{row.device.positionU}</p>
        <div className="form-grid">
          <label className="field"><span>Status</span>
            <select value={inv.status ?? 'installed'} onChange={(e) => set('status', e.target.value as InventoryStatus)}>
              {Object.entries(INVENTORY_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field"><span>Seriennummer</span><input value={inv.serialNumber ?? ''} onChange={(e) => set('serialNumber', e.target.value)} /></label>
          <label className="field"><span>Inventarnummer</span><input value={inv.assetTag ?? ''} onChange={(e) => set('assetTag', e.target.value)} /></label>
          <label className="field"><span>Kaufdatum</span><input type="date" value={inv.purchaseDate ?? ''} onChange={(e) => set('purchaseDate', e.target.value || undefined)} /></label>
          <label className="field"><span>Garantie bis</span><input type="date" value={inv.warrantyUntil ?? ''} onChange={(e) => set('warrantyUntil', e.target.value || undefined)} /></label>
          <label className="field"><span>Kaufpreis (€)</span><input type="number" min={0} step={0.01} placeholder={row.hw?.priceEur != null ? `Katalog: ${row.hw.priceEur}` : ''} value={inv.priceEur ?? ''} onChange={(e) => set('priceEur', e.target.value === '' ? undefined : Number(e.target.value))} /></label>
          <label className="field"><span>Lieferant</span><input value={inv.supplier ?? ''} onChange={(e) => set('supplier', e.target.value)} /></label>
          <label className="field wide"><span>Notizen</span><input value={inv.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="row gap end">
          <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
          <button type="submit" className="btn primary">Speichern</button>
        </div>
      </form>
    </div>
  )
}
