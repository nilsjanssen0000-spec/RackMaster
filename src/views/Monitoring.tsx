import type { ChangeEvent, FormEvent } from 'react'
import { useMemo, useState } from 'react'
import type { Point, Threshold } from '../components/LineChart'
import { LineChart } from '../components/LineChart'
import type { Level, Metric } from '../domain/monitoring'
import { METRICS, alertsFor, latest, levelFor, limitsFor, parseReadingsCsv, rackLevel, seriesStats } from '../domain/monitoring'
import { computePower } from '../domain/rackLogic'
import type { Report } from '../domain/reports'
import { toCsv } from '../domain/reports'
import type { Reading } from '../domain/types'
import { fmt1 } from '../lib/format'
import { useHardwareLookup, useRackStore } from '../store/useRackStore'

const RANGES = [
  { id: '24h', label: '24 Stunden', ms: 86_400_000 },
  { id: '7d', label: '7 Tage', ms: 7 * 86_400_000 },
  { id: '30d', label: '30 Tage', ms: 30 * 86_400_000 },
  { id: 'all', label: 'Alle', ms: 0 },
] as const
type RangeId = (typeof RANGES)[number]['id']

const LEVEL_LABEL: Record<Level, string> = { ok: 'OK', warn: 'Warnung', critical: 'Kritisch' }
const LEVEL_ICON: Record<Level, string> = { ok: '✓', warn: '!', critical: '✕' }

