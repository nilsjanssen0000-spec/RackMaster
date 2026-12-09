import type { FormEvent } from 'react'
import { Suspense, lazy, useMemo, useState } from 'react'
import { addressConflicts, isValidIPv4, portUsage, portsFor, normalizeMac, parseVlanList, vlanMembers } from '../domain/cabling'
import type { HardwareLookup } from '../domain/rackLogic'
import { deviceName } from '../domain/rackLogic'
import { ipReport, toCsv } from '../domain/reports'
import type { TopoNode } from '../domain/topology'
import { LAYERS, NODE_H, NODE_W, buildTopology, subnets, unconnected } from '../domain/topology'
import type { PlacedDevice, Rack } from '../domain/types'
import { CABLE_TYPES } from '../domain/types'
import { navigate } from '../lib/router'
import { useActiveRack, useHardwareLookup, useRackStore } from '../store/useRackStore'

const RackScene = lazy(() => import('../components/rack3d/RackScene').then((m) => ({ default: m.RackScene })))

const LAYER_COLORS = ['#ff8c1a', '#4f7cff', '#9aa4b2', '#34c37a'] as const

const short = (s: string, max = 22) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

export function NetworkPlanner() {
  const rack = useActiveRack()
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const { lookup } = useHardwareLookup()
  const [selected, setSelected] = useState<string | null>(null)
  const [vlanFilter, setVlanFilter] = useState<number | null>(null)

  const topo = useMemo(() => (rack ? buildTopology(rack, lookup, 880) : null), [rack, lookup])
  const conflicts = useMemo(() => addressConflicts(racks), [racks])
  const vlans = useMemo(() => (rack ? vlanMembers(rack) : new Map<number, Set<string>>()), [rack])
  const nets = useMemo(() => (rack ? subnets(rack) : []), [rack])

  if (!rack || !topo) return <section className="page"><div className="card empty">Kein Schrank vorhanden.</div></section>

  const nodeById = new Map(topo.nodes.map((n) => [n.id, n]))
  const sel = selected ? nodeById.get(selected) ?? null : null
  const conflictIds = new Set(conflicts.flatMap((c) => c.devices.filter((d) => d.rack.id === rack.id).map((d) => d.device.id)))
  const vlanSet = vlanFilter !== null ? vlans.get(vlanFilter) ?? new Set<string>() : null
  const loose = unconnected(topo)

  const download = () => {
    const blob = new Blob([toCsv(ipReport(rack, lookup))], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'ip-liste.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const edgeActive = (a: string, b: string, edgeVlans: number[]) => {
    if (sel) return a === sel.id || b === sel.id
    if (vlanFilter !== null) return edgeVlans.includes(vlanFilter) || (vlanSet!.has(a) && vlanSet!.has(b))
    return true
  }
  const nodeActive = (n: TopoNode) => {
    if (sel) return n.id === sel.id || topo.edges.some((e) => (e.a === sel.id && e.b === n.id) || (e.b === sel.id && e.a === n.id))
    if (vlanSet) return vlanSet.has(n.id)
    return true
  }

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Network Planner</h1>
          <p className="muted">Topologie aus der Verkabelung, IP- und MAC-Adressen, VLANs und Adresskonflikte.</p>
        </div>
        <div className="row gap">
          <label className="field inline">
            <span>Schrank</span>
            <select value={rack.id} onChange={(e) => { setActive(e.target.value); setSelected(null); setVlanFilter(null) }}>
              {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <button type="button" className="btn" onClick={download} disabled={!topo.nodes.length}>IP-Liste CSV</button>
        </div>
      </header>

      <div className="kpis">
        <div className="kpi"><span>Netzwerkgeräte</span><b>{topo.nodes.length}</b><small>Geräte mit Datenports</small></div>
        <div className="kpi"><span>Verbindungen</span><b>{topo.edges.length}</b><small>{topo.edges.reduce((s, e) => s + e.cableIds.length, 0)} Datenkabel</small></div>
        <div className="kpi"><span>VLANs</span><b>{vlans.size}</b><small>{nets.length} IP-Netze</small></div>
        <div className="kpi"><span>Adresskonflikte</span><b className={conflicts.length ? 'text-err' : 'text-ok'}>{conflicts.length}</b><small>über alle Schränke</small></div>
      </div>

      {(conflicts.length > 0 || loose.length > 0) && (
        <div className="card warnings net-warnings">
          <ul>
            {conflicts.map((c) => (
              <li key={`${c.kind}-${c.value}`} className="error">
                {c.kind === 'ip' ? 'IP-Adresse' : 'MAC-Adresse'} <strong>{c.value}</strong> mehrfach vergeben: {c.devices.map((d) => `${deviceName(d.device, lookup(d.device.hardwareId))}${d.rack.id !== rack.id ? ` (${d.rack.name})` : ''}`).join(', ')}
              </li>
            ))}
            {loose.length > 0 && (
              <li>Ohne Datenkabel: {loose.map((n) => n.name).join(', ')}. Verbindungen legst du im Cable Manager an.</li>
            )}
          </ul>
        </div>
      )}

      <div className="net-grid">
        <div className="card net-canvas">
          <div className="row net-toolbar">
            <div className="legend">
              {topo.columns.map((c) => <span key={c.layer}><i style={{ background: LAYER_COLORS[c.layer] }} />{LAYERS[c.layer]}</span>)}
            </div>
            {vlanFilter !== null && <button type="button" className="btn small" onClick={() => setVlanFilter(null)}>VLAN-Filter {vlanFilter} aufheben</button>}
          </div>
          {topo.nodes.length === 0 ? (
            <p className="muted">In diesem Schrank sind keine Geräte mit Datenports eingebaut.</p>
          ) : (
            <div className="net-scroll">
              <svg width="100%" style={{ maxWidth: topo.width, minWidth: 640 }} viewBox={`0 0 ${topo.width} ${topo.height}`} role="img" aria-label={`Netzwerktopologie ${rack.name}`} onClick={() => setSelected(null)}>
                {topo.columns.map((c) => (
                  <text key={c.layer} x={c.x} y={22} className="net-row-label">{LAYERS[c.layer]}</text>
                ))}
                {topo.edges.map((e) => {
                  const a = nodeById.get(e.a)!
                  const b = nodeById.get(e.b)!
                  const [left, right] = a.x <= b.x ? [a, b] : [b, a]
                  const sameCol = left.x === right.x
                  const x1 = left.x + NODE_W / 2
                  const x2 = sameCol ? right.x + NODE_W / 2 : right.x - NODE_W / 2
                  const bend = sameCol ? 50 : (x2 - x1) / 2
                  const d = sameCol
                    ? `M ${x1} ${left.y} C ${x1 + bend} ${left.y}, ${x2 + bend} ${right.y}, ${x2} ${right.y}`
                    : `M ${x1} ${left.y} C ${x1 + bend} ${left.y}, ${x2 - bend} ${right.y}, ${x2} ${right.y}`
                  const active = edgeActive(e.a, e.b, e.vlans)
                  const label = [e.cableIds.length > 1 ? `${e.cableIds.length}×` : '', e.vlans.length ? `VLAN ${e.vlans.join(',')}` : ''].filter(Boolean).join(' ')
                  return (
                    <g key={e.key} className={`net-edge${active ? '' : ' dim'}`}>
                      <title>{(rack.cables ?? []).filter((c) => e.cableIds.includes(c.id)).map((c) => `${c.number} (${CABLE_TYPES[c.type].label})`).join(', ')}</title>
                      <path d={d} stroke={e.color} strokeWidth={Math.min(2 + e.cableIds.length, 7)} fill="none" />
                      {label && (sameCol
                        ? <text x={x2 + bend * 0.8} y={(left.y + right.y) / 2 + 3} className="net-edge-label" textAnchor="start">{label}</text>
                        : <text x={x2 - 8} y={right.y - 8} className="net-edge-label" textAnchor="end">{label}</text>)}
                    </g>
                  )
                })}
                {topo.nodes.map((n) => {
                  const ip = n.device.network?.ipAddress
                  const conflict = conflictIds.has(n.id)
                  return (
                    <g
                      key={n.id}
                      className={`net-node${n.id === selected ? ' selected' : ''}${nodeActive(n) ? '' : ' dim'}${conflict ? ' conflict' : ''}`}
                      transform={`translate(${n.x - NODE_W / 2} ${n.y - NODE_H / 2})`}
                      tabIndex={0} role="button" aria-label={`${n.name}${ip ? `, ${ip}` : ''}`}
                      onClick={(ev) => { ev.stopPropagation(); setSelected(n.id) }}
                      onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSelected(n.id) } }}
                    >
                      <rect width={NODE_W} height={NODE_H} rx={8} style={{ stroke: conflict ? 'var(--err)' : LAYER_COLORS[n.layer] }} />
                      <rect width={4} height={NODE_H - 12} x={6} y={6} rx={2} fill={LAYER_COLORS[n.layer]} />
                      <text x={16} y={19} className="net-node-name">{short(n.name, 22)}</text>
                      <text x={16} y={35} className="net-node-meta">{ip ?? `U${n.device.positionU} · ${n.hw?.type ?? ''}`}</text>
                    </g>
                  )
                })}
              </svg>
            </div>
          )}
        </div>

        <div className="card net-side">
          <div className="net-3d">
            <Suspense fallback={<div className="canvas-fallback">3D-Ansicht wird geladen…</div>}>
              <RackScene rack={rack} lookup={lookup} selectedId={sel?.id ?? null} doorsOpen showSideWalls={false} errorDeviceIds={conflictIds} onSelect={(id) => setSelected(id && nodeById.has(id) ? id : null)} showCables />
            </Suspense>
          </div>
          {sel ? <NodePanel key={sel.id} rack={rack} node={sel} lookup={lookup} onClose={() => setSelected(null)} /> : (
            <div className="muted">
              <h2 style={{ color: 'var(--text)', marginBottom: 8 }}>Gerät auswählen</h2>
              <p>Klicke ein Gerät in der Topologie an, um IP-Adresse, MAC-Adresse und VLANs zu bearbeiten.</p>
              <p>Die Linien entstehen aus den Datenkabeln im Cable Manager, in deren Kabelfarbe. Mehrere Kabel zwischen zwei Geräten werden zu einer dickeren Linie zusammengefasst.</p>
            </div>
          )}
        </div>
      </div>

      <div className="net-tables">
        <div className="card table-wrap">
          <h3>VLANs</h3>
          <table className="table compact">
            <thead><tr><th className="num">VLAN</th><th>Geräte</th><th>Netz</th></tr></thead>
            <tbody>
              {[...vlans.entries()].map(([v, ids]) => (
                <tr key={v} className={v === vlanFilter ? 'selected-row' : ''} onClick={() => { setSelected(null); setVlanFilter(v === vlanFilter ? null : v) }} style={{ cursor: 'pointer' }} title="Klicken, um das VLAN in der Topologie hervorzuheben">
                  <td className="num"><strong>{v}</strong></td>
                  <td>{[...ids].map((id) => nodeById.get(id)?.name ?? '?').join(', ')}</td>
                  <td>{nets.filter((n) => n.vlans.includes(v)).map((n) => n.subnet).join(', ') || <span className="muted">–</span>}</td>
                </tr>
              ))}
              {vlans.size === 0 && <tr><td colSpan={3} className="muted">Noch keine VLANs zugeordnet.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card table-wrap">
          <h3>IP-Netze</h3>
          <table className="table compact">
            <thead><tr><th>Netz</th><th className="num">Geräte</th><th>VLANs</th></tr></thead>
            <tbody>
              {nets.map((n) => (
                <tr key={n.subnet}><td><strong>{n.subnet}</strong></td><td className="num">{n.devices.length}</td><td>{n.vlans.join(', ') || <span className="muted">–</span>}</td></tr>
              ))}
              {nets.length === 0 && <tr><td colSpan={3} className="muted">Noch keine IP-Adressen mit Präfix (z. B. /24) erfasst.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card table-wrap">
        <h3>Adressliste</h3>
        <table className="table compact">
          <thead><tr><th className="num">HE</th><th>Gerät</th><th>Ebene</th><th>IP-Adresse</th><th>MAC-Adresse</th><th>VLANs</th><th className="num">Datenkabel</th></tr></thead>
          <tbody>
            {[...topo.nodes].sort((a, b) => b.device.positionU - a.device.positionU).map((n) => (
              <tr key={n.id} className={n.id === selected ? 'selected-row' : ''} onClick={() => setSelected(n.id)} style={{ cursor: 'pointer' }}>
                <td className="num">{n.device.positionU}</td>
                <td>{n.name}</td>
                <td><span className="tc-dot" style={{ background: LAYER_COLORS[n.layer] }} /> {LAYERS[n.layer]}</td>
                <td>{n.device.network?.ipAddress ?? <span className="muted">–</span>}{conflictIds.has(n.id) && <span className="pill error small">Konflikt</span>}</td>
                <td className="mono">{n.device.network?.macAddress ?? <span className="muted">–</span>}</td>
                <td>{n.device.network?.vlans?.join(', ') ?? <span className="muted">–</span>}</td>
                <td className="num">{n.links}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function NodePanel({ rack, node, lookup, onClose }: { rack: Rack; node: TopoNode; lookup: HardwareLookup; onClose: () => void }) {
  const setNetwork = useRackStore((s) => s.setNetwork)
  const selectDevice = useRackStore((s) => s.selectDevice)
  const used = portUsage(rack.cables ?? [])
  const net = node.device.network
  const [ip, setIp] = useState(net?.ipAddress ?? '')
  const [mac, setMac] = useState(net?.macAddress ?? '')
  const [vlanText, setVlanText] = useState(net?.vlans?.join(', ') ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const links = (rack.cables ?? []).filter((c) => CABLE_TYPES[c.type].data && (c.from.deviceId === node.id || c.to.deviceId === node.id))
  const other = (d: PlacedDevice | undefined) => (d ? deviceName(d, lookup(d.hardwareId)) : '?')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSaved(false)
    if (ip.trim() && !isValidIPv4(ip)) return setError('IP-Adresse ungültig. Beispiel: 10.0.10.15/24')
    const normMac = mac.trim() ? normalizeMac(mac) : undefined
    if (normMac === null) return setError('MAC-Adresse ungültig. Beispiel: a4:bf:01:2c:10:11')
    const list = parseVlanList(vlanText)
    if (list === null) return setError('VLANs ungültig. Erlaubt sind 1–4094, z. B. „10, 20, 30-32“.')
    setError(null)
    setNetwork(rack.id, node.id, { ipAddress: ip, macAddress: normMac, vlans: list })
    if (normMac) setMac(normMac)
    setVlanText(list.join(', '))
    setSaved(true)
  }

  return (
    <form onSubmit={submit}>
      <div className="row">
        <div className="sel-head">
          <h2>{node.name}</h2>
          <span className="muted">U{node.device.positionU} · {node.hw?.type} · {LAYERS[node.layer]} · {node.hw?.networkPorts ?? 0} Ports</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Auswahl schließen" onClick={onClose}>✕</button>
      </div>
      <label className="field"><span>IP-Adresse (mit Präfix)</span><input value={ip} placeholder="10.0.10.15/24" onChange={(e) => { setIp(e.target.value); setSaved(false) }} /></label>
      <label className="field"><span>MAC-Adresse</span><input className="mono" value={mac} placeholder="aa:bb:cc:dd:ee:ff" onChange={(e) => { setMac(e.target.value); setSaved(false) }} /></label>
      <label className="field"><span>VLANs</span><input value={vlanText} placeholder="10, 20, 30-32" onChange={(e) => { setVlanText(e.target.value); setSaved(false) }} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {saved && <p className="text-ok" role="status">Gespeichert.</p>}
      <div className="row gap end">
        <button type="button" className="btn" onClick={() => { selectDevice(node.id); navigate('designer') }}>Im Rack Designer zeigen</button>
        <button type="submit" className="btn primary">Speichern</button>
      </div>

      <h3>Ports</h3>
      <div className="port-grid net-ports">
        {portsFor(node.hw, 'data').map((p) => {
          const c = used.get(`${node.id}#${p}`)
          const theirs = c ? (c.from.deviceId === node.id && c.from.port === p ? c.to : c.from) : null
          return (
            <span key={p} className={`port${c ? ' used' : ''}`} style={c ? { borderColor: c.color, boxShadow: `inset 0 -3px 0 ${c.color}` } : undefined}
              title={c && theirs ? `Port ${p}: ${c.number} → ${other(rack.devices.find((d) => d.id === theirs.deviceId))} · ${theirs.port}${c.vlan !== undefined ? ` (VLAN ${c.vlan})` : ''}` : `Port ${p} frei`}>
              {p}
            </span>
          )
        })}
      </div>
      <p className="muted small">{links.length} von {node.hw?.networkPorts ?? 0} Ports belegt. Kabel und Patchfeld-Belegung bearbeitest du im Cable Manager.</p>

      <h3>Verbindungen ({links.length})</h3>
      {links.length === 0 ? <p className="muted">Keine Datenkabel an diesem Gerät.</p> : (
        <ul className="net-links">
          {links.map((c) => {
            const mine = c.from.deviceId === node.id ? c.from : c.to
            const theirs = c.from.deviceId === node.id ? c.to : c.from
            return (
              <li key={c.id}>
                <span className="tc-dot" style={{ background: c.color }} />
                <strong>{c.number}</strong> Port {mine.port} → {other(rack.devices.find((d) => d.id === theirs.deviceId))} · {theirs.port}
                {c.vlan !== undefined && <span className="pill small">VLAN {c.vlan}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </form>
  )
}
