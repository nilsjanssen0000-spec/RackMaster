import type { CSSProperties } from 'react'
import { PanelResizer } from '../components/PanelResizer'
import { usePanelStore } from '../store/usePanelStore'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { HardwarePalette } from '../components/HardwarePalette'
import { Icon } from '../components/Icon'
import { RackElevation } from '../components/RackElevation'
import { SlotEditor } from '../components/SlotEditor'
import { ChassisEditor } from '../components/ChassisEditor'
import { isChassis } from '../domain/drives'
import { StorageDialog } from '../components/StorageDialog'
import { deviceHw } from '../domain/modules'
import { nextStorageIndex } from '../domain/roomLayout'
import { DeviceTooltip } from '../components/DeviceTooltip'
import { computePower, computeStats, deviceName, extendKind, usableDepthMm, validateRack } from '../domain/rackLogic'
import type { BaseType, DoorType, MountInch, Mounting, RackConfig, RackDepthMm, RackHeightU, RackWidthMm } from '../domain/types'
import { BASE_LABELS, CATEGORY_LABELS, DOOR_LABELS, RACK_DEPTHS_MM, RACK_HEIGHTS_U, RACK_WIDTHS_MM } from '../domain/types'
import { fmt1, fmtInt } from '../lib/format'
import { navigate } from '../lib/router'
import { useActiveRack, useHardwareLookup, useRackStore } from '../store/useRackStore'

const RackScene = lazy(() => import('../components/rack3d/RackScene').then((m) => ({ default: m.RackScene })))
const RoomScene = lazy(() => import('../components/rack3d/RoomScene').then((m) => ({ default: m.RoomScene })))

