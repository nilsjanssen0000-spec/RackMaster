import { useMemo, useState } from 'react'
import { CHASSIS_LABELS, CHASSIS_MAX, DRIVE_FORM_LABELS, PART_KIND_LABELS, RAID_LABELS, chassisOf, defaultChassis, deviceStorage, driveFits, driveSlots, partUsage, validateChassis } from '../domain/drives'
import type { HardwareLookup } from '../domain/rackLogic'
import type { ChassisSpec, DriveForm, HardwareModel, PartEntry, PartKind, PlacedDevice, RaidLevel } from '../domain/types'
import { fmt1 } from '../lib/format'
import type { Result } from '../store/useRackStore'

type Patch = Partial<Pick<PlacedDevice, 'chassis' | 'drives' | 'parts' | 'raid' | 'usedTB'>>

const FORMS: DriveForm[] = ['3.5', '2.5', 'm2']
const tb = (v: number) => `${fmt1(v)} TB`

/**
 * Server- oder Speichergehäuse bestücken: Laufwerksschächte (Schächte anklicken, dann Laufwerk wählen),
 * RAID und belegter Speicher, Komponenten mit Anzahl und die Ausstattung des Gehäuses selbst.
 */
export function ChassisEditor({ device, hw, all, lookup, onChange }: {
  device: PlacedDevice
  hw: HardwareModel
  all: HardwareModel[]
  lookup: HardwareLookup
  onChange: (patch: Patch) => Result
}) {
  const [error, setError] = useState<string | null>(null)
  const [pick, setPick] = useState<{ form: DriveForm; idx: number[] } | null>(null)
  const [kind, setKind] = useState<PartKind>('cpu')
  const c = chassisOf(device, hw)
  const slots = driveSlots(device, hw)
  const st = deviceStorage(device, lookup)
  const use = partUsage(device, lookup)
  const drives = useMemo(() => all.filter((m) => m.drive), [all])
  const parts = useMemo(() => all.filter((m) => m.part), [all])
  const warnings = validateChassis(device, hw, lookup)
  const apply = (p: Patch) => {
    const r = onChange(p)
    setError(r.ok ? null : r.reason)
    return r.ok
  }

  const setDrives = (form: DriveForm, idx: number[], id: string | null) => {
    const list = [...slots[form]]
    for (const i of idx) list[i] = id
    if (apply({ drives: { ...device.drives, [form]: list } })) setPick(null)
  }
  const toggleBay = (form: DriveForm, i: number) => {
    setPick((p) => {
      if (!p || p.form !== form) return { form, idx: [i] }
      const idx = p.idx.includes(i) ? p.idx.filter((x) => x !== i) : [...p.idx, i]
      return idx.length ? { form, idx } : null
    })
  }
  const fitting = (form: DriveForm) => drives.filter((d) => driveFits(form, d) === null)
  const grouped = (list: HardwareModel[]) => {
    const m = new Map<string, HardwareModel[]>()
    for (const x of list) m.set(x.manufacturer, [...(m.get(x.manufacturer) ?? []), x])
    return [...m.entries()]
  }
  const driveLabel = (d: HardwareModel) => `${d.model} · ${d.drive!.kind} ${d.drive!.iface}`

  const setParts = (list: PartEntry[]) => apply({ parts: list })
  const partList = device.parts ?? []
  const limit = (k: PartKind) => (k === 'cpu' ? `${use.cpu}/${c.cpu}` : k === 'ram' ? `${use.dimm}/${c.dimm}` : `${use.pcie}/${c.pcie}`)

  const setSpec = (k: keyof ChassisSpec, v: number) => {
    const next = { ...device.chassis, [k]: Math.max(0, Math.min(CHASSIS_MAX[k], Math.round(v))) }
    apply({ chassis: next })
  }
  const def = defaultChassis(hw)

  return (
    <div className="chassis-editor">
      <h4>Gehäuse bestücken</h4>
      <div className="chassis-sum">
        <div><span className="muted tiny">Roh</span><b>{tb(st.rawTB)}</b></div>
        <div><span className="muted tiny">Nutzbar</span><b>{tb(st.usableTB)}</b></div>
        <div><span className="muted tiny">Belegt</span><b>{st.utilization === null ? '–' : `${Math.round(st.utilization * 100)} %`}</b></div>
      </div>
      {st.utilization !== null && (
        <div className="chassis-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, st.utilization * 100)}%` }} className={st.utilization > 0.85 ? 'hot' : ''} /></div>
      )}

      <details className="section" open>
        <summary>Laufwerke · {st.usedBays}/{st.bays} Schächte · {st.hdd} HDD, {st.ssd} SSD</summary>
        {FORMS.filter((f) => slots[f].length > 0).map((f) => {
          const list = slots[f]
          const used = list.filter(Boolean).length
          const free = list.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0)
          const sel = pick?.form === f ? pick.idx : []
          const target = sel.length ? sel : free
          return (
            <div key={f} className="bay-group">
              <div className="row">
                <span className="tiny"><b>{DRIVE_FORM_LABELS[f]}-Schächte</b> · {used}/{list.length}</span>
                {sel.length > 0 && <button type="button" className="btn small ghost" onClick={() => setPick(null)}>Auswahl aufheben</button>}
              </div>
              <div className={`bay-grid f${f.replace('.', '')}`} role="group" aria-label={`${DRIVE_FORM_LABELS[f]}-Schächte`}>
                {list.map((id, i) => {
                  const d = id ? lookup(id) : undefined
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`bay${d ? ` on ${d.drive?.kind === 'HDD' ? 'hdd' : 'ssd'}` : ''}${sel.includes(i) ? ' sel' : ''}`}
                      aria-pressed={sel.includes(i)}
                      title={d ? `Schacht ${i + 1}: ${d.manufacturer} ${d.model}` : `Schacht ${i + 1}: leer`}
                      onClick={() => toggleBay(f, i)}
                    >
                      {d ? fmt1(d.drive!.capacityTB) : i + 1}
                    </button>
                  )
                })}
              </div>
              <div className="row">
                <select
                  aria-label={`Laufwerk für ${sel.length ? 'markierte' : 'freie'} ${DRIVE_FORM_LABELS[f]}-Schächte`}
                  value=""
                  disabled={!target.length}
                  onChange={(e) => e.target.value && setDrives(f, target, e.target.value)}
                >
                  <option value="">{sel.length ? `${sel.length} markierte Schächte bestücken…` : free.length ? `${free.length} freie Schächte füllen…` : 'Alle Schächte belegt'}</option>
                  {grouped(fitting(f)).map(([maker, items]) => (
                    <optgroup key={maker} label={maker}>
                      {items.map((d) => <option key={d.id} value={d.id}>{driveLabel(d)}</option>)}
                    </optgroup>
                  ))}
                </select>
                {(sel.length > 0 ? sel.some((i) => list[i]) : used > 0) && (
                  <button type="button" className="btn small ghost" onClick={() => setDrives(f, sel.length ? sel : list.map((_, i) => i), null)}>{sel.length ? 'Leeren' : 'Alle leeren'}</button>
                )}
              </div>
            </div>
          )
        })}
        {st.bays === 0 && <p className="hint">Dieses Gehäuse hat keine Laufwerksschächte. Unter „Gehäuse anpassen“ lassen sich welche eintragen.</p>}
        <div className="form-grid two">
          <label>RAID (3,5"/2,5")
            <select value={device.raid ?? 'none'} onChange={(e) => apply({ raid: e.target.value as RaidLevel })}>
              {(Object.keys(RAID_LABELS) as RaidLevel[]).map((r) => <option key={r} value={r}>{RAID_LABELS[r]}</option>)}
            </select>
          </label>
          <label>Belegt (TB)
            <input type="number" min={0} step={0.1} value={device.usedTB ?? ''} placeholder="0" onChange={(e) => apply({ usedTB: e.target.value === '' ? undefined : Number(e.target.value) })} />
          </label>
        </div>
        <p className="hint">M.2-Laufwerke zählen einzeln (Cache/Boot), das RAID gilt für die Schächte vorn.</p>
      </details>

      <details className="section" open={partList.length > 0}>
        <summary>Komponenten · CPU {use.cpu}/{c.cpu} · RAM {use.dimm}/{c.dimm}{use.ramGB ? ` (${use.ramGB} GB)` : ''} · PCIe {use.pcie}/{c.pcie}</summary>
        {partList.length > 0 && (
          <ul className="part-list">
            {partList.map((p, i) => {
              const x = lookup(p.hardwareId)
              return (
                <li key={p.hardwareId}>
                  <span className="part-name"><span className="tiny muted">{x?.part ? PART_KIND_LABELS[x.part.kind] : ''}</span>{x ? `${x.manufacturer} ${x.model}` : 'Unbekannt'}</span>
                  <input type="number" min={1} max={64} aria-label="Anzahl" value={p.qty} onChange={(e) => setParts(partList.map((q, k) => (k === i ? { ...q, qty: Math.max(1, Number(e.target.value) || 1) } : q)))} />
                  <button type="button" className="btn small ghost" aria-label="Entfernen" onClick={() => setParts(partList.filter((_, k) => k !== i))}>✕</button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="row">
          <select aria-label="Art der Komponente" value={kind} onChange={(e) => setKind(e.target.value as PartKind)}>
            {(Object.keys(PART_KIND_LABELS) as PartKind[]).map((k) => <option key={k} value={k}>{PART_KIND_LABELS[k]} ({limit(k)})</option>)}
          </select>
          <select aria-label="Komponente hinzufügen" value="" onChange={(e) => {
            const id = e.target.value
            if (!id) return
            const has = partList.find((p) => p.hardwareId === id)
            setParts(has ? partList.map((p) => (p.hardwareId === id ? { ...p, qty: p.qty + 1 } : p)) : [...partList, { hardwareId: id, qty: 1 }])
          }}>
            <option value="">Hinzufügen…</option>
            {grouped(parts.filter((p) => p.part!.kind === kind)).map(([maker, items]) => (
              <optgroup key={maker} label={maker}>
                {items.map((p) => <option key={p.id} value={p.id}>{p.model} · {p.powerW} W</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      </details>

      <details className="section">
        <summary>Gehäuse anpassen</summary>
        <div className="form-grid two">
          {(Object.keys(CHASSIS_LABELS) as (keyof ChassisSpec)[]).map((k) => (
            <label key={k}>{CHASSIS_LABELS[k]}
              <input type="number" min={0} max={CHASSIS_MAX[k]} value={c[k]} onChange={(e) => setSpec(k, Number(e.target.value) || 0)} />
            </label>
          ))}
        </div>
        <div className="row">
          <span className="hint">Standard: {def.bays35}× 3,5", {def.bays25}× 2,5", {def.m2}× M.2 (Planungswerte)</span>
          {device.chassis && <button type="button" className="btn small ghost" onClick={() => apply({ chassis: {} })}>Standard</button>}
        </div>
      </details>

      {warnings.length > 0 && (
        <ul className="chassis-warn">
          {warnings.map((w, i) => <li key={i} className={w.level}>{w.message}</li>)}
        </ul>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}
