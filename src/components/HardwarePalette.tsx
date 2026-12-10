import { useMemo, useState } from 'react'
import { filterHardware } from '../domain/hardwareFilter'
import type { Category, HardwareModel } from '../domain/types'
import { CATEGORY_LABELS } from '../domain/types'
import { FaceThumb } from './FaceThumb'
import { Icon } from './Icon'
import { DND_HW } from './RackElevation'


export function HardwarePalette({ all, onAdd, mountInch = 19 }: { all: HardwareModel[]; onAdd: (id: string) => void; mountInch?: 10 | 19 }) {
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [maker, setMaker] = useState('all')
  // nur Geräte, die in die Einbaubreite des Schranks passen (0U-Geräte immer)
  const fitting = useMemo(() => all.filter((m) => m.mountType !== 'module' && (m.mountType === 'zeroU' || (m.mountInch ?? 19) === mountInch)), [all, mountInch])
  const makers = useMemo(() => [...new Set(fitting.map((m) => m.manufacturer))].sort((a, b) => a.localeCompare(b, 'de')), [fitting])
  const items = useMemo(() => filterHardware(fitting, query, cat).filter((m) => maker === 'all' || m.manufacturer === maker), [fitting, query, cat, maker])
  return (
    <div className="palette">
      <div className="palette-filter">
        <input type="search" placeholder="Suchen…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Hardware suchen" />
        <select value={cat} onChange={(e) => setCat(e.target.value as Category | 'all')} aria-label="Kategorie">
          <option value="all">Alle Kategorien</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={makers.includes(maker) ? maker : 'all'} onChange={(e) => setMaker(e.target.value)} aria-label="Hersteller">
          <option value="all">Alle Hersteller</option>
          {makers.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <p className="hint">{mountInch === 10 ? '10"-Schrank: Es werden nur 10"-Geräte angezeigt. ' : ''}Ziehen Sie ein Gerät in die Belegung oder klicken Sie auf +.</p>
      <ul className="palette-list">
        {items.map((m) => (
          <li
            key={m.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(DND_HW, m.id)
              e.dataTransfer.effectAllowed = 'copy'
            }}
          >
            <FaceThumb hw={m} />
            <div className="pl-text">
              <strong><span className={`cat-dot cat-${m.category}`} aria-hidden="true" /><span className="pl-name">{m.manufacturer} {m.model}</span></strong>
              <span>{m.type} · {m.mountType === 'zeroU' ? '0U' : `${m.heightU}U`} · {m.powerW} W{m.custom ? ' · eigene' : ''}</span>
            </div>
            <button type="button" className="icon-btn" onClick={() => onAdd(m.id)} aria-label={`${m.model} hinzufügen`} title="Am ersten freien Platz einfügen">
              <Icon name="plus" />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="muted">Keine Treffer.</li>}
      </ul>
    </div>
  )
}
