import { Icon } from '../components/Icon'
import { latest, rackLevel } from '../domain/monitoring'
import { computePower, computeStats, validateRack } from '../domain/rackLogic'
import { StatusPill } from './Monitoring'
import { fmtEur, fmtInt, fmt1 } from '../lib/format'
import { navigate } from '../lib/router'
import { useHardwareLookup, useRackStore } from '../store/useRackStore'
import { confirmAction } from '../store/useConfirm'

export function Dashboard() {
  const racks = useRackStore((s) => s.racks)
  const createRack = useRackStore((s) => s.createRack)
  const duplicateRack = useRackStore((s) => s.duplicateRack)
  const deleteRack = useRackStore((s) => s.deleteRack)
  const setActive = useRackStore((s) => s.setActiveRack)
  const { lookup } = useHardwareLookup()

  const rows = racks.map((r) => ({
    rack: r,
    stats: computeStats(r, lookup),
    power: computePower(r, lookup),
    warnings: validateRack(r, lookup),
  }))
  const totals = rows.reduce(
    (a, x) => ({
      u: a.u + x.stats.usedU,
      uMax: a.uMax + x.rack.config.heightU,
      w: a.w + x.power.totalW,
      devices: a.devices + x.stats.deviceCount,
      price: a.price + x.stats.priceEur,
    }),
    { u: 0, uMax: 0, w: 0, devices: 0, price: 0 },
  )

  const open = (id: string) => {
    setActive(id)
    navigate('designer')
  }

  return (
    <section className="page">
      <header className="page-head row">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Übersicht aller Serverschränke</p>
        </div>
        <div className="row gap">
          <button type="button" className="btn" onClick={() => navigate('rack-library')}>Aus Vorlage</button>
          <button type="button" className="btn primary" onClick={() => { createRack(`Schrank ${racks.length + 1}`); navigate('designer') }}>
            <Icon name="plus" /> Neuer Schrank
          </button>
        </div>
      </header>

      <div className="kpis">
        <div className="kpi"><span>Schränke</span><b>{racks.length}</b></div>
        <div className="kpi"><span>Geräte</span><b>{totals.devices}</b></div>
        <div className="kpi"><span>Belegung</span><b>{totals.uMax ? Math.round((totals.u / totals.uMax) * 100) : 0} %</b><small>{totals.u} von {totals.uMax} U</small></div>
        <div className="kpi"><span>Leistung gesamt</span><b>{fmtInt(totals.w)} W</b></div>
        <div className="kpi"><span>Hardwarewert</span><b>{fmtEur(totals.price)}</b></div>
      </div>

      {racks.length === 0 ? (
        <div className="card empty"><p>Noch keine Schränke angelegt.</p></div>
      ) : (
        <div className="rack-cards">
          {rows.map(({ rack: r, stats, power, warnings }) => {
            const errors = warnings.filter((w) => w.level === 'error').length
            const pct = Math.round((stats.usedU / r.config.heightU) * 100)
            return (
              <article key={r.id} className="card rack-card">
                <header>
                  <div>
                    <h2>{r.name}</h2>
                    <p className="muted">{r.location || 'Kein Standort'} · {r.config.heightU}U · {r.config.widthMm}×{r.config.depthMm} mm</p>
                  </div>
                  {warnings.length > 0 && (
                    <span className={`pill ${errors ? 'error' : 'warn'}`} title={warnings.map((w) => w.message).join('\n')}>
                      <Icon name="warn" size={14} /> {warnings.length}
                    </span>
                  )}
                </header>
                <div className="meter" aria-label={`Belegung ${pct} %`}>
                  <div style={{ width: `${pct}%` }} />
                </div>
                <dl className="facts">
                  <div><dt>Belegt</dt><dd>{stats.usedU}/{r.config.heightU} U</dd></div>
                  <div><dt>Leistung</dt><dd className={`pw-${power.status}`}>{fmtInt(power.totalW)} W</dd></div>
                  <div><dt>Reserve</dt><dd>{fmtInt(power.reserveW)} W</dd></div>
                  <div><dt>Gewicht</dt><dd>{fmt1(stats.weightKg)} kg</dd></div>
                  <div><dt>Geräte</dt><dd>{stats.deviceCount}</dd></div>
                  <div><dt>Wert</dt><dd>{fmtEur(stats.priceEur)}</dd></div>
                  <div><dt>Zuluft (Messung)</dt><dd>{(() => { const m = latest(r.readings ?? [], 'inletC'); return m ? `${fmt1(m.inletC!)} °C` : '–' })()}</dd></div>
                  <div><dt>Monitoring</dt><dd><StatusPill level={rackLevel(r.readings ?? [], power.capacityW, r.power.warnThresholdPct)} /></dd></div>
                </dl>
                <footer className="row gap">
                  <button type="button" className="btn primary" onClick={() => open(r.id)}>Im Studio öffnen</button>
                  <button type="button" className="icon-btn" title="Duplizieren" aria-label={`${r.name} duplizieren`} onClick={() => duplicateRack(r.id)}><Icon name="copy" /></button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="Löschen"
                    aria-label={`${r.name} löschen`}
                    onClick={async () => { if (await confirmAction({ title: `Schrank „${r.name}“ löschen?`, message: 'Geräte, Kabel, Messwerte und Dokumentation dieses Schranks werden entfernt. Das lässt sich nicht rückgängig machen.', confirmLabel: 'Schrank löschen', danger: true })) deleteRack(r.id) }}
                  >
                    <Icon name="trash" />
                  </button>
                </footer>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
