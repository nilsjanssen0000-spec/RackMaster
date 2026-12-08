import { Suspense, lazy, useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { cableKind, nextCableNumber, portUsage, portsFor } from '../domain/cabling'
import type { HardwareLookup } from '../domain/rackLogic'
import { deviceName } from '../domain/rackLogic'
import type { Report } from '../domain/reports'
import { toCsv } from '../domain/reports'
import type { Cable, CableType, Rack } from '../domain/types'
import { CABLE_TYPES } from '../domain/types'
import { fmt1 } from '../lib/format'
import { useActiveRack, useHardwareLookup, useRackStore } from '../store/useRackStore'

const RackScene = lazy(() => import('../components/rack3d/RackScene').then((m) => ({ default: m.RackScene })))

const COLORS = [
  ['#2f6bff', 'Blau'], ['#e8e8e8', 'Weiß'], ['#f0c419', 'Gelb'], ['#2fbf5f', 'Grün'], ['#e53935', 'Rot'],
  ['#8e44ad', 'Violett'], ['#ff8c1a', 'Orange'], ['#3a3a3a', 'Schwarz'], ['#9aa4b2', 'Grau'], ['#3cc8e0', 'Aqua (OM4)'],
] as const

function endLabel(rack: Rack, lookup: HardwareLookup, e: Cable['from']) {
  const d = rack.devices.find((x) => x.id === e.deviceId)
  return d ? `${deviceName(d, lookup(d.hardwareId))} · ${e.port}` : '–'
}

function cableReport(rack: Rack, lookup: HardwareLookup): Report {
  return {
    title: `Kabelliste – ${rack.name}`,
    columns: ['Nummer', 'Typ', 'Farbe', 'Länge m', 'Von', 'Nach', 'VLAN', 'Kabelweg', 'Notizen'],
    numeric: [3, 6],
    rows: (rack.cables ?? []).map((c) => [
      c.number, CABLE_TYPES[c.type].label, COLORS.find(([hex]) => hex === c.color)?.[1] ?? c.color, c.lengthM,
      endLabel(rack, lookup, c.from), endLabel(rack, lookup, c.to), c.vlan, c.route, c.notes,
    ]),
  }
}

export function CableManager() {
  const rack = useActiveRack()
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const removeCable = useRackStore((s) => s.removeCable)
  const select = useRackStore((s) => s.selectDevice)
  const { lookup } = useHardwareLookup()
  const [editing, setEditing] = useState<Cable | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [portDevice, setPortDevice] = useState<string>('')

  const cables = useMemo(() => rack?.cables ?? [], [rack])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || !rack) return cables
    return cables.filter((c) => [c.number, c.route, c.notes, endLabel(rack, lookup, c.from), endLabel(rack, lookup, c.to)].some((v) => v?.toLowerCase().includes(q)))
  }, [cables, query, rack, lookup])

  if (!rack) return <section className="page"><div className="card empty">Kein Schrank vorhanden.</div></section>

  const used = portUsage(cables)
  const totalLen = cables.reduce((a, c) => a + (c.lengthM ?? 0), 0)
  const portDevices = rack.devices.filter((d) => (lookup(d.hardwareId)?.networkPorts ?? 0) > 0)
  const pd = rack.devices.find((d) => d.id === portDevice) ?? portDevices.find((d) => lookup(d.hardwareId)?.category === 'patch') ?? portDevices[0]
  const pdHw = pd ? lookup(pd.hardwareId) : undefined

  const download = () => {
    const blob = new Blob([toCsv(cableReport(rack, lookup))], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'kabelliste.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const newCable = (from?: Cable['from']): Cable => ({
    id: '', number: nextCableNumber(cables), type: 'cat6a', color: '#2f6bff',
    from: from ?? { deviceId: '', port: '' }, to: { deviceId: '', port: '' },
  })

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Cable Manager</h1>
          <p className="muted">Verkabelung dokumentieren: Kabel nummerieren, Typ, Farbe, Länge, Start- und Endpunkt, Kabelweg.</p>
        </div>
        <div className="row gap">
          <label className="field inline">
            <span>Schrank</span>
            <select value={rack.id} onChange={(e) => setActive(e.target.value)}>
              {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <button type="button" className="btn" onClick={download} disabled={!cables.length}>Kabelliste CSV</button>
          <button type="button" className="btn primary" onClick={() => setEditing(newCable())}><Icon name="plus" /> Kabel</button>
        </div>
      </header>

      <div className="kpis">
        <div className="kpi"><span>Kabel</span><b>{cables.length}</b><small>{cables.filter((c) => cableKind(c) === 'data').length} Daten, {cables.filter((c) => cableKind(c) === 'power').length} Strom</small></div>
        <div className="kpi"><span>Gesamtlänge</span><b>{fmt1(totalLen)} m</b></div>
        <div className="kpi"><span>Belegte Ports</span><b>{used.size}</b></div>
      </div>

      <div className="cable-grid">
        <div className="card table-wrap">
          <div className="filters" style={{ padding: '12px 12px 0' }}>
            <input type="search" placeholder="Nummer, Gerät, Kabelweg suchen…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Kabel suchen" />
          </div>
          <table className="table compact">
            <thead><tr><th>Nr.</th><th>Typ</th><th>Von</th><th>Nach</th><th className="num">Länge</th><th className="num">VLAN</th><th>Kabelweg</th><th /></tr></thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className={c.id === highlight ? 'selected-row' : ''} onMouseEnter={() => setHighlight(c.id)} onMouseLeave={() => setHighlight(null)}>
                  <td><span className="tc-dot" style={{ background: c.color }} /> <strong>{c.number}</strong></td>
                  <td>{CABLE_TYPES[c.type].label}</td>
                  <td>{endLabel(rack, lookup, c.from)}</td>
                  <td>{endLabel(rack, lookup, c.to)}</td>
                  <td className="num">{c.lengthM != null ? `${fmt1(c.lengthM)} m` : '–'}</td>
                  <td className="num">{c.vlan ?? '–'}</td>
                  <td>{c.route ?? <span className="muted">–</span>}</td>
                  <td className="actions">
                    <button type="button" className="icon-btn" aria-label={`Kabel ${c.number} bearbeiten`} title="Bearbeiten" onClick={() => setEditing({ ...c })}><Icon name="edit" /></button>
                    <button type="button" className="icon-btn danger" aria-label={`Kabel ${c.number} löschen`} title="Löschen" onClick={() => { if (window.confirm(`Kabel ${c.number} löschen?`)) removeCable(rack.id, c.id) }}><Icon name="trash" /></button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={8} className="muted">{cables.length ? 'Keine Treffer.' : 'Noch keine Kabel erfasst. Lege eines an oder klicke unten auf einen freien Port.'}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card viewport cable-viewport">
          <Suspense fallback={<div className="canvas-fallback">3D-Ansicht wird geladen…</div>}>
            <RackScene rack={rack} lookup={lookup} selectedId={null} doorsOpen showSideWalls={false} errorDeviceIds={new Set()} onSelect={select} showCables highlightCableId={highlight} />
          </Suspense>
        </div>
      </div>

      {pd && pdHw && (
        <div className="card">
          <div className="row">
            <h3 style={{ margin: 0 }}>Portbelegung</h3>
            <select value={pd.id} onChange={(e) => setPortDevice(e.target.value)} aria-label="Gerät für Portbelegung">
              {portDevices.map((d) => <option key={d.id} value={d.id}>U{d.positionU} · {deviceName(d, lookup(d.hardwareId))}</option>)}
            </select>
          </div>
          <div className="port-grid" role="list">
            {portsFor(pdHw, 'data').map((p) => {
              const c = used.get(`${pd.id}#${p}`)
              const other = c ? (c.from.deviceId === pd.id && c.from.port === p ? c.to : c.from) : null
              return (
                <button
                  key={p} type="button" role="listitem"
                  className={`port${c ? ' used' : ''}`}
                  style={c ? { borderColor: c.color, boxShadow: `inset 0 -3px 0 ${c.color}` } : undefined}
                  title={c && other ? `${c.number} → ${endLabel(rack, lookup, other)}` : `Port ${p} frei – klicken, um ein Kabel anzulegen`}
                  onMouseEnter={() => c && setHighlight(c.id)}
                  onMouseLeave={() => setHighlight(null)}
                  onClick={() => setEditing(c ? { ...c } : newCable({ deviceId: pd.id, port: p }))}
                >
                  {p}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {editing && <CableForm rack={rack} lookup={lookup} initial={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function CableForm({ rack, lookup, initial, onClose }: { rack: Rack; lookup: HardwareLookup; initial: Cable; onClose: () => void }) {
  const save = useRackStore((s) => s.saveCable)
  const [c, setC] = useState<Cable>(initial)
  const [error, setError] = useState<string | null>(null)
  const kind = cableKind(c)
  const used = portUsage((rack.cables ?? []).filter((x) => x.id !== c.id))

  const endField = (which: 'from' | 'to', label: string) => {
    const end = c[which]
    const dev = rack.devices.find((d) => d.id === end.deviceId)
    const ports = portsFor(dev ? lookup(dev.hardwareId) : undefined, kind)
    const candidates = rack.devices.filter((d) => portsFor(lookup(d.hardwareId), kind).length > 0)
    return (
      <fieldset className="end-field">
        <legend>{label}</legend>
        <select value={end.deviceId} onChange={(e) => setC({ ...c, [which]: { deviceId: e.target.value, port: '' } })} aria-label={`${label}: Gerät`}>
          <option value="">Gerät wählen…</option>
          {candidates.map((d) => <option key={d.id} value={d.id}>U{d.positionU} · {deviceName(d, lookup(d.hardwareId))}</option>)}
        </select>
        <select value={end.port} disabled={!dev} onChange={(e) => setC({ ...c, [which]: { ...end, port: e.target.value } })} aria-label={`${label}: Port`}>
          <option value="">Port…</option>
          {ports.map((p) => {
            const taken = used.get(`${end.deviceId}#${p}`)
            return <option key={p} value={p} disabled={!!taken}>{p}{taken ? ` (belegt: ${taken.number})` : ''}</option>
          })}
        </select>
      </fieldset>
    )
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form className="modal" role="dialog" aria-modal="true" aria-label="Kabel bearbeiten" onSubmit={(e) => {
        e.preventDefault()
        const r = save(rack.id, c)
        if (r.ok) onClose()
        else setError(r.reason)
      }}>
        <h2>{initial.id ? `Kabel ${initial.number} bearbeiten` : 'Neues Kabel'}</h2>
        <div className="form-grid">
          <label className="field"><span>Kabelnummer</span><input required value={c.number} onChange={(e) => setC({ ...c, number: e.target.value })} /></label>
          <label className="field"><span>Kabeltyp</span>
            <select value={c.type} onChange={(e) => {
              const type = e.target.value as CableType
              const switchesKind = CABLE_TYPES[type].data !== CABLE_TYPES[c.type].data
              setC({ ...c, type, ...(switchesKind ? { from: { ...c.from, port: '' }, to: { ...c.to, port: '' } } : {}) })
            }}>
              {Object.entries(CABLE_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="field"><span>Farbe</span>
            <select value={c.color} onChange={(e) => setC({ ...c, color: e.target.value })}>
              {COLORS.map(([hex, name]) => <option key={hex} value={hex}>{name}</option>)}
            </select>
          </label>
          {endField('from', 'Start')}
          {endField('to', 'Ende')}
          <label className="field"><span>Länge (m)</span><input type="number" min={0.1} max={500} step={0.1} value={c.lengthM ?? ''} onChange={(e) => setC({ ...c, lengthM: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
          {kind === 'data' && <label className="field"><span>VLAN</span><input type="number" min={1} max={4094} value={c.vlan ?? ''} onChange={(e) => setC({ ...c, vlan: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>}
          <label className="field wide"><span>Kabelweg</span><input value={c.route ?? ''} placeholder="z. B. rechte Kabelführung, oben" onChange={(e) => setC({ ...c, route: e.target.value })} /></label>
          <label className="field wide"><span>Notizen</span><input value={c.notes ?? ''} onChange={(e) => setC({ ...c, notes: e.target.value })} /></label>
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
