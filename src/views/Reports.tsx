import { useMemo, useState } from 'react'
import { inventoryRows } from '../domain/inventory'
import type { Cell, Report } from '../domain/reports'
import { bomReport, elevationReport, inventoryReport, powerReport, toCsv } from '../domain/reports'
import { useHardwareLookup, useRackStore } from '../store/useRackStore'

type Kind = 'bom' | 'elevation' | 'power' | 'inventory'

const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: 'bom', label: 'Stückliste', hint: 'Alle Komponenten eines Schranks mit Anzahl und Preis' },
  { id: 'elevation', label: 'Belegungsplan', hint: 'Höheneinheiten von oben nach unten, inkl. freier Bereiche' },
  { id: 'power', label: 'Stromübersicht', hint: 'Leistung und Wärmeabgabe je Gerät' },
  { id: 'inventory', label: 'Inventarliste', hint: 'Inventardaten aller Schränke' },
]

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const show = (v: Cell) => (v === null || v === undefined || v === '' ? '–' : typeof v === 'number' ? nf.format(v) : v)

function slug(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'bericht'
}

function download(report: Report) {
  const blob = new Blob([toCsv(report)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug(report.title)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function Reports() {
  const racks = useRackStore((s) => s.racks)
  const activeRackId = useRackStore((s) => s.activeRackId)
  const { lookup } = useHardwareLookup()
  const [kind, setKind] = useState<Kind>('bom')
  const [rackId, setRackId] = useState(activeRackId ?? racks[0]?.id ?? '')
  const [createdAt] = useState(() => new Date().toLocaleString('de-DE'))
  const rack = racks.find((r) => r.id === rackId) ?? racks[0]

  const report = useMemo<Report | null>(() => {
    if (kind === 'inventory') return inventoryReport(inventoryRows(racks, lookup))
    if (!rack) return null
    if (kind === 'bom') return bomReport(rack, lookup)
    if (kind === 'elevation') return elevationReport(rack, lookup)
    return powerReport(rack, lookup)
  }, [kind, rack, racks, lookup])

  return (
    <section className="page">
      <header className="page-head row no-print">
        <div>
          <h1>Reports</h1>
          <p className="muted">Berichte ansehen, als CSV für Excel exportieren oder drucken bzw. als PDF speichern.</p>
        </div>
      </header>

      <div className="filters no-print">
        <div className="tabs report-tabs" role="tablist">
          {KINDS.map((k) => (
            <button key={k.id} type="button" role="tab" aria-selected={kind === k.id} className={kind === k.id ? 'active' : ''} title={k.hint} onClick={() => setKind(k.id)}>{k.label}</button>
          ))}
        </div>
        {kind !== 'inventory' && (
          <select value={rack?.id ?? ''} onChange={(e) => setRackId(e.target.value)} aria-label="Schrank">
            {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn" disabled={!report} onClick={() => report && download(report)}>CSV herunterladen</button>
        <button type="button" className="btn primary" disabled={!report} onClick={() => window.print()}>Drucken / PDF</button>
      </div>

      {!report ? (
        <div className="card empty">Kein Schrank vorhanden.</div>
      ) : (
        <article className="card table-wrap report">
          <header className="report-head">
            <h2>{report.title}</h2>
            <span className="muted small">RackMaster · erstellt am {createdAt}</span>
          </header>
          <table className="table compact">
            <thead>
              <tr>{report.columns.map((c, i) => <th key={c} className={report.numeric.includes(i) ? 'num' : ''}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {report.rows.map((r, ri) => (
                <tr key={ri} className={r[1] === 'frei' ? 'muted' : ''}>
                  {r.map((v, i) => <td key={i} className={report.numeric.includes(i) ? 'num' : ''}>{show(v)}</td>)}
                </tr>
              ))}
              {report.rows.length === 0 && <tr><td colSpan={report.columns.length} className="muted">Keine Einträge.</td></tr>}
            </tbody>
            {report.footer && (
              <tfoot>
                <tr>{report.footer.map((v, i) => <td key={i} className={report.numeric.includes(i) ? 'num' : ''}>{v === '' ? '' : show(v)}</td>)}</tr>
              </tfoot>
            )}
          </table>
        </article>
      )}
    </section>
  )
}
