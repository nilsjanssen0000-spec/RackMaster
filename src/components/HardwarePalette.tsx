import { useMemo, useState } from 'react'
import { filterHardware } from '../domain/hardwareFilter'
import type { Category, HardwareModel } from '../domain/types'
import { CATEGORY_LABELS } from '../domain/types'
import { FaceThumb } from './FaceThumb'
import { Icon } from './Icon'
import { DND_HW } from './RackElevation'


export function HardwarePalette({ all, onAdd }: { all: HardwareModel[]; onAdd: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')
  const items = useMemo(() => filterHardware(all, query, cat), [all, query, cat])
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
      </div>
      <p className="hint">Ziehen Sie ein Gerät in die Belegung oder klicken Sie auf +.</p>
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
