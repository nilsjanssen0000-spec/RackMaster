import { Suspense, lazy, useMemo, useState } from 'react'
import { ALLOWABLE_MAX_C, DEFAULT_COOLING, RECOMMENDED_MAX_C, computeCooling, heatColor, zoneFor } from '../domain/cooling'
import type { Zone } from '../domain/cooling'
import { fmt1, fmtInt, fmtW } from '../lib/format'
import { useActiveRack, useHardwareLookup, useRackStore } from '../store/useRackStore'

const RackScene = lazy(() => import('../components/rack3d/RackScene').then((m) => ({ default: m.RackScene })))

const ZONE_TEXT: Record<Zone, string> = { ok: 'im Rahmen', warn: 'über Empfehlung', critical: 'kritisch' }
const zoneClass = (z: Zone) => (z === 'ok' ? 'pw-ok' : z === 'warn' ? 'pw-warn' : 'pw-over')

export function CoolingManager() {
  const rack = useActiveRack()
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const updateCooling = useRackStore((s) => s.updateCooling)
  const setMeasured = useRackStore((s) => s.setMeasuredInlet)
  const selectedId = useRackStore((s) => s.selectedDeviceId)
  const select = useRackStore((s) => s.selectDevice)
  const { lookup } = useHardwareLookup()
  const [doorsOpen, setDoorsOpen] = useState(true)

  const cooling = useMemo(() => (rack ? computeCooling(rack, lookup) : null), [rack, lookup])
  const heat = useMemo(() => {
    if (!cooling) return undefined
    return {
      deviceColors: new Map(cooling.devices.map((d) => [d.device.id, heatColor(d.inletC)])),
      exhaustColors: cooling.units.map((u) => heatColor(u.exhaustC)),
    }
  }, [cooling])

  if (!rack || !cooling) return <section className="page"><div className="card empty">Kein Schrank vorhanden.</div></section>

  const cfg = { ...DEFAULT_COOLING, ...rack.cooling }
  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Number(v) || 0))

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Cooling Manager</h1>
          <p className="muted">Temperatur und Luftstrom. Vereinfachte Planungshilfe, keine vollständige thermische CFD-Simulation.</p>
        </div>
        <label className="field inline">
          <span>Schrank</span>
          <select value={rack.id} onChange={(e) => setActive(e.target.value)}>
            {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
      </header>

      <div className="kpis">
        <div className="kpi"><span>Wärmelast</span><b>{fmtW(cooling.heatW)}</b><small>{fmtInt(cooling.heatBtuH)} BTU/h</small></div>
        <div className="kpi"><span>Luftbedarf</span><b>{fmtInt(cooling.airflowM3h)} m³/h</b><small>bei 12 K Temperaturdifferenz</small></div>
        <div className="kpi"><span>Kühlleistung</span><b className={cooling.utilizationPct !== null && cooling.utilizationPct > 100 ? 'pw-over' : ''}>{cooling.utilizationPct === null ? '–' : `${fmt1(cooling.utilizationPct)} %`}</b><small>{cfg.coolingCapacityW ? `${fmtW(cooling.heatW)} von ${fmtW(cfg.coolingCapacityW)}` : 'nicht angegeben'}</small></div>
        <div className="kpi"><span>Höchste Ansaugtemperatur</span><b className={zoneClass(zoneFor(cooling.maxInletC))}>{fmt1(cooling.maxInletC)} °C</b><small>Empfehlung ≤ {RECOMMENDED_MAX_C} °C, zulässig ≤ {ALLOWABLE_MAX_C} °C</small></div>
        <div className="kpi"><span>Offene HE</span><b className={cooling.openGapsU ? 'pw-warn' : ''}>{cooling.openGapsU}</b><small>zwischen Geräten ohne Blende</small></div>
      </div>

      <div className="cooling-grid">
        <div className="card">
          <h3>Szenario</h3>
          <label className="field">
            <span>Zulufttemperatur Kaltgang: <b>{fmt1(cfg.inletTempC)} °C</b></span>
            <input type="range" min={16} max={35} step={0.5} value={cfg.inletTempC} onChange={(e) => updateCooling(rack.id, { inletTempC: Number(e.target.value) })} aria-label="Zulufttemperatur" />
          </label>
          <label className="field">
            <span>Kühlleistung für diesen Schrank (W, 0 = unbekannt)</span>
            <input type="number" min={0} step={100} value={cfg.coolingCapacityW} onChange={(e) => updateCooling(rack.id, { coolingCapacityW: num(e.target.value, 0, 1_000_000) })} />
          </label>
          <label className="check-row"><input type="checkbox" checked={cfg.containment} onChange={(e) => updateCooling(rack.id, { containment: e.target.checked })} /> Kalt-/Warmgang-Einhausung</label>
          <p className="muted small">Verschiebe die Zulufttemperatur, um z. B. einen teilweisen Ausfall der Klimatisierung durchzuspielen. Türart, Lücken und Lüftereinschübe aus dem Rack Designer fließen mit ein.</p>

          <h3>Hinweise</h3>
          {cooling.hints.length ? (
            <ul className="hint-list">{cooling.hints.map((h) => <li key={h}>{h}</li>)}</ul>
          ) : (
            <p className="pw-ok small">Keine Auffälligkeiten.</p>
          )}

          <h3>Legende</h3>
          <div className="heat-legend" aria-hidden="true" />
          <div className="row small muted"><span>18 °C</span><span>27 °C</span><span>35 °C</span></div>
        </div>

        <div className="card viewport cooling-viewport">
          <div className="viewport-toolbar">
            <button type="button" className={`chip${doorsOpen ? ' on' : ''}`} onClick={() => setDoorsOpen((v) => !v)} aria-pressed={doorsOpen}>Türen {doorsOpen ? 'schließen' : 'öffnen'}</button>
          </div>
          <Suspense fallback={<div className="canvas-fallback">3D-Ansicht wird geladen…</div>}>
            <RackScene rack={rack} lookup={lookup} selectedId={selectedId} doorsOpen={doorsOpen} showSideWalls errorDeviceIds={new Set()} onSelect={select} heat={heat} />
          </Suspense>
        </div>

        <div className="card thermal-column" aria-label="Temperatur je Höheneinheit">
          <h3>Ansaugtemperatur je HE</h3>
          <ol>
            {[...cooling.units].reverse().map((u) => (
              <li key={u.u} title={`U${u.u}: Zuluft ${fmt1(u.inletC)} °C, Abluft ${fmt1(u.exhaustC)} °C`}>
                <span className="tc-u">{u.u}</span>
                <span className="tc-bar" style={{ background: heatColor(u.inletC), opacity: u.deviceId ? 1 : 0.35 }} />
                <span className="tc-t">{fmt1(u.inletC)}°</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="card table-wrap">
        <h3>Geräte</h3>
        <table className="table compact">
          <thead>
            <tr><th>Gerät</th><th className="num">Position</th><th className="num">Leistung</th><th className="num">Ansaugung</th><th className="num">Abluft</th><th>Zone</th><th>Gemessen (°C)</th></tr>
          </thead>
          <tbody>
            {cooling.devices.map((d) => (
              <tr key={d.device.id} className={d.device.id === selectedId ? 'selected-row' : ''} onClick={() => select(d.device.id)}>
                <td><span className="tc-dot" style={{ background: heatColor(d.inletC) }} /> {d.name}</td>
                <td className="num">U{d.device.positionU}</td>
                <td className="num">{fmtW(d.powerW)}</td>
                <td className="num">{fmt1(d.inletC)} °C{d.measured ? ' (gemessen)' : ''}</td>
                <td className="num">{fmt1(d.exhaustC)} °C</td>
                <td className={d.powerW > 0 ? zoneClass(d.zone) : 'muted'}>{d.powerW > 0 ? ZONE_TEXT[d.zone] : 'passiv'}</td>
                <td>
                  <input
                    type="number" step={0.5} min={0} max={80} className="temp-input" placeholder="Schätzung"
                    value={d.device.measuredInletC ?? ''}
                    aria-label={`Gemessene Ansaugtemperatur ${d.name}`}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setMeasured(rack.id, d.device.id, e.target.value === '' ? undefined : Math.min(80, Math.max(0, Number(e.target.value))))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
