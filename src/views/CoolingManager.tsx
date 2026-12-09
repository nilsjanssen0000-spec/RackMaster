import { Suspense, lazy, useMemo, useState } from 'react'
import { LineChart } from '../components/LineChart'
import { ALLOWABLE_MAX_C, DEFAULT_COOLING, RECOMMENDED_MAX_C, computeCooling, heatColor, minutesUntil, simulateFailure, zoneFor } from '../domain/cooling'
import { computeStats } from '../domain/rackLogic'
import type { FanLocation, FanUnit } from '../domain/types'
import { FAN_LOCATION_LABELS } from '../domain/types'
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
  const fans = cfg.fans ?? []
  const setFans = (next: FanUnit[]) => updateCooling(rack.id, { fans: next })
  const room = cfg.roomVolumeM3 ?? 40
  const failure = simulateFailure(cooling.heatW, cfg.inletTempC, room, computeStats(rack, lookup).weightKg, 30)
  const toWarn = minutesUntil(failure, RECOMMENDED_MAX_C)
  const toCrit = minutesUntil(failure, ALLOWABLE_MAX_C)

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

      <div className="cooling-extra">
        <div className="card">
          <h3>Lüfterpositionen</h3>
          <p className="muted small">Lüfter am Schrank (Dach, Türen, Boden). Lüftereinschübe im Schrank platzierst du im Rack Designer. Gesamt: <b>{fmtInt(cooling.fanAirflowM3h)} m³/h</b> bei {fmtInt(cooling.airflowM3h)} m³/h Luftbedarf.</p>
          <table className="table compact">
            <thead><tr><th>Position</th><th className="num">Anzahl</th><th className="num">m³/h je Lüfter</th><th /></tr></thead>
            <tbody>
              {fans.map((f, i) => (
                <tr key={f.id}>
                  <td>
                    <select value={f.location} aria-label="Position" onChange={(e) => setFans(fans.map((x, j) => (j === i ? { ...x, location: e.target.value as FanLocation } : x)))}>
                      {(Object.keys(FAN_LOCATION_LABELS) as FanLocation[]).map((k) => <option key={k} value={k}>{FAN_LOCATION_LABELS[k]}</option>)}
                    </select>
                  </td>
                  <td className="num"><input className="cell-input short" type="number" min={1} max={12} value={f.count} aria-label="Anzahl" onChange={(e) => setFans(fans.map((x, j) => (j === i ? { ...x, count: Math.round(num(e.target.value, 1, 12)) } : x)))} /></td>
                  <td className="num"><input className="cell-input short" type="number" min={10} max={2000} step={10} value={f.airflowM3h} aria-label="Volumenstrom je Lüfter" onChange={(e) => setFans(fans.map((x, j) => (j === i ? { ...x, airflowM3h: num(e.target.value, 10, 2000) } : x)))} /></td>
                  <td className="actions"><button type="button" className="icon-btn danger" aria-label="Lüfter entfernen" onClick={() => setFans(fans.filter((_, j) => j !== i))}>✕</button></td>
                </tr>
              ))}
              {fans.length === 0 && <tr><td colSpan={4} className="muted">Keine Schranklüfter konfiguriert.</td></tr>}
            </tbody>
          </table>
          <div className="row end" style={{ marginTop: 10 }}>
            <button type="button" className="btn" onClick={() => setFans([...fans, { id: crypto.randomUUID(), location: 'roof', count: 2, airflowM3h: 160 }])}>Lüfter hinzufügen</button>
          </div>
        </div>

        <div className="card">
          <h3>Temperaturverlauf bei Ausfall der Klimatisierung</h3>
          <div className="row gap" style={{ justifyContent: 'flex-start', marginBottom: 6 }}>
            <label className="field inline"><span>Raumvolumen (m³)</span><input className="cell-input short" type="number" min={5} max={5000} value={room} onChange={(e) => updateCooling(rack.id, { roomVolumeM3: num(e.target.value, 5, 5000) })} /></label>
            <span className="small">
              {toWarn === null ? `Bleibt 30 Minuten unter ${RECOMMENDED_MAX_C} °C.` : `Über ${RECOMMENDED_MAX_C} °C nach ca. ${toWarn} min`}
              {toCrit !== null && `, über ${ALLOWABLE_MAX_C} °C nach ca. ${toCrit} min`}.
            </span>
          </div>
          <LineChart
            points={failure.map((p) => ({ t: p.minute, v: p.tempC }))} unit="°C" from={0} to={30} label="Raumtemperatur nach Ausfall der Kühlung"
            formatX={(t) => `${t} min`} xTickValues={[0, 5, 10, 15, 20, 25, 30]}
            thresholds={[{ value: RECOMMENDED_MAX_C, level: 'warn', label: `Empfehlung ${RECOMMENDED_MAX_C} °C` }, { value: ALLOWABLE_MAX_C, level: 'critical', label: `Zulässig ${ALLOWABLE_MAX_C} °C` }]}
          />
          <p className="muted small">Grobe Abschätzung: Die Wärmelast heizt Raumluft und Geräte auf, Wände und Decke nehmen einen Teil der Wärme auf. Lüftung und offene Türen sind nicht berücksichtigt. Planungshilfe, keine Messung.</p>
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
