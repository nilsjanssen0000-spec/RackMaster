import type { FormEvent } from 'react'
import { useMemo, useState } from 'react'
import { ReportTable } from '../components/ReportTable'
import { computeCooling } from '../domain/cooling'
import { inventoryRows, isValidIsoDate } from '../domain/inventory'
import type { HardwareLookup } from '../domain/rackLogic'
import { computePower, computeStats, deviceName, occupancy, validateRack } from '../domain/rackLogic'
import { bomReport, cableReport, inventoryReport, ipReport, powerReport } from '../domain/reports'
import type { Category, Rack } from '../domain/types'
import { BASE_LABELS, CATEGORY_LABELS, DOOR_LABELS } from '../domain/types'
import { fmt1 } from '../lib/format'
import { currentUser, useHardwareLookup, useRackStore } from '../store/useRackStore'
import { confirmAction } from '../store/useConfirm'

type SectionId = 'overview' | 'elevation' | 'bom' | 'power' | 'cooling' | 'network' | 'cables' | 'inventory' | 'notes' | 'changelog'

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'overview', label: 'Schrankdaten' },
  { id: 'elevation', label: 'Belegungsplan' },
  { id: 'bom', label: 'Stückliste' },
  { id: 'power', label: 'Stromversorgung' },
  { id: 'cooling', label: 'Kühlung' },
  { id: 'network', label: 'Netzwerk (IP-Liste)' },
  { id: 'cables', label: 'Kabelliste' },
  { id: 'inventory', label: 'Inventar' },
  { id: 'notes', label: 'Hinweise' },
  { id: 'changelog', label: 'Änderungsprotokoll' },
]

const CATEGORY_COLORS: Record<Category, string> = {
  server: '#4f7cff', network: '#34c37a', patch: '#9aa4b2', power: '#f0b43c',
  storage: '#8a5cff', cooling: '#3cc8e0', security: '#ff8c1a', audio: '#e05fa8', accessory: '#c4cad4',
}

const today = () => new Date().toISOString().slice(0, 10)
const de = (iso: string) => (isValidIsoDate(iso) ? new Date(`${iso}T00:00:00`).toLocaleDateString('de-DE') : iso)