export function RackDesigner() {
  const rack = useActiveRack()
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const selectedId = useRackStore((s) => s.selectedDeviceId)
  const select = useRackStore((s) => s.selectDevice)
  const updateConfig = useRackStore((s) => s.updateConfig)
  const addDevice = useRackStore((s) => s.addDevice)
  const moveDevice = useRackStore((s) => s.moveDevice)
  const removeDevice = useRackStore((s) => s.removeDevice)
  const setLabel = useRackStore((s) => s.setDeviceLabel)
  const setExtended = useRackStore((s) => s.setDeviceExtended)
  const setSlot = useRackStore((s) => s.setDeviceSlot)
  const updateChassis = useRackStore((s) => s.updateChassis)
  const toggleExtend = (id: string) => {
    const d = rack?.devices.find((x) => x.id === id)
    if (rack && d) setExtended(rack.id, id, !d.extended)
  }
  const renameRack = useRackStore((s) => s.renameRack)
  const { lookup, all } = useHardwareLookup()
  const room = useRackStore((s) => s.room)
  const setRoom = useRackStore((s) => s.setRoom)
  const resetRoom = useRackStore((s) => s.resetRoom)
  // Steuerungshinweis im Raum: beim Betreten kurz zeigen, danach über „?“
  const [showHint, setShowHint] = useState(true)
  useEffect(() => {
    if (!room.enabled) return
    const t = setTimeout(() => setShowHint(false), 7000)
    return () => clearTimeout(t)
  }, [room.enabled])

  const [doorsOpen, setDoorsOpen] = useState(false)
  const [moveMode, setMoveMode] = useState(false)
  const setRackPlacement = useRackStore((s) => s.setRackPlacement)
  const createRack = useRackStore((s) => s.createRack)
  const [storageOpen, setStorageOpen] = useState(false)
  const panelW = usePanelStore((s) => s.widths)
  const panelsHidden = usePanelStore((s) => s.studioPanelsHidden)
  const togglePanels = usePanelStore((s) => s.toggleStudioPanels)
  const storageCount = useRackStore((s) => s.storage.length)
  const [showWalls, setShowWalls] = useState(true)
  const [tab, setTab] = useState<'config' | 'add'>('config')
  const [message, setMessage] = useState<string | null>(null)

  const warnings = useMemo(() => (rack ? validateRack(rack, lookup) : []), [rack, lookup])
  const errorIds = useMemo(() => new Set(warnings.filter((w) => w.deviceId).map((w) => w.deviceId!)), [warnings])

  if (!rack) {
    return (
      <section className="page">
        <div className="card empty">
          <p>Kein Schrank ausgewählt.</p>
          <button type="button" className="btn primary" onClick={() => navigate('dashboard')}>Zum Dashboard</button>
        </div>
      </section>
    )
  }

  const stats = computeStats(rack, lookup)
  const power = computePower(rack, lookup)
  const c = rack.config
  const selected = rack.devices.find((d) => d.id === selectedId)
  const selectedHw = selected ? deviceHw(selected, lookup) : undefined
  const selectedBase = selected ? lookup(selected.hardwareId) : undefined

  const report = (r: { ok: boolean; reason?: string }) => setMessage(r.ok ? null : (r.reason ?? 'Aktion nicht möglich.'))
  const setCfg = <K extends keyof RackConfig>(k: K, v: RackConfig[K]) => report(updateConfig(rack.id, { [k]: v } as Partial<RackConfig>))
  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Number(v) || 0))

  return (
    <section className={`designer${panelsHidden ? ' panels-hidden' : ''}`} style={{ '--left-w': `${panelW.left}px`, '--right-w': `${panelW.right}px` } as CSSProperties}>
      <PanelResizer id="left" side="start" label="Konfigurationsleiste" />
      <PanelResizer id="right" side="end" label="Belegungsleiste" />
      {/* Linke Spalte: Konfiguration */}
      <aside className="panel config-panel" aria-label="Schrankkonfiguration und Hardware">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'config'} className={tab === 'config' ? 'active' : ''} onClick={() => setTab('config')}>Konfiguration</button>
          <button type="button" role="tab" aria-selected={tab === 'add'} className={tab === 'add' ? 'active' : ''} onClick={() => setTab('add')}>Hardware</button>
        </div>
        {tab === 'add' ? (
          <HardwarePalette all={all} mountInch={c.mountInch ?? 19} onAdd={(id) => report(addDevice(rack.id, id))} />
        ) : (
        <>
        <details className="section" open>
        <summary>Schrank</summary>
        <label className="field">
          <span>Bezeichnung</span>
          <input value={rack.name} onChange={(e) => renameRack(rack.id, e.target.value)} />
        </label>
        <label className="field">
          <span>Standort</span>
          <input value={rack.location} placeholder="z. B. Gebäude A, Raum 0.12" onChange={(e) => renameRack(rack.id, rack.name, e.target.value)} />
        </label>
        </details>

        <details className="section" open>
        <summary>Maße und Montage</summary>
        <div className="field-grid">
          <label className="field">
            <span>Höhe</span>
            <select value={c.heightU} onChange={(e) => setCfg('heightU', Number(e.target.value) as RackHeightU)}>
              {RACK_HEIGHTS_U.map((h) => <option key={h} value={h}>{h}U</option>)}
            </select>
          </label>
          <label className="field">
            <span>Breite</span>
            <select value={c.widthMm} onChange={(e) => setCfg('widthMm', Number(e.target.value) as RackWidthMm)}>
              {RACK_WIDTHS_MM.map((w) => <option key={w} value={w}>{w} mm</option>)}
            </select>
          </label>
          <label className="field">
            <span>Tiefe</span>
            <select value={c.depthMm} onChange={(e) => {
              const depth = Number(e.target.value) as RackDepthMm
              setCfg('depthMm', depth)
              if (c.frontRailOffsetMm + c.railSpacingMm > depth - 40) {
                updateConfig(rack.id, { railSpacingMm: Math.max(200, depth - c.frontRailOffsetMm - 80) })
              }
            }}>
              {RACK_DEPTHS_MM.map((d) => <option key={d} value={d}>{fmtInt(d)} mm</option>)}
            </select>
          </label>
          <label className="field">
            <span>Montage</span>
            <select value={c.mounting} onChange={(e) => setCfg('mounting', e.target.value as Mounting)}>
              <option value="floor">Freistehend</option>
              <option value="wall">Wandmontage</option>
            </select>
          </label>
        </div>
        <label className="field">
          <span>Einbaubreite</span>
          <select value={c.mountInch ?? 19} onChange={(e) => {
            const inch = Number(e.target.value) as MountInch
            updateConfig(rack.id, inch === 10 && c.widthMm > 400 ? { mountInch: inch, widthMm: 280 } : inch === 19 && c.widthMm < 500 ? { mountInch: inch, widthMm: 600 } : { mountInch: inch })
          }}>
            <option value={19}>19 Zoll (Standard)</option>
            <option value={10}>10 Zoll (Mini-Rack)</option>
          </select>
        </label>
        <p className="hint">Montagebreite: {(c.mountInch ?? 19) === 10 ? '10 Zoll (254 mm)' : '19 Zoll (482,6 mm)'}. Nutzbare Gerätetiefe: {fmtInt(usableDepthMm(c))} mm.</p>
        </details>

        <details className="section">
        <summary>Türen und Wände</summary>
        <div className="field-grid">
          <label className="field">
            <span>Fronttür</span>
            <select value={c.frontDoor} onChange={(e) => setCfg('frontDoor', e.target.value as DoorType)}>
              {Object.entries(DOOR_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Rücktür</span>
            <select value={c.rearDoor} onChange={(e) => setCfg('rearDoor', e.target.value as DoorType)}>
              {Object.entries(DOOR_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <div className="check-row">
          <label><input type="checkbox" checked={c.sideWallLeft} onChange={(e) => setCfg('sideWallLeft', e.target.checked)} /> Seitenwand links</label>
          <label><input type="checkbox" checked={c.sideWallRight} onChange={(e) => setCfg('sideWallRight', e.target.checked)} /> Seitenwand rechts</label>
        </div>
        </details>

        <details className="section">
        <summary>Schienen, Unterbau und Traglast</summary>
        <div className="field-grid">
          <label className="field">
            <span>Schiene vorn (mm)</span>
            <input type="number" min={20} max={300} step={5} value={c.frontRailOffsetMm} onChange={(e) => setCfg('frontRailOffsetMm', num(e.target.value, 20, Math.min(300, c.depthMm - c.railSpacingMm - 40)))} />
          </label>
          <label className="field">
            <span>Schienenabstand (mm)</span>
            <input type="number" min={200} step={5} value={c.railSpacingMm} onChange={(e) => setCfg('railSpacingMm', num(e.target.value, 200, c.depthMm - c.frontRailOffsetMm - 40))} />
          </label>
          {c.mounting === 'floor' && (
            <>
              <label className="field">
                <span>Unterbau</span>
                <select value={c.base} onChange={(e) => setCfg('base', e.target.value as BaseType)}>
                  {Object.entries(BASE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Höhe Unterbau (mm)</span>
                <input type="number" min={0} max={200} step={5} value={c.baseHeightMm} onChange={(e) => setCfg('baseHeightMm', num(e.target.value, 0, 200))} />
              </label>
            </>
          )}
          <label className="field">
            <span>Traglast (kg)</span>
            <input type="number" min={10} max={3000} step={10} value={c.maxLoadKg} onChange={(e) => setCfg('maxLoadKg', num(e.target.value, 10, 3000))} />
          </label>
        </div>
        </details>
        </>
        )}
      </aside>

      {/* Mitte: 3D-Ansicht */}
      <div className="viewport">
        <div className="viewport-toolbar">
          <div className="segmented" role="group" aria-label="Ansicht">
            <button type="button" className={!room.enabled ? 'active' : ''} aria-pressed={!room.enabled} onClick={() => setRoom({ enabled: false })}>Schrank</button>
            <button type="button" className={room.enabled ? 'active' : ''} aria-pressed={room.enabled} onClick={() => setRoom({ enabled: true })}>Im Raum</button>
          </div>
          <span className="toolbar-sep" aria-hidden="true" />
          <button type="button" className={`chip${panelsHidden ? ' on' : ''}`} onClick={togglePanels} aria-pressed={panelsHidden} title={panelsHidden ? 'Konfigurations- und Belegungsleiste einblenden' : 'Seitenleisten ausblenden: 3D-Ansicht in voller Breite'}>Leisten aus</button>
          <span className="toolbar-sep" aria-hidden="true" />
          <button type="button" className={`chip${doorsOpen ? ' on' : ''}`} onClick={() => setDoorsOpen((v) => !v)} aria-pressed={doorsOpen} title={doorsOpen ? 'Schranktüren schließen' : 'Schranktüren öffnen'}>Türen auf</button>
          <button type="button" className={`chip${!showWalls ? ' on' : ''}`} onClick={() => setShowWalls((v) => !v)} aria-pressed={!showWalls} title={showWalls ? 'Seitenwände ausblenden' : 'Seitenwände einblenden'}>Wände aus</button>
          {room.enabled && (
            <>
              <span className="toolbar-sep" aria-hidden="true" />
              <button type="button" className={`chip${room.serverDoor ? ' on' : ''}`} onClick={() => setRoom({ serverDoor: !room.serverDoor })} aria-pressed={!!room.serverDoor} title="Glastür zum Serverraum (auch per Klick auf die Tür)">Serverraum-Tür</button>
              <button type="button" className={`chip${moveMode ? ' on' : ''}`} onClick={() => setMoveMode((v) => !v)} aria-pressed={moveMode} title="Schränke mit der Maus im Raum verschieben">Verschieben</button>
              <button type="button" className={`chip icon-chip${showHint ? ' on' : ''}`} onClick={() => setShowHint((v) => !v)} aria-pressed={showHint} title="Steuerung im Raum anzeigen" aria-label="Steuerung anzeigen">?</button>
            </>
          )}
        </div>
        {room.enabled && moveMode && (
          <div className="move-bar glass" role="group" aria-label="Schrank im Raum">
            <span>Schrank ziehen: rastet im Serverraum ein oder steht frei im Raum · <b>{rack.name}</b></span>
            {rack.placement?.mode === 'slot' && rack.placement.niche === 2 ? (
              <button type="button" className="chip" onClick={() => setRackPlacement(rack.id, undefined)} title="Schrank zurück in den Serverraum stellen">In den Serverraum</button>
            ) : (
              <button type="button" className="chip" disabled={nextStorageIndex(racks, rack.id) === null} onClick={() => {
                const i = nextStorageIndex(racks, rack.id)
                if (i !== null) setRackPlacement(rack.id, { mode: 'slot', niche: 2, index: i })
              }} title="Schrank in den Speicherraum auf der Galerie stellen (eine Reihe, 5 Plätze)">In den Speicherraum</button>
            )}
            <button type="button" className="chip" disabled={rack.placement?.mode !== 'free'} onClick={() => {
              const p = rack.placement
              if (p?.mode === 'free') setRackPlacement(rack.id, { ...p, rotDeg: (p.rotDeg + 90) % 360 })
            }}>Drehen 90°</button>
            <button type="button" className="chip" disabled={!rack.placement} onClick={() => setRackPlacement(rack.id, undefined)}>Automatisch platzieren</button>
            <button type="button" className="chip" onClick={() => setActive(createRack(`Schrank ${racks.length + 1}`, { ...rack.config }))}>+ Neuer Schrank</button>
            <button type="button" className="chip" onClick={resetRoom} title="Raumeinstellungen zurücksetzen">Raum zurücksetzen</button>
          </div>
        )}
        {room.enabled && !moveMode && showHint && (
          <div className="walk-hint glass" aria-live="polite">
            <b>W A S D</b> laufen · <b>Maus ziehen</b> umsehen · <b>Q/E</b> drehen · <b>Shift</b> schneller
          </div>
        )}
        <Suspense fallback={<div className="canvas-fallback">3D-Ansicht wird geladen…</div>}>
          {room.enabled
            ? <RoomScene room={room} racks={racks} onActivate={setActive} moveMode={moveMode} onPlace={(id, p) => { setRackPlacement(id, p); return { ok: true } }} onOpenStorage={() => setStorageOpen(true)} storageCount={storageCount} rack={rack} lookup={lookup} selectedId={selectedId} doorsOpen={doorsOpen} showSideWalls={showWalls} errorDeviceIds={errorIds} onSelect={select} onToggleExtend={toggleExtend} />
            : <RackScene rack={rack} lookup={lookup} selectedId={selectedId} doorsOpen={doorsOpen} showSideWalls={showWalls} errorDeviceIds={errorIds} onSelect={select} onToggleExtend={toggleExtend} />}
        </Suspense>
        <DeviceTooltip racks={racks} lookup={lookup} />
        {storageOpen && <StorageDialog onClose={() => setStorageOpen(false)} />}
        <div className="viewport-stats" aria-live="polite">
          <span><b>{stats.usedU}</b>/{c.heightU} U belegt</span>
          <span className={`pw-${power.status}`}><b>{fmtInt(power.totalW)}</b> W von {fmtInt(power.capacityW)} W</span>
          <span><b>{fmt1(stats.weightKg)}</b> kg</span>
          <span><b>{fmtInt(stats.heatBtuH)}</b> BTU/h</span>
        </div>
        {message && (
          <div className="toast" role="alert">
            <Icon name="warn" /> {message}
            <button type="button" className="icon-btn" onClick={() => setMessage(null)} aria-label="Meldung schließen">×</button>
          </div>
        )}
      </div>

      {/* Rechte Spalte: Belegung / Hinzufügen / Auswahl */}
      <aside className="panel side-panel" aria-label="Belegung und Geräte">
        <h3 className="panel-title">Belegung · {c.heightU}U</h3>

        {selected && (
          <div className="selection card">
            <div className="sel-head">
              <strong>{deviceName(selected, selectedHw)}</strong>
              {selectedHw && <span className="muted">{CATEGORY_LABELS[selectedHw.category]} · {selectedHw.heightU}U · {selectedHw.powerW} W · {fmt1(selectedHw.weightKg)} kg</span>}
            </div>
            <label className="field">
              <span>Bezeichnung (Hostname)</span>
              <input value={selected.label ?? ''} placeholder={selectedHw ? `${selectedHw.manufacturer} ${selectedHw.model}` : ''} onChange={(e) => setLabel(rack.id, selected.id, e.target.value)} />
            </label>
            <div className="sel-actions">
              <label className="field inline">
                <span>Position U</span>
                <input type="number" min={1} max={c.heightU} value={selected.positionU} onChange={(e) => report(moveDevice(rack.id, selected.id, Number(e.target.value)))} />
              </label>
              <button type="button" className="icon-btn" title="Eine HE nach oben" aria-label="Eine Höheneinheit nach oben" onClick={() => report(moveDevice(rack.id, selected.id, selected.positionU + 1))}><Icon name="up" /></button>
              <button type="button" className="icon-btn" title="Eine HE nach unten" aria-label="Eine Höheneinheit nach unten" onClick={() => report(moveDevice(rack.id, selected.id, selected.positionU - 1))}><Icon name="down" /></button>
              <button type="button" className="btn danger" onClick={() => removeDevice(rack.id, selected.id)}><Icon name="trash" /> Entfernen</button>
            </div>
            {selectedHw && extendKind(selectedHw) && (
              <button type="button" className={`btn extend-btn${selected.extended ? ' on' : ''}`} aria-pressed={!!selected.extended} onClick={() => setExtended(rack.id, selected.id, !selected.extended)}>
                {selected.extended ? 'Einschieben' : extendKind(selectedHw) === 'drawer' ? 'Schublade ausziehen' : 'Fachboden ausziehen'}
              </button>
            )}
            {selectedBase?.bay && (
              <SlotEditor device={selected} bay={selectedBase} all={all} lookup={lookup} onChange={(i, e) => setSlot(rack.id, selected.id, i, e)} />
            )}
            {selectedBase && isChassis(selectedBase) && (
              <ChassisEditor device={selected} hw={selectedBase} all={all} lookup={lookup} onChange={(p) => updateChassis(rack.id, selected.id, p)} />
            )}
            {selectedHw?.estimated && <p className="hint">Technische Werte geschätzt (Planungs-Richtwerte).</p>}
          </div>
        )}

        <RackElevation
            rack={rack}
            lookup={lookup}
            selectedId={selectedId}
            errorIds={errorIds}
            onSelect={select}
            onDropHardware={(id, u) => {
              const hw = lookup(id)
              const pos = hw ? Math.min(u, c.heightU - hw.heightU + 1) : u
              report(addDevice(rack.id, id, pos))
            }}
            onDropDevice={(id, u) => {
              const d = rack.devices.find((x) => x.id === id)
              const hw = d && lookup(d.hardwareId)
              const pos = hw ? Math.min(u, c.heightU - hw.heightU + 1) : u
              report(moveDevice(rack.id, id, pos))
            }}
          />

        {warnings.length > 0 && (
          <details className="warnings section" open={warnings.some((w) => w.level === 'error')}>
            <summary>Hinweise ({warnings.length})</summary>
            <ul>
              {warnings.map((w, i) => (
                <li key={i} className={w.level}>
                  {w.deviceId ? <button type="button" className="link" onClick={() => select(w.deviceId!)}>{w.message}</button> : w.message}
                </li>
              ))}
            </ul>
          </details>
        )}
      </aside>
    </section>
  )
}