export function StatusPill({ level }: { level: Level | null }) {
  if (!level) return <span className="pill">– keine Werte</span>
  return <span className={`pill status-${level}`}>{LEVEL_ICON[level]} {LEVEL_LABEL[level]}</span>
}

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
const dt = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function Monitoring() {
  const racks = useRackStore((s) => s.racks)
  const activeRackId = useRackStore((s) => s.activeRackId)
  const setActive = useRackStore((s) => s.setActiveRack)
  const addReadings = useRackStore((s) => s.addReadings)
  const removeReading = useRackStore((s) => s.removeReading)
  const clearReadings = useRackStore((s) => s.clearReadings)
  const { lookup } = useHardwareLookup()
  const rack = racks.find((r) => r.id === activeRackId) ?? racks[0]
  const [range, setRange] = useState<RangeId>('7d')
  const [now] = useState(() => Date.now())
  const [form, setForm] = useState<Record<Metric | 'at', string>>(() => ({ at: localInput(new Date()), inletC: '', outletC: '', humidityPct: '', powerW: '' }))
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const capacityW = rack ? computePower(rack, lookup).capacityW : 0
  const warnPct = rack?.power.warnThresholdPct ?? 80
  const all = useMemo(() => rack?.readings ?? [], [rack])
  const ms = RANGES.find((r) => r.id === range)!.ms
  const inRange = useMemo(() => (ms ? all.filter((r) => Date.parse(r.at) >= now - ms) : all), [all, ms, now])
  const alerts = useMemo(() => alertsFor(inRange, capacityW, warnPct), [inRange, capacityW, warnPct])

  if (!rack) return <section className="page"><div className="card empty">Kein Schrank vorhanden.</div></section>

  const from = ms ? now - ms : Math.min(...inRange.map((r) => Date.parse(r.at)), now)
  const to = ms ? now : Math.max(...inRange.map((r) => Date.parse(r.at)), from + 1)
  const hasDemo = all.some((r) => r.source === 'demo')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r: Omit<Reading, 'id'> = { at: form.at, source: 'manual' }
    for (const m of METRICS) {
      const t = form[m.id].trim().replace(',', '.')
      if (t) r[m.id] = Number(t)
    }
    const res = addReadings(rack.id, [r])
    if (!res.ok) return setMsg({ ok: false, text: res.reason })
    setMsg({ ok: true, text: 'Messwert gespeichert.' })
    setForm({ at: localInput(new Date()), inletC: '', outletC: '', humidityPct: '', powerW: '' })
  }

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 5_000_000) return setMsg({ ok: false, text: 'Datei ist größer als 5 MB.' })
    const res = parseReadingsCsv(await file.text())
    if (!res.readings.length) return setMsg({ ok: false, text: res.errors[0] ?? 'Keine Messwerte gefunden.' })
    const saved = addReadings(rack.id, res.readings.map((r) => ({ ...r, source: 'import' as const })))
    if (!saved.ok) return setMsg({ ok: false, text: saved.reason })
    setRange('all')
    setMsg({ ok: res.errors.length === 0, text: `${res.readings.length} Messwerte importiert.${res.errors.length ? ` ${res.errors.length} Zeilen übersprungen, z. B. ${res.errors[0]}` : ''}` })
  }

  const exportCsv = () => {
    const report: Report = {
      title: `Messwerte – ${rack.name}`,
      columns: ['Zeit', ...METRICS.map((m) => `${m.label} ${m.unit}`), 'Herkunft'],
      numeric: [1, 2, 3, 4],
      rows: all.map((r) => [dt(r.at), r.inletC, r.outletC, r.humidityPct, r.powerW, r.source === 'demo' ? 'Beispiel' : r.source === 'import' ? 'Import' : 'manuell']),
    }
    download('messwerte.csv', toCsv(report))
  }

  const template = () => download('messwerte-vorlage.csv', '﻿Zeit;Zuluft °C;Abluft °C;Feuchte %;Leistung W\r\n08.12.2026 10:00;22,5;34,0;45;4200\r\n')

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Monitoring</h1>
          <p className="muted">Temperatur, Luftfeuchte und Leistung je Schrank mit Grenzwerten und Alarmen.</p>
        </div>
        <div className="row gap">
          <label className="field inline">
            <span>Schrank</span>
            <select value={rack.id} onChange={(e) => setActive(e.target.value)}>
              {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <button type="button" className="btn" onClick={template}>CSV-Vorlage</button>
          <label className="btn">CSV importieren<input type="file" accept=".csv,text/csv" hidden onChange={onImport} /></label>
          <button type="button" className="btn" onClick={exportCsv} disabled={!all.length}>Messwerte CSV</button>
        </div>
      </header>

      <div className="card mon-note">
        <strong>Messwerte statt Live-Anbindung:</strong> Die direkte Abfrage von Sensoren, PDUs und USVs (z. B. per SNMP) braucht das geplante Server-Backend.
        Bis dahin erfasst du Werte hier von Hand oder importierst sie als CSV aus deinem Sensor- oder PDU-Export.
        {hasDemo && <> Der Demo-Schrank enthält <span className="pill small">Beispielwerte</span>, keine echten Messungen.</>}
      </div>

      <div className="mon-racks">
        {racks.map((r) => {
          const cap = computePower(r, lookup).capacityW
          const last = (r.readings ?? []).reduce<string | null>((a, x) => (!a || x.at > a ? x.at : a), null)
          return (
            <button key={r.id} type="button" className={`mon-rack${r.id === rack.id ? ' active' : ''}`} onClick={() => setActive(r.id)}>
              <span className="mon-rack-name">{r.name}</span>
              <StatusPill level={rackLevel(r.readings ?? [], cap, r.power.warnThresholdPct)} />
              <small className="muted">{last ? `zuletzt ${dt(last)}` : 'noch keine Messwerte'}</small>
            </button>
          )
        })}
      </div>

      <div className="row mon-toolbar">
        <div className="tabs" role="tablist" aria-label="Zeitraum">
          {RANGES.map((r) => <button key={r.id} type="button" role="tab" aria-selected={range === r.id} className={range === r.id ? 'active' : ''} onClick={() => setRange(r.id)}>{r.label}</button>)}
        </div>
        <span className="muted">{inRange.length} Messwerte im Zeitraum · Grenzwerte: Zuluft nach ASHRAE A1, Leistung ab {warnPct} % der Kapazität ({fmt1(capacityW)} W)</span>
      </div>

      <div className="mon-grid">
        {METRICS.map((m) => {
          const last = latest(all, m.id)
          const limits = limitsFor(m.id, capacityW, warnPct)
          const st = seriesStats(inRange, m.id)
          const points: Point[] = inRange.filter((r) => r[m.id] !== undefined).map((r) => ({ t: Date.parse(r.at), v: r[m.id]! }))
          const th: Threshold[] = []
          if (limits) {
            for (const level of ['warn', 'critical'] as const) {
              const l = limits[level]
              const name = level === 'warn' ? 'Warnung' : 'Kritisch'
              if (l.max !== undefined) th.push({ value: l.max, level, label: `${name} ${fmt1(l.max)} ${m.unit}` })
              if (l.min !== undefined) th.push({ value: l.min, level, label: `${name} ${fmt1(l.min)} ${m.unit}` })
            }
          }
          return (
            <div key={m.id} className="card mon-card">
              <div className="row">
                <div>
                  <h3 style={{ margin: 0 }}>{m.label}</h3>
                  <div className="mon-value">{last ? `${fmt1(last[m.id]!)} ${m.unit}` : '–'}</div>
                </div>
                <div className="mon-side">
                  <StatusPill level={last ? levelFor(last[m.id]!, limits) : null} />
                  {st && <small className="muted">Min {fmt1(st.min)} · Ø {fmt1(st.avg)} · Max {fmt1(st.max)}</small>}
                </div>
              </div>
              <LineChart points={points} unit={m.unit} thresholds={th} from={from} to={to} label={`${m.label} im Verlauf`} />
            </div>
          )
        })}
      </div>

      <div className="mon-bottom">
        <div className="card table-wrap">
          <h3>Alarme im Zeitraum ({alerts.length})</h3>
          <table className="table compact">
            <thead><tr><th>Zeit</th><th>Status</th><th>Meldung</th></tr></thead>
            <tbody>
              {alerts.slice(0, 100).map((a, i) => (
                <tr key={`${a.at}-${a.metric}-${i}`}><td>{dt(a.at)}</td><td><StatusPill level={a.level} /></td><td>{a.message}</td></tr>
              ))}
              {alerts.length === 0 && <tr><td colSpan={3} className="muted">Keine Grenzwertverletzungen.</td></tr>}
            </tbody>
          </table>
          {alerts.length > 100 && <p className="muted" style={{ padding: '0 16px' }}>Die neuesten 100 von {alerts.length} Alarmen werden angezeigt.</p>}
        </div>

        <div className="mon-forms">
          <form className="card" onSubmit={submit}>
            <h2>Messwert erfassen</h2>
            <label className="field"><span>Zeitpunkt</span><input type="datetime-local" required value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} /></label>
            <div className="form-grid two">
              {METRICS.map((m) => (
                <label key={m.id} className="field"><span>{m.label} ({m.unit})</span><input inputMode="decimal" value={form[m.id]} onChange={(e) => setForm({ ...form, [m.id]: e.target.value })} /></label>
              ))}
            </div>
            {msg && <p className={msg.ok ? 'text-ok' : 'form-error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
            <div className="row end"><button type="submit" className="btn primary">Speichern</button></div>
          </form>

          <div className="card table-wrap">
            <div className="row" style={{ padding: '16px 16px 0' }}>
              <h3 style={{ margin: 0, padding: 0 }}>Letzte Messwerte</h3>
              <button type="button" className="btn small" disabled={!all.length} onClick={() => { if (window.confirm(`Alle ${all.length} Messwerte von „${rack.name}“ löschen?`)) clearReadings(rack.id) }}>Alle löschen</button>
            </div>
            <table className="table compact">
              <thead><tr><th>Zeit</th>{METRICS.map((m) => <th key={m.id} className="num">{m.unit}</th>)}<th /></tr></thead>
              <tbody>
                {[...all].reverse().slice(0, 12).map((r) => (
                  <tr key={r.id}>
                    <td>{dt(r.at)}</td>
                    {METRICS.map((m) => <td key={m.id} className="num">{r[m.id] !== undefined ? fmt1(r[m.id]!) : '–'}</td>)}
                    <td className="actions"><button type="button" className="icon-btn danger" aria-label={`Messwert ${dt(r.at)} löschen`} onClick={() => removeReading(rack.id, r.id)}>✕</button></td>
                  </tr>
                ))}
                {all.length === 0 && <tr><td colSpan={6} className="muted">Noch keine Messwerte.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
