import { useMemo, useState } from 'react'
import { filterHardware } from '../domain/hardwareFilter'
import { Icon } from '../components/Icon'
import { FaceThumb } from '../components/FaceThumb'
import { heatBtuH } from '../domain/rackLogic'
import type { Category, HardwareModel, MountType } from '../domain/types'
import { CATEGORY_LABELS, MOUNT_LABELS, W_TO_BTU } from '../domain/types'
import { fmt1, fmtEur, fmtInt } from '../lib/format'
import { useHardwareLookup, useRackStore } from '../store/useRackStore'
import { confirmAction } from '../store/useConfirm'

const MAX_IMAGE_BYTES = 300 * 1024
const MAX_MODEL_BYTES = 1.5 * 1024 * 1024

const EMPTY: HardwareModel = {
  id: '',
  manufacturer: '',
  model: '',
  category: 'server',
  type: '',
  heightU: 1,
  widthMm: 482,
  depthMm: 600,
  weightKg: 10,
  powerW: 200,
  networkPorts: 2,
  connectors: '',
  color: '#2b2f36',
  material: 'Stahl',
  mountType: 'rails',
  custom: true,
}

export function HardwareLibrary() {
  const { all } = useHardwareLookup()
  const save = useRackStore((s) => s.saveCustomHardware)
  const remove = useRackStore((s) => s.deleteCustomHardware)
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [maker, setMaker] = useState('all')
  const [editing, setEditing] = useState<HardwareModel | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const makers = useMemo(() => [...new Set(all.map((m) => m.manufacturer))].sort((a, b) => a.localeCompare(b, 'de')), [all])
  const items = useMemo(
    () => filterHardware(all, query, cat).filter((m) => maker === 'all' || m.manufacturer === maker),
    [all, query, cat, maker],
  )

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Hardware Library</h1>
          <p className="muted">Geräte und Komponenten. Technische Werte des Beispielkatalogs sind Planungs-Richtwerte, keine Herstellerangaben.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => { setMessage(null); setEditing({ ...EMPTY }) }}>
          <Icon name="plus" /> Eigene Komponente
        </button>
      </header>

      <div className="filters">
        <input type="search" placeholder="Hersteller, Modell oder Typ suchen…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Suchen" />
        <select value={cat} onChange={(e) => setCat(e.target.value as Category | 'all')} aria-label="Kategorie">
          <option value="all">Alle Kategorien</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={maker} onChange={(e) => setMaker(e.target.value)} aria-label="Hersteller">
          <option value="all">Alle Hersteller</option>
          {makers.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <span className="muted">{items.length} Einträge</span>
      </div>

      {message && <div className="toast inline" role="alert"><Icon name="warn" /> {message}</div>}

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Hersteller / Modell</th><th>Kategorie</th><th>Typ</th><th className="num">HE</th><th className="num">Tiefe</th>
              <th className="num">Gewicht</th><th className="num">Leistung</th><th className="num">Wärme</th><th className="num">Ports</th><th className="num">Preis</th><th />
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id}>
                <td>
                  <div className="hw-cell">
                    <FaceThumb hw={m} className="table-thumb" />
                    <div><strong>{m.manufacturer}</strong> {m.model}{m.custom && <span className="pill small">eigene</span>}{m.bay && <span className="pill small">{m.bay.slots} Steckplätze</span>}{m.specs && <span className="hw-specs">{m.specs}</span>}</div>
                  </div>
                </td>
                <td>{CATEGORY_LABELS[m.category]}</td>
                <td>{m.type}</td>
                <td className="num">{m.mountType === 'module' ? (m.module ? 'Modul' : 'Zubehör') : m.mountType === 'zeroU' ? '0U' : `${m.heightU}U`}</td>
                <td className="num">{fmtInt(m.depthMm)} mm</td>
                <td className="num">{m.weightKg < 0.1 ? `${Math.round(m.weightKg * 1000)} g` : `${fmt1(m.weightKg)} kg`}</td>
                <td className="num">{fmtInt(m.powerW)} W</td>
                <td className="num">{fmtInt(heatBtuH(m))} BTU/h</td>
                <td className="num">{m.networkPorts}</td>
                <td className="num">{m.priceEur != null ? fmtEur(m.priceEur) : '–'}</td>
                <td className="actions">
                  {m.custom ? (
                    <>
                      <button type="button" className="icon-btn" title="Bearbeiten" aria-label={`${m.model} bearbeiten`} onClick={() => { setMessage(null); setEditing({ ...m }) }}><Icon name="edit" /></button>
                      <button type="button" className="icon-btn danger" title="Löschen" aria-label={`${m.model} löschen`} onClick={async () => {
                        if (!(await confirmAction({ title: `„${m.manufacturer} ${m.model}“ löschen?`, message: 'Die eigene Komponente wird aus der Bibliothek entfernt.', confirmLabel: 'Löschen', danger: true }))) return
                        const r = remove(m.id)
                        setMessage(r.ok ? null : r.reason)
                      }}><Icon name="trash" /></button>
                    </>
                  ) : (
                    <button type="button" className="icon-btn" title="Als Vorlage für eigene Komponente" aria-label={`${m.model} als Vorlage verwenden`} onClick={() => { setMessage(null); setEditing({ ...m, id: '', custom: true, model: `${m.model} (angepasst)` }) }}><Icon name="copy" /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <HardwareForm
          initial={editing}
          onCancel={() => setEditing(null)}
          onSave={(hw) => {
            const r = save(hw)
            if (r.ok) setEditing(null)
            return r.ok ? null : r.reason
          }}
        />
      )}
    </section>
  )
}

