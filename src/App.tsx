import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { PanelResizer } from './components/PanelResizer'
import { NAV_MINI_W } from './domain/panelLayout'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { READONLY_REASON, isReadonly, useRackStore } from './store/useRackStore'
import { NAV } from './lib/nav'
import { useView } from './lib/router'
import { usePanelStore } from './store/usePanelStore'
import { CableManager } from './views/CableManager'
import { CoolingManager } from './views/CoolingManager'
import { Dashboard } from './views/Dashboard'
import { HardwareLibrary } from './views/HardwareLibrary'
import { Documentation } from './views/Documentation'
import { Inventory } from './views/Inventory'
import { Monitoring } from './views/Monitoring'
import { NetworkPlanner } from './views/NetworkPlanner'
import { Placeholder } from './views/Placeholder'
import { PowerManager } from './views/PowerManager'
import { RackDesigner } from './views/RackDesigner'
import { RackLibrary } from './views/RackLibrary'
import { Reports } from './views/Reports'
import { Settings } from './views/Settings'

export default function App() {
  const view = useView()
  const readonly = useRackStore(isReadonly)
  const toast = useRackStore((s) => s.blockedAt !== null)
  const [palette, setPalette] = useState(false)
  const navW = usePanelStore((s) => (s.navMini ? NAV_MINI_W : s.widths.nav))
  const navMini = usePanelStore((s) => s.navMini)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className={`app${navMini ? ' nav-mini' : ''}`} style={{ '--nav-w': `${navW}px` } as CSSProperties}>
      <Sidebar current={view} />
      <PanelResizer id="nav" side="start" label="Navigation" />
      <div className="main-col">
      <Topbar view={view} onSearch={() => setPalette(true)} />
      <main key={view} className={`workspace view-enter${readonly ? ' readonly' : ''}`}>
        {readonly && <div className="readonly-banner no-print" role="status">Ansichtsmodus: Du bist als Betrachter angemeldet, Änderungen sind gesperrt.</div>}
        {toast && <div className="toast floating error no-print" role="alert">{READONLY_REASON}</div>}
        {view === 'dashboard' && <Dashboard />}
        {view === 'designer' && <RackDesigner />}
        {view === 'rack-library' && <RackLibrary />}
        {view === 'hardware' && <HardwareLibrary />}
        {view === 'power' && <PowerManager />}
        {view === 'inventory' && <Inventory />}
        {view === 'cooling' && <CoolingManager />}
        {view === 'cables' && <CableManager />}
        {view === 'network' && <NetworkPlanner />}
        {view === 'docs' && <Documentation />}
        {view === 'monitoring' && <Monitoring />}
        {view === 'reports' && <Reports />}
        {view === 'settings' && <Settings />}
        {!NAV.find((n) => n.id === view)?.ready && <Placeholder view={view} />}
      </main>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
    </div>
  )
}
