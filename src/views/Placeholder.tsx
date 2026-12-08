import { NAV } from '../lib/nav'
import type { ViewId } from '../lib/router'

const PLANNED: Partial<Record<ViewId, string[]>> = {
  network: ['Netzwerkgeräte verbinden', 'Ports visualisieren', 'Patchpanel-Belegung', 'VLANs dokumentieren', 'IP- und MAC-Adressen', 'Verbindungen farblich markieren', 'Kabeltypen und -längen', 'Diagramme automatisch generieren'],
  cooling: ['Temperatur pro Gerät', 'Wärmeabgabe summieren', 'Warm-/Kaltgang darstellen', 'Lüfterpositionen', 'Temperaturzonen', 'Kritische Bereiche', 'Temperaturverlauf simulieren', '3D-Heatmap (Planungshilfe, keine CFD-Simulation)'],
  cables: ['Kabel nummerieren', 'Kabeltypen und -farben', 'Start- und Endpunkt', 'Kabel im 3D-Modell', 'Kabelwege dokumentieren', 'Patchpanel-Ports', 'Kabellisten exportieren'],
  inventory: ['Seriennummern und Inventarnummern', 'Kaufdatum, Garantie, Preis', 'Standort je Gerät'],
  monitoring: ['Status, Temperatur und Auslastung live', 'Anbindung an SNMP/Redfish/PDU-APIs'],
  docs: ['Technische Dokumentation je Schrank', 'Anhänge und Notizen'],
  reports: ['Stücklisten, Belegungspläne, Kabellisten', 'Export als PDF/CSV'],
  settings: ['Benutzer und Rollen', 'Kunden/Mandanten', 'Datenexport und -import'],
}

export function Placeholder({ view }: { view: ViewId }) {
  const nav = NAV.find((n) => n.id === view)
  return (
    <section className="page">
      <header className="page-head">
        <h1>{nav?.label}</h1>
        <p className="muted">{nav?.hint}</p>
      </header>
      <div className="card placeholder">
        <p>Dieser Bereich ist geplant, aber in der ersten Version noch nicht umgesetzt.</p>
        {PLANNED[view] && (
          <>
            <h3>Geplanter Umfang</h3>
            <ul className="checklist">
              {PLANNED[view]!.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