function HardwareForm({ initial, onSave, onCancel }: {
  initial: HardwareModel
  onSave: (hw: HardwareModel) => string | null
  onCancel: () => void
}) {
  const [hw, setHw] = useState<HardwareModel>(initial)
  const [heatManual, setHeatManual] = useState(initial.heatBtuH != null)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof HardwareModel>(k: K, v: HardwareModel[K]) => setHw((p) => ({ ...p, [k]: v }))
  const n = (v: string) => (v === '' ? NaN : Number(v))
  const optN = (v: string) => (v === '' ? undefined : Number(v))

  const onImage = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Bitte eine Bilddatei wählen.')
    if (file.size > MAX_IMAGE_BYTES) return setError('Das Bild ist größer als 300 KB.')
    const reader = new FileReader()
    reader.onload = () => set('imageUrl', String(reader.result))
    reader.readAsDataURL(file)
  }

  const onModel = async (file: File | undefined) => {
    if (!file) return
    if (!/\.glb$/i.test(file.name)) return setError('Bitte eine GLB-Datei wählen (glTF binär).')
    if (file.size > MAX_MODEL_BYTES) return setError('Das 3D-Modell ist größer als 1,5 MB. Bitte vereinfachen oder als https-Adresse angeben.')
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
    if (String.fromCharCode(...head) !== 'glTF') return setError('Die Datei ist kein gültiges GLB-Modell.')
    const reader = new FileReader()
    reader.onload = () => { set('modelUrl', String(reader.result).replace(/^data:[^;]*;/, 'data:model/gltf-binary;')); setError(null) }
    reader.readAsDataURL(file)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel() }}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={initial.id ? 'Komponente bearbeiten' : 'Eigene Komponente anlegen'}
        onSubmit={(e) => {
          e.preventDefault()
          const payload = { ...hw, heatBtuH: heatManual ? hw.heatBtuH : undefined, heightU: hw.mountType === 'zeroU' ? 0 : hw.heightU }
          setError(onSave(payload))
        }}
      >
        <h2>{initial.id ? 'Komponente bearbeiten' : 'Eigene Komponente anlegen'}</h2>
        <div className="form-grid">
          <label className="field"><span>Hersteller *</span><input required value={hw.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} /></label>
          <label className="field"><span>Modell *</span><input required value={hw.model} onChange={(e) => set('model', e.target.value)} /></label>
          <label className="field"><span>Kategorie</span>
            <select value={hw.category} onChange={(e) => set('category', e.target.value as Category)}>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field"><span>Typ</span><input value={hw.type} placeholder="z. B. Switch, 2U Server, PDU" onChange={(e) => set('type', e.target.value)} /></label>
          <label className="field"><span>Montageart</span>
            <select value={hw.mountType} onChange={(e) => set('mountType', e.target.value as MountType)}>
              {Object.entries(MOUNT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field"><span>Höhe (U)</span><input type="number" min={0} max={47} step={1} disabled={hw.mountType === 'zeroU'} value={hw.mountType === 'zeroU' ? 0 : hw.heightU} onChange={(e) => set('heightU', n(e.target.value))} /></label>
          <label className="field"><span>Breite (mm)</span><input type="number" min={0} value={Number.isNaN(hw.widthMm) ? '' : hw.widthMm} onChange={(e) => set('widthMm', n(e.target.value))} /></label>
          <label className="field"><span>Tiefe (mm)</span><input type="number" min={0} value={Number.isNaN(hw.depthMm) ? '' : hw.depthMm} onChange={(e) => set('depthMm', n(e.target.value))} /></label>
          <label className="field"><span>Gewicht (kg)</span><input type="number" min={0} step={0.1} value={Number.isNaN(hw.weightKg) ? '' : hw.weightKg} onChange={(e) => set('weightKg', n(e.target.value))} /></label>
          <label className="field"><span>Stromverbrauch (W)</span><input type="number" min={0} value={Number.isNaN(hw.powerW) ? '' : hw.powerW} onChange={(e) => set('powerW', n(e.target.value))} /></label>
          <label className="field">
            <span>Wärmeabgabe (BTU/h)</span>
            <input type="number" min={0} value={heatManual ? (hw.heatBtuH ?? '') : Math.round((hw.powerW || 0) * W_TO_BTU)} disabled={!heatManual} onChange={(e) => set('heatBtuH', optN(e.target.value))} />
            <label className="tiny"><input type="checkbox" checked={heatManual} onChange={(e) => setHeatManual(e.target.checked)} /> manuell statt aus Watt berechnet</label>
          </label>
          <label className="field"><span>Netzwerkports</span><input type="number" min={0} step={1} value={Number.isNaN(hw.networkPorts) ? '' : hw.networkPorts} onChange={(e) => set('networkPorts', n(e.target.value))} /></label>
          <label className="field wide"><span>Anschlüsse</span><input value={hw.connectors} placeholder="z. B. 2× C14, 4× SFP+, Konsole" onChange={(e) => set('connectors', e.target.value)} /></label>
          <label className="field"><span>Farbe</span><input type="color" value={hw.color} onChange={(e) => set('color', e.target.value)} /></label>
          <label className="field"><span>Material</span><input value={hw.material} onChange={(e) => set('material', e.target.value)} /></label>
          <label className="field"><span>Kaufpreis (€)</span><input type="number" min={0} step={0.01} value={hw.priceEur ?? ''} onChange={(e) => set('priceEur', optN(e.target.value))} /></label>
          <label className="field"><span>Seriennummer</span><input value={hw.serialNumber ?? ''} onChange={(e) => set('serialNumber', e.target.value || undefined)} /></label>
          <label className="field">
            <span>Produktbild (max. 300 KB)</span>
            <input type="file" accept="image/*" onChange={(e) => onImage(e.target.files?.[0])} />
            {hw.imageUrl && <img className="preview" src={hw.imageUrl} alt="Vorschau Produktbild" />}
          </label>
          <div className="field">
            <span>3D-Modell (GLB, max. 1,5 MB, oder https-Adresse)</span>
            <input type="file" accept=".glb,model/gltf-binary" aria-label="3D-Modell hochladen" onChange={(e) => onModel(e.target.files?.[0])} />
            {hw.modelUrl?.startsWith('data:') ? (
              <span className="tiny">GLB importiert ({Math.round((hw.modelUrl.length * 0.75) / 1024)} KB) <button type="button" className="link-btn" onClick={() => set('modelUrl', undefined)}>entfernen</button></span>
            ) : (
              <input type="url" value={hw.modelUrl ?? ''} placeholder="https://…/modell.glb" aria-label="3D-Modell-Adresse" onChange={(e) => set('modelUrl', e.target.value || undefined)} />
            )}
            <span className="tiny muted">Wird im Studio auf Höhe, Breite und Tiefe des Geräts eingepasst.</span>
          </div>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="row gap end">
          <button type="button" className="btn" onClick={onCancel}>Abbrechen</button>
          <button type="submit" className="btn primary">Speichern</button>
        </div>
      </form>
    </div>
  )
}
