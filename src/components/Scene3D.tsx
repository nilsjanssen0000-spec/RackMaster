import { Component, Suspense } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { isChunkLoadError, isWebGLError } from '../lib/errors'

interface State { error: Error | null }

/**
 * Rahmen für jede 3D-Ansicht: Ladeanzeige und Fehlerfang nur für die 3D-Fläche.
 * Fällt die 3D-Grafik aus, bleiben Formulare, Listen und Belegungsplan daneben bedienbar.
 */
class Scene3DBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }
  static getDerivedStateFromError(error: Error): State {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[RackMASTER] 3D-Ansicht:', error, info.componentStack)
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const webgl = isWebGLError(error)
    const chunk = isChunkLoadError(error)
    return (
      <div className="canvas-fallback canvas-error" role="alert">
        <b>{webgl ? '3D-Grafik ist auf diesem Gerät nicht verfügbar' : chunk ? 'Neue Version verfügbar' : '3D-Ansicht konnte nicht geladen werden'}</b>
        <span className="muted">
          {webgl
            ? 'Der Browser stellt kein WebGL bereit. Aktiviere die Hardwarebeschleunigung in den Browser-Einstellungen oder nutze einen aktuellen Browser. Alle übrigen Funktionen arbeiten normal weiter.'
            : chunk
              ? 'RackMASTER wurde aktualisiert. Lade die Seite neu.'
              : 'Die übrigen Funktionen arbeiten normal weiter. Deine Daten sind nicht betroffen.'}
        </span>
        <button type="button" className="btn small" onClick={() => (chunk ? window.location.reload() : this.setState({ error: null }))}>
          {chunk ? 'Neu laden' : 'Erneut versuchen'}
        </button>
      </div>
    )
  }
}

export function Scene3D({ children }: { children: ReactNode }) {
  return (
    <Scene3DBoundary>
      <Suspense fallback={<div className="canvas-fallback" role="status"><span className="spinner" aria-hidden="true" /> 3D-Ansicht wird geladen…</div>}>
        {children}
      </Suspense>
    </Scene3DBoundary>
  )
}
