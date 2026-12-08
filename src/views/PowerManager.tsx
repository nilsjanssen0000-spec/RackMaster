import { computePower, computeStats, deviceName } from '../domain/rackLogic'
import type { PowerStatus } from '../domain/rackLogic'
import { CATEGORY_LABELS } from '../domain/types'
import type { Category } from '../domain/types'
import { fmt1, fmtInt, fmtW } from '../lib/format'
import { useActiveRack, useHardwareLookup, useRackStore } from '../store/useRackStore'

const STATUS_TEXT: Record<PowerStatus, string> = {
  ok: 'Im Rahmen',
  warn: 'Warnschwelle erreicht',
  over: 'Kapazität überschritten',
}

function Gauge({ label, pct, status, detail }: { label: string; pct: number; status: PowerStatus; detail: string }) {
  const shown = Number.isFinite(pct) ? Math.min(100, pct) : 100
  return (
    <div className="gauge card">
      <div className="gauge-head">
        <span>{label}</span>
        <b className={`pw-${status}`}>{Number.isFinite(pct) ? `${fmt1(pct)} %` : '∞'}</b>
      </div>
      <div className={`bar bar-${status}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown)} aria-label={label}>
        <div style={{ width: `${shown}%` }} />
      </div>
      <p className="muted">{detail}</p>
      <p className={`pw-${status} small`}>{STATUS_TEXT[status]}</p>
    </div>
  )
}

export function PowerManager() {
  const rack = useActiveRack()
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const updatePower = useRackStore((s) => s.updatePower)
  const { lookup } = useHardwareLookup()

  if (!rack) return <section className="page"><div className="card empty">Kein Schrank vorhanden.</div></section>

  const p = rack.power
  const s = computePower(rack, lookup)
  const heat = computeStats(rack, lookup).heatBtuH
  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Number(v) || 0))
  const consumers = rack.devices
    .map((d) => ({ d, hw: lookup(d.hardwareId) }))
    .filter((x) => x.hw && x.hw.powerW > 0)
    .sort((a, b) => b.hw!.powerW - a.hw!.powerW)

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Power Manager</h1>
          <p className="muted">Stromversorgung planen. Werte sind typische Planungswerte, keine Messwerte.</p>
        </div>
        <label className="field inline">
          <span>Schrank</span>
          <select value={rack.id} onChange={(e) => setActive(e.target.value)}>
            {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
      </header>

      <div className="kpis">
        <div className="kpi"><span>Gesamtleistung</span><b>{fmtW(s.totalW)}</b><small>{fmtInt(heat)} BTU/h Wärmeabgabe</small></div>
        <div className="kpi"><span>Planungskapazität</span><b>{fmtW(s.capacityW)}</b><small>{p.redundant && p.feeds >= 2 ? 'eine Einspeisung (A/B redundant)' : `${p.feeds} Einspeisung(en)`}</small></div>
        <div className="kpi"><span>Reserve</span><b className={s.reserveW < 0 ? 'pw-over' : ''}>{fmtW(s.reserveW)}</b></div>
        <div className="kpi"><span>Last je Einspeisung</span><b>{fmtW(s.perFeedW)}</b><small>{fmt1(s.perFeedW / p.voltage)} A bei {p.voltage} V</small></div>
      </div>

      <div className="power-grid">
        <form className="card" onSubmit={(e) => e.preventDefault()} aria-label="Einspeisung">
          <h3>Einspeisung</h3>
          <div className="field-grid">
            <label className="field"><span>Spannung (V)</span><input type="number" min={100} max={400} value={p.voltage} onChange={(e) => updatePower(rack.id, { voltage: num(e.target.value, 100, 400) })} /></label>
            <label className="field"><span>Absicherung je Einspeisung (A)</span><input type="number" min={1} max={125} step={0.5} value={p.ampsPerFeed} onChange={(e) => updatePower(rack.id, { ampsPerFeed: num(e.target.value, 1, 125) })} /></label>
            <label className="field"><span>Anzahl Einspeisungen</span><input type="number" min={1} max={4} step={1} value={p.feeds} onChange={(e) => updatePower(rack.id, { feeds: Math.round(num(e.target.value, 1, 4)) })} /></label>
            <label className="field"><span>Warnschwelle (%)</span><input type="number" min={50} max={100} value={p.warnThresholdPct} onChange={(e) => updatePower(rack.id, { warnThresholdPct: num(e.target.value, 50, 100) })} /></label>
            <label className="field"><span>USV-Kapazität (W, 0 = keine)</span><input type="number" min={0} step={100} value={p.upsCapacityW} onChange={(e) => updatePower(rack.id, { upsCapacityW: num(e.target.value, 0, 1_000_000) })} /></label>
          </div>
          <label className="check-row"><input type="checkbox" checked={p.redundant} disabled={p.feeds < 2} onChange={(e) => updatePower(rack.id, { redundant: e.target.checked })} /> Redundante Versorgung A/B (eine Einspeisung muss die Gesamtlast tragen)</label>
        </form>

        <div className="gauges">
          <Gauge label="Auslastung Einspeisung" pct={s.utilizationPct} status={s.status} detail={`${fmtW(s.totalW)} von ${fmtW(s.capacityW)}`} />
          {s.upsUtilizationPct !== null && s.upsStatus && (
            <Gauge label="Auslastung USV" pct={s.upsUtilizationPct} status={s.upsStatus} detail={`${fmtW(s.totalW)} von ${fmtW(p.upsCapacityW)}`} />
          )}
        </div>
      </div>

      <div className="power-grid">
        <div className="card">
          <h3>Nach Kategorie</h3>
          <ul className="breakdown">
            {Object.entries(s.byCategory).filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).map(([k, w]) => (
              <li key={k}>
                <span className={`cat-dot cat-${k}`} aria-hidden="true" />
                <span>{CATEGORY_LABELS[k as Category]}</span>
                <div className="bar thin"><div style={{ width: `${s.totalW ? (w / s.totalW) * 100 : 0}%` }} /></div>
                <b>{fmtW(w)}</b>
              </li>
            ))}
          </ul>
        </div>
        <div className="card table-wrap">
          <h3>Verbraucher</h3>
          <table className="table compact">
            <thead><tr><th>Gerät</th><th className="num">Position</th><th className="num">Leistung</th><th className="num">Anteil</th></tr></thead>
            <tbody>
              {consumers.map(({ d, hw }) => (
                <tr key={d.id}>
                  <td>{deviceName(d, hw)}</td>
                  <td className="num">U{d.positionU}</td>
                  <td className="num">{fmtW(hw!.powerW)}</td>
                  <td className="num">{s.totalW ? fmt1((hw!.powerW / s.totalW) * 100) : 0} %</td>
                </tr>
              ))}
              {consumers.length === 0 && <tr><td colSpan={4} className="muted">Keine Verbraucher im Schrank.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
