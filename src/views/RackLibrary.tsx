import { useState } from 'react'
import { StorageDialog } from '../components/StorageDialog'
import { RACK_TEMPLATES } from '../data/rackTemplates'
import { storageSummary } from '../domain/storage'
import { BASE_LABELS, DOOR_LABELS } from '../domain/types'
import { navigate } from '../lib/router'
import { useRackStore } from '../store/useRackStore'

export function RackLibrary() {
  const createRack = useRackStore((s) => s.createRack)
  const storage = useRackStore((s) => s.storage)
  const setRoom = useRackStore((s) => s.setRoom)
  const [storageOpen, setStorageOpen] = useState(false)
  const sum = storageSummary(storage)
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

      <header className="page-head lib-sub">
        <h2>Möbel &amp; Lager</h2>
        <p className="muted">Möbel aus dem Studio. Das Sideboard ist dein Lager für Technik, die gerade nicht im Schrank steckt.</p>
      </header>
      <div className="rack-cards">
        <article className="card rack-card usm-card">
          <div className="usm-thumb" aria-hidden="true"><SideboardSketch /></div>
          <header>
            <div>
              <h2>Lager-Sideboard (USM-Haller-Stil)</h2>
              <p className="muted">Stahlrohr-Baukasten mit Kugelverbindern und anthrazitfarbenen Blechklappen. Steht im Studio unter der Pflanzenwand.</p>
            </div>
          </header>
          <dl className="facts">
            <div><dt>Maße</dt><dd>2250×740×350 mm</dd></div>
            <div><dt>Raster</dt><dd>3×2 Fächer à 750×350 mm</dd></div>
            <div><dt>Oberfläche</dt><dd>Chrom, Blech anthrazit</dd></div>
            <div><dt>Eingelagert</dt><dd>{sum.positions} Positionen · {sum.pieces} Stück</dd></div>
          </dl>
          <footer>
            <button type="button" className="btn primary" onClick={() => setStorageOpen(true)}>Lager-Inventar öffnen</button>
            <button type="button" className="btn" onClick={() => { setRoom({ enabled: true }); navigate('designer') }}>Im Studio ansehen</button>
          </footer>
        </article>
      </div>
      {storageOpen && <StorageDialog onClose={() => setStorageOpen(false)} />}
    </section>
  )
}

/** Strichzeichnung des Sideboards: Chromrahmen, Kugeln und Klappen */
function SideboardSketch() {
  const xs = [20, 100, 180, 260]
  const ys = [16, 52, 88]
  return (
    <svg width="280" height="104" viewBox="0 0 280 104" role="img" aria-label="Sideboard-Skizze">
      {xs.slice(0, -1).map((x) => ys.slice(0, -1).map((y) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 2} y={y + 2} width={76} height={32} fill="#30363b" />
          <circle cx={x + 40} cy={y + 8} r={1.8} fill="#cfd5da" />
        </g>
      )))}
      {ys.map((y) => <line key={y} x1={20} x2={260} y1={y} y2={y} stroke="#dfe4e8" strokeWidth={2.4} />)}
      {xs.map((x) => <line key={x} x1={x} x2={x} y1={16} y2={98} stroke="#dfe4e8" strokeWidth={2.4} />)}
      {xs.map((x) => ys.map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={3.4} fill="#f4f6f8" />))}
    </svg>
  )
}
