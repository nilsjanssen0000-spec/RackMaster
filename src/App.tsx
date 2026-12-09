import { Sidebar } from './components/Sidebar'
import { READONLY_REASON, isReadonly, useRackStore } from './store/useRackStore'
import { NAV } from './lib/nav'
import { useView } from './lib/router'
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
  return (
    <div className="app">
      <Sidebar current={view} />
      <main className={`workspace${readonly ? ' readonly' : ''}`}>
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
  )
}
