import { navigate } from '../lib/router'

/** 404: die Adresse gehört zu keinem Modul (z. B. veraltetes Lesezeichen). */
export function NotFound() {
  return (
    <div className="page">
      <div className="card state-card">
        <div className="state-icon" aria-hidden="true">404</div>
        <h1>Seite nicht gefunden</h1>
        <p className="muted">Diese Adresse gehört zu keinem RackMASTER-Modul. Vielleicht stammt der Link aus einer älteren Version.</p>
        <div className="row gap state-actions">
          <button type="button" className="btn primary" onClick={() => navigate('dashboard')}>Zum Dashboard</button>
          <button type="button" className="btn" onClick={() => navigate('designer')}>Studio öffnen</button>
        </div>
      </div>
    </div>
  )
}
