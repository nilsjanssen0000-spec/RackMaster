import type { Cell, Report } from '../domain/reports'

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const showCell = (v: Cell) => (v === null || v === undefined || v === '' ? '–' : typeof v === 'number' ? nf.format(v) : v)

/** Stellt einen Bericht als Tabelle dar (Bildschirm und Druck) */
export function ReportTable({ report, emptyText = 'Keine Einträge.' }: { report: Report; emptyText?: string }) {
  return (
    <table className="table compact">
      <thead>
        <tr>{report.columns.map((c, i) => <th key={c} className={report.numeric.includes(i) ? 'num' : ''}>{c}</th>)}</tr>
      </thead>
      <tbody>
        {report.rows.map((r, ri) => (
          <tr key={ri} className={r[1] === 'frei' ? 'muted' : ''}>
            {r.map((v, i) => <td key={i} className={report.numeric.includes(i) ? 'num' : ''}>{showCell(v)}</td>)}
          </tr>
        ))}
        {report.rows.length === 0 && <tr><td colSpan={report.columns.length} className="muted">{emptyText}</td></tr>}
      </tbody>
      {report.footer && (
        <tfoot>
          <tr>{report.footer.map((v, i) => <td key={i} className={report.numeric.includes(i) ? 'num' : ''}>{v === '' ? '' : showCell(v)}</td>)}</tr>
        </tfoot>
      )}
    </table>
  )
}
