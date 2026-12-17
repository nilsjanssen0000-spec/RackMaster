import type { CSSProperties, ComponentType } from 'react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { ConfirmHost } from './components/ConfirmHost'
import { ErrorBoundary } from './components/ErrorBoundary'
import { PanelResizer } from './components/PanelResizer'
import { NAV_MINI_W } from './domain/panelLayout'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { READONLY_REASON, isReadonly, useRackStore } from './store/useRackStore'
import { usePersistHealth } from './store/persistHealth'
import { NAV } from './lib/nav'
import type { Route, ViewId } from './lib/router'
import { navigate, useView } from './lib/router'
import { usePanelStore } from './store/usePanelStore'
import { Dashboard } from './views/Dashboard'
import { NotFound } from './views/NotFound'

/** Module werden erst beim Öffnen geladen; das Dashboard ist sofort da. */
const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })))

const VIEWS: Record<ViewId, ComponentType> = {
  dashboard: Dashboard,
  designer: named(() => import('./views/RackDesigner'), 'RackDesigner'),
  'rack-library': named(() => import('./views/RackLibrary'), 'RackLibrary'),
  hardware: named(() => import('./views/HardwareLibrary'), 'HardwareLibrary'),
  power: named(() => import('./views/PowerManager'), 'PowerManager'),
  inventory: named(() => import('./views/Inventory'), 'Inventory'),
  cooling: named(() => import('./views/CoolingManager'), 'CoolingManager'),
  cables: named(() => import('./views/CableManager'), 'CableManager'),
  network: named(() => import('./views/NetworkPlanner'), 'NetworkPlanner'),
  docs: named(() => import('./views/Documentation'), 'Documentation'),
  monitoring: named(() => import('./views/Monitoring'), 'Monitoring'),
  reports: named(() => import('./views/Reports'), 'Reports'),
  settings: named(() => import('./views/Settings'), 'Settings'),
}

function ViewLoading() {
  return (
    <div className="view-loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>Wird geladen…</span>
    </div>
  )
}

export default function App() {
  const view = useView()
  const readonly = useRackStore(isReadonly)
  const toast = useRackStore((s) => s.blockedAt !== null)
  const saveError = usePersistHealth((s) => s.error)
  const [palette, setPalette] = useState(false)
  // Mobilmenü gehört zur Seite, auf der es geöffnet wurde: ein Seitenwechsel schließt es
  const [drawerFor, setDrawerFor] = useState<Route | null>(null)
  const drawer = drawerFor === view
  const navW = usePanelStore((s) => (s.navMini ? NAV_MINI_W : s.widths.nav))
  const navMini = usePanelStore((s) => s.navMini)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v) }
      if (e.key === 'Escape') setDrawerFor(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    const label = view === 'not-found' ? 'Seite nicht gefunden' : NAV.find((n) => n.id === view)?.label
    document.title = label && view !== 'dashboard' ? `${label} · RackMASTER` : 'RackMASTER'
  }, [view])
  const View = view === 'not-found' ? NotFound : VIEWS[view]
  const area = view === 'not-found' ? 'Seite' : NAV.find((n) => n.id === view)?.label ?? 'Ansicht'
  return (
    <div className={`app${navMini ? ' nav-mini' : ''}${drawer ? ' drawer-open' : ''}`} style={{ '--nav-w': `${navW}px` } as CSSProperties}>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Zum Inhalt springen</a>
      <Sidebar current={view} />
      <div className="drawer-backdrop no-print" aria-hidden="true" onClick={() => setDrawerFor(null)} />
      <PanelResizer id="nav" side="start" label="Navigation" />
      <div className="main-col">
        <Topbar view={view} onSearch={() => setPalette(true)} menuOpen={drawer} onMenu={() => setDrawerFor(drawer ? null : view)} />
        <main id="main" tabIndex={-1} key={view} className={`workspace view-enter${readonly ? ' readonly' : ''}`}>
          {saveError && (
            <div className="save-error-banner no-print" role="alert">
              <b>Änderungen konnten nicht gespeichert werden.</b> {saveError} Lade unter Settings eine Sicherung herunter, damit nichts verloren geht.
              <button type="button" className="btn small" onClick={() => navigate('settings')}>Zu den Settings</button>
            </div>
          )}
          {readonly && <div className="readonly-banner no-print" role="status">Ansichtsmodus: Du bist als Betrachter angemeldet, Änderungen sind gesperrt.</div>}
          {toast && <div className="toast floating error no-print" role="alert">{READONLY_REASON}</div>}
          <ErrorBoundary area={area} onHome={() => navigate('dashboard')}>
            <Suspense fallback={<ViewLoading />}>
              <View />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      <ConfirmHost />
    </div>
  )
}
