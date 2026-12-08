import { NAV } from '../lib/nav'
import type { ViewId } from '../lib/router'
import { navigate } from '../lib/router'
import { Icon } from './Icon'


export function Sidebar({ current }: { current: ViewId }) {
  return (
    <nav className="sidebar" aria-label="Hauptmenü">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true" />
        <div>
          <div className="brand-name">RackMaster</div>
          <div className="brand-claim">Build. Configure. Visualize. Manage.</div>
        </div>
      </div>
      <ul>
        {NAV.map((n) => (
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
    </nav>
  )
}
