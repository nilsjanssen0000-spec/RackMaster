import { RACK_TEMPLATES } from '../data/rackTemplates'
import { BASE_LABELS, DOOR_LABELS } from '../domain/types'
import { navigate } from '../lib/router'
import { useRackStore } from '../store/useRackStore'

export function RackLibrary() {
  const createRack = useRackStore((s) => s.createRack)
  return (
    <section className="page">
      <header className="page-head">
        <h1>Rack Library</h1>
        <p className="muted">Vorlagen und Rackmodelle. Eine Vorlage erzeugt einen neuen, frei anpassbaren Schrank.</p>
      </header>
      <div className="rack-cards">
        {RACK_TEMPLATES.map((t) => (
          <article key={t.id} className="card rack-card">
            <header>
              <div>
                <h2>{t.name}</h2>
                <p className="muted">{t.description}</p>
              </div>
            </header>
            <dl className="facts">
              <div><dt>Höhe</dt><dd>{t.config.heightU}U · {(t.config.mountInch ?? 19)}"</dd></div>
              <div><dt>Maße</dt><dd>{t.config.widthMm}×{t.config.depthMm} mm</dd></div>
              <div><dt>Montage</dt><dd>{t.config.mounting === 'wall' ? 'Wand' : 'Freistehend'}</dd></div>
              <div><dt>Tür vorn</dt><dd>{DOOR_LABELS[t.config.frontDoor]}</dd></div>
              <div><dt>Unterbau</dt><dd>{t.config.mounting === 'wall' ? '–' : BASE_LABELS[t.config.base]}</dd></div>
              <div><dt>Traglast</dt><dd>{t.config.maxLoadKg} kg</dd></div>
            </dl>
            <footer>
              <button type="button" className="btn primary" onClick={() => { createRack(t.name, t.config); navigate('designer') }}>
                Schrank aus Vorlage anlegen
              </button>
            </footer>
          </article>
        ))}
      </div>
    </section>
  )
}