export function Documentation() {
  const racks = useRackStore((s) => s.racks)
  const activeRackId = useRackStore((s) => s.activeRackId)
  const setActive = useRackStore((s) => s.setActiveRack)
  const updateDocs = useRackStore((s) => s.updateDocs)
  const addChange = useRackStore((s) => s.addChange)
  const removeChange = useRackStore((s) => s.removeChange)
  const { lookup } = useHardwareLookup()
  const rack = racks.find((r) => r.id === activeRackId) ?? racks[0]
  const [enabled, setEnabled] = useState<Set<SectionId>>(() => new Set(SECTIONS.map((s) => s.id)))
  const me = useRackStore(currentUser)
  const companyName = useRackStore((s) => s.companyName)
  const [entry, setEntry] = useState(() => ({ date: today(), author: me?.name ?? '', text: '' }))
  const [error, setError] = useState<string | null>(null)
  const [createdAt] = useState(() => new Date().toLocaleDateString('de-DE'))

  if (!rack) return <section className="page"><div className="card empty">Kein Schrank vorhanden.</div></section>

  const toggle = (id: SectionId) => setEnabled((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const submitChange = (e: FormEvent) => {
    e.preventDefault()
    const r = addChange(rack.id, entry)
    if (!r.ok) return setError(r.reason)
    setError(null)
    setEntry({ ...entry, text: '' })
  }

  return (
    <section className="page">
      <header className="page-head row no-print">
        <div>
          <h1>Documentation</h1>
          <p className="muted">Technische Schrankdokumentation aus allen Modulen, mit Hinweisen und Änderungsprotokoll. Drucken oder als PDF speichern.</p>
        </div>
        <div className="row gap">
          <label className="field inline">
            <span>Schrank</span>
            <select value={rack.id} onChange={(e) => setActive(e.target.value)}>
              {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <button type="button" className="btn primary" onClick={() => window.print()}>Drucken / PDF</button>
        </div>
      </header>

      <div className="doc-grid">
        <aside className="doc-side no-print">
          <div className="card">
            <h2>Inhalt</h2>
            <div className="doc-checks">
              {SECTIONS.map((s) => (
                <label key={s.id} className="check"><input type="checkbox" checked={enabled.has(s.id)} onChange={() => toggle(s.id)} /> {s.label}</label>
              ))}
            </div>
          </div>
          <div className="card">
            <h2>Angaben</h2>
            <label className="field"><span>Verantwortlich</span>
              <input value={rack.docs?.owner ?? ''} placeholder="Person oder Abteilung" onChange={(e) => updateDocs(rack.id, { owner: e.target.value })} />
            </label>
            <label className="field"><span>Hinweise</span>
              <textarea rows={5} value={rack.docs?.notes ?? ''} placeholder="Zugang, Besonderheiten, Wartung…" onChange={(e) => updateDocs(rack.id, { notes: e.target.value })} />
            </label>
          </div>
          <form className="card" onSubmit={submitChange}>
            <h2>Änderung eintragen</h2>
            <div className="row gap">
              <label className="field"><span>Datum</span><input type="date" required value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} /></label>
              <label className="field"><span>Von</span><input value={entry.author} placeholder="Name" onChange={(e) => setEntry({ ...entry, author: e.target.value })} /></label>
            </div>
            <label className="field"><span>Was wurde geändert?</span><textarea rows={3} required value={entry.text} onChange={(e) => setEntry({ ...entry, text: e.target.value })} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="row end"><button type="submit" className="btn primary">Eintragen</button></div>
          </form>
        </aside>

        <DocPaper rack={rack} lookup={lookup} enabled={enabled} createdAt={createdAt} company={companyName} author={me?.name} onRemoveChange={async (id) => { if (await confirmAction({ title: 'Eintrag aus dem Änderungsprotokoll löschen?', confirmLabel: 'Löschen', danger: true })) removeChange(rack.id, id) }} />
      </div>
    </section>
  )
}

function DocPaper({ rack, lookup, enabled, createdAt, company, author, onRemoveChange }: {
  rack: Rack; lookup: HardwareLookup; enabled: Set<SectionId>; createdAt: string; company: string; author?: string; onRemoveChange: (id: string) => void
}) {
  const stats = useMemo(() => computeStats(rack, lookup), [rack, lookup])
  const power = useMemo(() => computePower(rack, lookup), [rack, lookup])
  const cooling = useMemo(() => computeCooling(rack, lookup), [rack, lookup])
  const warnings = useMemo(() => validateRack(rack, lookup), [rack, lookup])
  const c = rack.config
  const changelog = rack.docs?.changelog ?? []
  const order = SECTIONS.filter((x) => enabled.has(x.id)).map((x) => x.id)
  const h = (id: SectionId) => <h2 className="doc-h">{order.indexOf(id) + 1}. {SECTIONS.find((x) => x.id === id)!.label}</h2>

  return (
    <article className="doc-paper" aria-label="Dokumentvorschau">
      <header className="doc-cover">
        <div className="doc-kicker">Schrankdokumentation{company.trim() ? ` · ${company.trim()}` : ''}</div>
        <h1>{rack.name}</h1>
        <dl className="doc-meta">
          <div><dt>Standort</dt><dd>{rack.location || '–'}</dd></div>
          <div><dt>Verantwortlich</dt><dd>{rack.docs?.owner || '–'}</dd></div>
          <div><dt>Stand</dt><dd>{createdAt}</dd></div>
          <div><dt>Letzte Änderung</dt><dd>{changelog[0] ? de(changelog[0].date) : '–'}</dd></div>
        </dl>
      </header>

      {enabled.has('overview') && (
        <section className="doc-section">
          {h('overview')}
          <dl className="doc-facts">
            <div><dt>Höhe</dt><dd>{c.heightU} HE</dd></div>
            <div><dt>Breite × Tiefe</dt><dd>{c.widthMm} × {c.depthMm} mm</dd></div>
            <div><dt>Montage</dt><dd>{c.mounting === 'wall' ? 'Wandmontage' : 'Standschrank'}, {BASE_LABELS[c.base]}</dd></div>
            <div><dt>Türen vorn / hinten</dt><dd>{DOOR_LABELS[c.frontDoor]} / {DOOR_LABELS[c.rearDoor]}</dd></div>
            <div><dt>Belegung</dt><dd>{stats.usedU} von {c.heightU} HE ({stats.freeU} frei)</dd></div>
            <div><dt>Geräte</dt><dd>{stats.deviceCount}</dd></div>
            <div><dt>Gewicht</dt><dd>{fmt1(stats.weightKg)} kg von max. {c.maxLoadKg} kg</dd></div>
            <div><dt>Leistung</dt><dd>{fmt1(power.totalW)} W ({fmt1(power.utilizationPct)} %)</dd></div>
            <div><dt>Wärme</dt><dd>{fmt1(stats.heatBtuH)} BTU/h</dd></div>
          </dl>
          {warnings.length > 0 && (
            <ul className="doc-warn">{warnings.map((w, i) => <li key={i} className={w.level}>{w.message}</li>)}</ul>
          )}
        </section>
      )}

      {enabled.has('elevation') && (
        <section className="doc-section">
          {h('elevation')}
          <div className="doc-elev-wrap">
            <Elevation rack={rack} lookup={lookup} />
            <ul className="doc-legend">
              {(Object.keys(CATEGORY_LABELS) as Category[])
                .filter((cat) => rack.devices.some((d) => lookup(d.hardwareId)?.category === cat))
                .map((cat) => <li key={cat}><i style={{ background: CATEGORY_COLORS[cat] }} />{CATEGORY_LABELS[cat]}</li>)}
            </ul>
          </div>
        </section>
      )}

      {enabled.has('bom') && <section className="doc-section">{h('bom')}<ReportTable report={bomReport(rack, lookup)} /></section>}

      {enabled.has('power') && (
        <section className="doc-section">
          {h('power')}
          <p>
            {rack.power.feeds} Einspeisung(en) à {rack.power.ampsPerFeed} A / {rack.power.voltage} V{rack.power.redundant ? ', A/B-redundant' : ''}.
            Gesamtlast {fmt1(power.totalW)} W bei {fmt1(power.capacityW)} W Planungskapazität ({fmt1(power.utilizationPct)} %).
            {rack.power.upsCapacityW > 0 ? ` USV ${fmt1(rack.power.upsCapacityW)} W, Auslastung ${fmt1(power.upsUtilizationPct ?? 0)} %.` : ' Keine USV.'}
          </p>
          <ReportTable report={powerReport(rack, lookup)} />
        </section>
      )}

      {enabled.has('cooling') && (
        <section className="doc-section">
          {h('cooling')}
          <p>
            Wärmelast {fmt1(cooling.heatW)} W ({fmt1(cooling.heatBtuH)} BTU/h), benötigter Luftstrom ca. {fmt1(cooling.airflowM3h)} m³/h.
            {cooling.utilizationPct !== null ? ` Kühlleistung ${fmt1(cooling.capacityW)} W, Auslastung ${fmt1(cooling.utilizationPct)} %.` : ''}
            {' '}Höchste geschätzte Ansaugtemperatur {fmt1(cooling.maxInletC)} °C, offene Höheneinheiten ohne Blende: {cooling.openGapsU}.
          </p>
          {cooling.hints.length > 0 && <ul className="doc-warn">{cooling.hints.map((t) => <li key={t}>{t}</li>)}</ul>}
        </section>
      )}

      {enabled.has('network') && <section className="doc-section">{h('network')}<ReportTable report={ipReport(rack, lookup)} emptyText="Keine Geräte mit Datenports." /></section>}
      {enabled.has('cables') && <section className="doc-section">{h('cables')}<ReportTable report={cableReport(rack, lookup)} emptyText="Noch keine Kabel erfasst." /></section>}
      {enabled.has('inventory') && <section className="doc-section">{h('inventory')}<ReportTable report={inventoryReport(inventoryRows([rack], lookup))} /></section>}

      {enabled.has('notes') && (
        <section className="doc-section">
          {h('notes')}
          {rack.docs?.notes?.trim() ? <p className="doc-notes">{rack.docs.notes}</p> : <p className="muted">Keine Hinweise erfasst.</p>}
        </section>
      )}

      {enabled.has('changelog') && (
        <section className="doc-section">
          {h('changelog')}
          <table className="table compact">
            <thead><tr><th>Datum</th><th>Von</th><th>Änderung</th><th className="no-print" /></tr></thead>
            <tbody>
              {changelog.map((e) => (
                <tr key={e.id}>
                  <td>{de(e.date)}</td><td>{e.author || '–'}</td><td className="wrap">{e.text}</td>
                  <td className="actions no-print"><button type="button" className="icon-btn danger" aria-label="Eintrag löschen" onClick={() => onRemoveChange(e.id)}>✕</button></td>
                </tr>
              ))}
              {changelog.length === 0 && <tr><td colSpan={4} className="muted">Noch keine Änderungen eingetragen.</td></tr>}
            </tbody>
          </table>
        </section>
      )}

      <footer className="doc-footer">Erstellt mit RackMASTER · {createdAt}{author ? ` · ${author}` : ''}</footer>
    </article>
  )
}

/** Vereinfachte Frontansicht: eine Zeile je Höheneinheit, Geräte farbig nach Kategorie */
function Elevation({ rack, lookup }: { rack: Rack; lookup: HardwareLookup }) {
  const slots = occupancy(rack, lookup)
  const rows: { u: number; span: number; id: string | null }[] = []
  for (let u = rack.config.heightU; u >= 1; ) {
    const id = slots[u - 1]
    let span = 1
    while (u - span >= 1 && slots[u - span - 1] === id && id !== null) span++
    rows.push({ u: u - span + 1, span, id })
    u -= span
  }
  return (
    <div className="doc-elev" role="img" aria-label={`Frontansicht ${rack.name}`}>
      {rows.map((r) => {
        const d = r.id ? rack.devices.find((x) => x.id === r.id) : undefined
        const hw = d ? lookup(d.hardwareId) : undefined
        return (
          <div key={r.u} className={`doc-u${d ? ' used' : ''}`} style={{ height: r.span * 14 }}>
            <span className="doc-u-no">{r.span > 1 ? `${r.u}–${r.u + r.span - 1}` : r.u}</span>
            {d && <span className="doc-u-dev" style={{ borderLeftColor: hw ? CATEGORY_COLORS[hw.category] : '#999' }} title={hw ? CATEGORY_LABELS[hw.category] : ''}>{deviceName(d, hw)}</span>}
          </div>
        )
      })}
    </div>
  )
}
