import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { isChunkLoadError } from '../lib/errors'

interface Props {
  children: ReactNode
  /** Bereichsname für die Meldung, z. B. "Power Manager" */
  area: string
  onHome?: () => void
}
interface State { error: Error | null }

/**
 * Fängt Fehler einer Ansicht ab, damit nicht die ganze App leer wird.
 * Die übrigen Module bleiben bedienbar, die Daten sind unverändert gespeichert.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Fehlerprotokoll für Support/Entwicklung (Konsole bzw. Electron-Log); keine Nutzerdaten
    console.error(`[RackMASTER] Fehler in ${this.props.area}:`, error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const chunk = isChunkLoadError(error)
    return (
      <div className="page">
        <div className="card state-card" role="alert">
          <div className="state-icon err" aria-hidden="true">!</div>
          <h1>{chunk ? 'Neue Version verfügbar' : `${this.props.area} konnte nicht angezeigt werden`}</h1>
          <p className="muted">
            {chunk
              ? 'RackMASTER wurde aktualisiert. Lade die Seite neu, um weiterzuarbeiten.'
              : 'Ein unerwarteter Fehler ist aufgetreten. Deine Daten sind nicht betroffen und bleiben gespeichert.'}
          </p>
          <div className="row gap state-actions">
            {chunk
              ? <button type="button" className="btn primary" onClick={() => window.location.reload()}>Neu laden</button>
              : <button type="button" className="btn primary" onClick={() => this.setState({ error: null })}>Erneut versuchen</button>}
            {this.props.onHome && <button type="button" className="btn" onClick={() => { this.setState({ error: null }); this.props.onHome?.() }}>Zum Dashboard</button>}
          </div>
          {!chunk && (
            <details className="state-details">
              <summary>Technische Details</summary>
              <pre>{error.name}: {error.message}</pre>
            </details>
          )}
        </div>
      </div>
    )
  }
}
