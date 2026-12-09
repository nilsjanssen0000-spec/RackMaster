import { NAV, NAV_GROUPS } from '../lib/nav'
import type { ViewId } from '../lib/router'
import { navigate } from '../lib/router'
import { ROLE_LABELS, currentUser, useRackStore } from '../store/useRackStore'
import { Icon } from './Icon'

export function Sidebar({ current }: { current: ViewId }) {
  const me = useRackStore(currentUser)
  return (
    <nav className="sidebar" aria-label="Hauptmenü">
      <button type="button" className="brand" onClick={() => navigate('dashboard')} title="Zum Dashboard">
        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
        <span>
          <span className="brand-name">RackMaster</span>
          <span className="brand-claim">Build. Configure. Visualize. Manage.</span>
        </span>
      </button>
      <div className="nav-groups">
        {NAV_GROUPS.map((g) => (
          <div key={g} className="nav-group">
            <div className="nav-group-label">{g}</div>
            <ul>
              {NAV.filter((n) => n.group === g).map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`nav-item${current === n.id ? ' active' : ''}`}
                    aria-current={current === n.id ? 'page' : undefined}
                    title={n.hint}
                    onClick={() => navigate(n.id)}
                  >
                    <Icon name={n.id} />
                    <span>{n.label}</span>
                    {!n.ready && <span className="badge-soon">bald</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {me && (
        <button type="button" className="sidebar-user" onClick={() => navigate('settings')} title="Benutzer wechseln (Settings)">
          <span className="avatar" aria-hidden="true">{me.name.slice(0, 1).toUpperCase()}</span>
          <span><b>{me.name}</b><small>{ROLE_LABELS[me.role]}</small></span>
        </button>
      )}
    </nav>
  )
}
