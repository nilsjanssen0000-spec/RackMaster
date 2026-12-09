import { NAV } from '../lib/nav'
import type { ViewId } from '../lib/router'
import { useRackStore } from '../store/useRackStore'
import { Icon } from './Icon'

/** Kopfzeile: wo bin ich, welcher Schrank ist aktiv, Schnellsuche. */
export function Topbar({ view, onSearch }: { view: ViewId; onSearch: () => void }) {
  const item = NAV.find((n) => n.id === view)
  const racks = useRackStore((s) => s.racks)
  const activeId = useRackStore((s) => s.activeRackId)
  const setActive = useRackStore((s) => s.setActiveRack)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <header className="topbar no-print">
      <div className="crumbs">
        <span className="crumb-group">{item?.group}</span>
        <span className="crumb-sep" aria-hidden="true">/</span>
        <span className="crumb-page">{item?.label}</span>
        <span className="crumb-hint">{item?.hint}</span>
      </div>
      <div className="topbar-actions">
        {racks.length > 0 && (
          <label className="rack-switch" title="Aktiver Schrank für alle Module">
            <Icon name="rack-library" size={16} />
            <select value={activeId ?? ''} onChange={(e) => setActive(e.target.value)} aria-label="Aktiver Schrank">
              {racks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="search-btn" onClick={onSearch}>
          <Icon name="search" size={16} />
          <span>Suchen</span>
          <kbd>{isMac ? '⌘' : 'Strg'} K</kbd>
        </button>
      </div>
    </header>
  )
}
