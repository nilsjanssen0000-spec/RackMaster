import { NAV, NAV_GROUPS } from '../lib/nav'
import type { ViewId } from '../lib/router'
import { navigate } from '../lib/router'
import { ROLE_LABELS, currentUser, useRackStore } from '../store/useRackStore'
import { usePanelStore } from '../store/usePanelStore'
import { Icon } from './Icon'

export function Sidebar({ current }: { current: ViewId }) {
  const me = useRackStore(currentUser)
  const collapsed = usePanelStore((s) => s.collapsed)
  const toggleGroup = usePanelStore((s) => s.toggleGroup)
  const mini = usePanelStore((s) => s.navMini)
  const setMini = usePanelStore((s) => s.setNavMini)
  const item = (n: (typeof NAV)[number]) => (
    <li key={n.id}>
      <button
        type="button"
        className={`nav-item${current === n.id ? ' active' : ''}`}
        aria-current={current === n.id ? 'page' : undefined}
        title={mini ? n.label : n.hint}
        aria-label={n.label}
        onClick={() => navigate(n.id)}
      >
        <Icon name={n.id} />
        <span>{n.label}</span>
        {!n.ready && <span className="badge-soon">bald</span>}
      </button>
    </li>
  )
  return (
    <nav className="sidebar" aria-label="Hauptmenü">
      <button type="button" className="brand" onClick={() => navigate('dashboard')} title="Zum Dashboard">
        <img className="brand-mark" src="./icon.svg" alt="" aria-hidden="true" />
        <span>
          <span className="brand-name">Rack<b>MASTER</b></span>
          <span className="brand-claim">Build. Configure. Visualize. Manage.</span>
        </span>
      </button>
      <div className="nav-groups">
        {NAV_GROUPS.map((g) => {
          const items = NAV.filter((n) => n.group === g)
          // die Gruppe mit der aktuellen Seite bleibt immer offen
          // eingeklappt (nur Symbole) sind alle Gruppen offen
          const open = mini || !collapsed[g] || items.some((n) => n.id === current)
          return (
            <div key={g} className={`nav-group${open ? '' : ' closed'}`}>
              <button type="button" className="nav-group-label" aria-expanded={open} onClick={() => toggleGroup(g)}>
                <span>{g}</span>
                <span className="nav-chev" aria-hidden="true">▾</span>
              </button>
              {open && <ul>{items.map(item)}</ul>}
            </div>
          )
        })}
      </div>
      <ul className="nav-bottom">
        {NAV.filter((n) => n.group === 'System').map(item)}
        <li>
          <button type="button" className="nav-item nav-toggle" onClick={() => setMini(!mini)} aria-pressed={mini} title={mini ? 'Navigation ausklappen' : 'Navigation auf Symbole einklappen'} aria-label={mini ? 'Navigation ausklappen' : 'Navigation einklappen'}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9 4v16" />
              <path d={mini ? 'M13 10l2 2-2 2' : 'M16 10l-2 2 2 2'} />
            </svg>
            <span>Einklappen</span>
          </button>
        </li>
      </ul>
      {me && (
        <button type="button" className="sidebar-user" onClick={() => navigate('settings')} title={mini ? `${me.name} · Benutzer wechseln` : 'Benutzer wechseln (Settings)'}>
          <span className="avatar" aria-hidden="true">{me.name.slice(0, 1).toUpperCase()}</span>
          <span><b>{me.name}</b><small>{ROLE_LABELS[me.role]}</small></span>
        </button>
      )}
    </nav>
  )
}
