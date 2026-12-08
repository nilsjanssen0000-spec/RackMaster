import { Sidebar } from './components/Sidebar'
import { useView } from './lib/router'
import { Dashboard } from './views/Dashboard'
import { HardwareLibrary } from './views/HardwareLibrary'
import { Placeholder } from './views/Placeholder'
import { PowerManager } from './views/PowerManager'
import { RackDesigner } from './views/RackDesigner'
import { RackLibrary } from './views/RackLibrary'

export default function App() {
  const view = useView()
  return (
    <div className="app">
      <Sidebar current={view} />
      <main className="workspace">
        {view === 'dashboard' && <Dashboard />}
        {view === 'designer' && <RackDesigner />}
        {view === 'rack-library' && <RackLibrary />}
        {view === 'hardware' && <HardwareLibrary />}
        {view === 'power' && <PowerManager />}
        {!['dashboard', 'designer', 'rack-library', 'hardware', 'power'].includes(view) && <Placeholder view={view} />}
      </main>
    </div>
  )
}
