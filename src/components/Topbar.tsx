import { NAV } from '../lib/nav'
import type { Route } from '../lib/router'
import { useRackStore } from '../store/useRackStore'
import { Icon } from './Icon'

/** Kopfzeile: wo bin ich, welcher Schrank ist aktiv, Schnellsuche. */
interface Props {
  view: Route
  onSearch: () => void
  /** Mobilmenü (nur auf schmalen Bildschirmen sichtbar) */
  menuOpen: boolean
  onMenu: () => void
}

export function Topbar({ view, onSearch, menuOpen, onMenu }: Props) {
  const item = NAV.find((n) => n.id === view)
  const racks = useRackStore((s) => s.racks)
  const activeId = useRackStore((s) => s.activeRackId)
  const setActive = useRackStore((s) => s.setActiveRack)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <header className="topbar no-print">
      <button type="button" className="menu-btn" onClick={onMenu} aria-expanded={menuOpen} aria-controls="main-nav" aria-label={menuOpen ? 'Menü schließen' : 'Menü öffnen'}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <div className="crumbs">
        {item ? (
          <>
            <span className="crumb-group">{item.group}</span>
            <span className="crumb-sep" aria-hidden="true">/</span>
            <span className="crumb-page">{item.label}</span>
          </>
        ) : <span className="crumb-page">Seite nicht gefunden</span>}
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
        <button type="button" className="search-btn" onClick={onSearch} aria-label="Suchen">
          <Icon name="search" size={16} />
          <span className="search-label">Suchen</span>
          <kbd>{isMac ? '⌘' : 'Strg'} K</kbd>
        </button>
      </div>
    </header>
  )
}
