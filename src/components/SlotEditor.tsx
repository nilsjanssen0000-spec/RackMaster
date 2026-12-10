import { useMemo, useState } from 'react'
import { addonsFor, modulesFor, slotsOf } from '../domain/modules'
import type { HardwareLookup } from '../domain/rackLogic'
import type { HardwareModel, PlacedDevice, SlotEntry } from '../domain/types'
import { fmt1 } from '../lib/format'
import type { Result } from '../store/useRackStore'

/**
 * Steckplätze eines Pi-Einschubs: je Platz einen Pi wählen und Zubehör (HATs, Kühler, SSD …) anhaken.
 */
export function SlotEditor({ device, bay, all, lookup, onChange }: {
  device: PlacedDevice
  bay: HardwareModel
  all: HardwareModel[]
  lookup: HardwareLookup
  onChange: (index: number, entry: SlotEntry | null) => Result
}) {
  const slots = slotsOf(device, bay)
  const modules = useMemo(() => modulesFor(bay, all), [bay, all])
  const [open, setOpen] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const used = slots.filter(Boolean).length
  const apply = (i: number, e: SlotEntry | null) => {
    const r = onChange(i, e)
    setError(r.ok ? null : r.reason)
  }
  const fillAll = (id: string) => {
    slots.forEach((s, i) => { if (!s) apply(i, { hardwareId: id }) })
  }
  return (
    <div className="slot-editor">
      <div className="row">
        <h4>Steckplätze · {used}/{slots.length} belegt</h4>
        {modules.length > 0 && used < slots.length && (
          <select aria-label="Alle freien Steckplätze füllen" value="" onChange={(e) => e.target.value && fillAll(e.target.value)}>
            <option value="">Freie Plätze füllen…</option>
            {modules.map((m) => <option key={m.id} value={m.id}>{m.model}</option>)}
          </select>
        )}
      </div>
      <ol className="slot-list">
        {slots.map((s, i) => {
          const mod = s ? lookup(s.hardwareId) : undefined
          const addons = mod ? addonsFor(mod, all) : []
          const power = mod ? mod.powerW + (s?.addons ?? []).reduce((a, id) => a + (lookup(id)?.powerW ?? 0), 0) : 0
          return (
            <li key={i} className={s ? 'on' : ''}>
              <div className="slot-row">
                <span className="slot-no">{i + 1}</span>
                <select aria-label={`Steckplatz ${i + 1}`} value={s?.hardwareId ?? ''} onChange={(e) => apply(i, e.target.value ? { hardwareId: e.target.value, label: s?.label } : null)}>
                  <option value="">– leer –</option>
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.model}</option>)}
                </select>
                {mod && <span className="tiny muted">{fmt1(power)} W</span>}
                {mod && addons.length > 0 && (
                  <button type="button" className="btn small ghost" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                    Zubehör{s?.addons?.length ? ` (${s.addons.length})` : ''}
                  </button>
                )}
              </div>
              {mod && open === i && (
                <div className="slot-addons">
                  <input aria-label={`Hostname Steckplatz ${i + 1}`} placeholder="Hostname, z. B. pi-node-1" value={s?.label ?? ''} onChange={(e) => apply(i, { ...s!, label: e.target.value || undefined })} />
                  {addons.map((a) => {
                    const on = !!s?.addons?.includes(a.id)
                    return (
                      <label key={a.id} className="tiny">
                        <input type="checkbox" checked={on} onChange={() => apply(i, { ...s!, addons: on ? s!.addons!.filter((x) => x !== a.id) : [...(s!.addons ?? []), a.id] })} />
                        {a.manufacturer !== 'Raspberry Pi' ? `${a.manufacturer} ` : ''}{a.model}{a.powerW ? ` · ${fmt1(a.powerW)} W` : ''}
                      </label>
                    )
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {modules.length === 0 && <p className="hint">Im Katalog ist kein passendes Modul.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}
