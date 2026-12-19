import { useMemo, useRef, useState } from 'react'
import { createBackup, parseBackup } from '../domain/backup'
import { fmtInt } from '../lib/format'
import type { AppUser, UserRole } from '../store/useRackStore'
import { ROLE_HINTS, ROLE_LABELS, currentUser, useRackStore } from '../store/useRackStore'
import { confirmAction } from '../store/useConfirm'
import { downloadFile } from '../lib/download'

const MAX_IMPORT_BYTES = 20 * 1024 * 1024

type Notice = { kind: 'ok' | 'error'; text: string } | null

export function Settings() {
  const racks = useRackStore((s) => s.racks)
  const customHardware = useRackStore((s) => s.customHardware)
  const replaceAll = useRackStore((s) => s.replaceAll)
  const storage = useRackStore((s) => s.storage)
  const resetToDemo = useRackStore((s) => s.resetToDemo)
  const companyName = useRackStore((s) => s.companyName)
  const setCompanyName = useRackStore((s) => s.setCompanyName)
  const fileRef = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const deviceCount = racks.reduce((a, r) => a + r.devices.length, 0)
  // Größe des gespeicherten Stands (aus dem Zustand berechnet, funktioniert auch ohne localStorage-Zugriff)
  const storedBytes = useMemo(() => new Blob([JSON.stringify({ racks, customHardware, storage })]).size, [racks, customHardware, storage])

  const exportBackup = () => {
    const file = createBackup({ racks, customHardware, storage })
    downloadFile(`rackmaster-sicherung-${file.exportedAt.slice(0, 10)}.json`, JSON.stringify(file, null, 2), 'application/json')
    setNotice({ kind: 'ok', text: `Sicherung mit ${racks.length} Schränken und ${customHardware.length} eigenen Komponenten erstellt.` })
  }

  const importBackup = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) return setNotice({ kind: 'error', text: 'Die Datei ist größer als 20 MB.' })
    const result = parseBackup(await file.text())
    if (fileRef.current) fileRef.current.value = ''
    if (!result.ok) return setNotice({ kind: 'error', text: result.reason })
    const { racks: r, customHardware: h, storage: st } = result.data
    const when = result.exportedAt ? ` vom ${new Date(result.exportedAt).toLocaleString('de-DE')}` : ''
    if (!(await confirmAction({ title: `Sicherung${when} einspielen?`, message: `${r.length} Schränke und ${h.length} eigene Komponenten ersetzen alle aktuellen Daten.`, confirmLabel: 'Einspielen', danger: true }))) return
    replaceAll(r, h, st)
    setNotice({ kind: 'ok', text: `Sicherung eingespielt: ${r.length} Schränke, ${h.length} eigene Komponenten.` })
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Settings</h1>
        <p className="muted">Einstellungen und Daten</p>
      </header>

      {notice && <div className={`toast inline ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.text}</div>}

      <div className="settings-grid">
        <div className="card">
          <h3>Gespeicherte Daten</h3>
          <dl className="facts">
            <div><dt>Schränke</dt><dd>{racks.length}</dd></div>
            <div><dt>Geräte</dt><dd>{deviceCount}</dd></div>
            <div><dt>Eigene Komponenten</dt><dd>{customHardware.length}</dd></div>
            <div><dt>Lager (Sideboard)</dt><dd>{storage.length} Positionen</dd></div>
            <div><dt>Speicher</dt><dd>{fmtInt(storedBytes / 1024)} KB</dd></div>
          </dl>
          <p className="muted small">Die Daten liegen nur in diesem Browser bzw. dieser App. Erstelle regelmäßig eine Sicherung, um sie zu übertragen oder vor Verlust zu schützen.</p>
        </div>

        <div className="card">
          <h3>Sicherung</h3>
          <p className="muted small">Exportiert alle Schränke, Geräte, Inventardaten und eigenen Komponenten als JSON-Datei.</p>
          <div className="row gap" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={exportBackup}>Sicherung herunterladen</button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Sicherung einspielen…</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importBackup(e.target.files?.[0])} />
          </div>
          <p className="muted small">Beim Einspielen wird die Datei zuerst geprüft. Erst nach deiner Bestätigung werden die aktuellen Daten ersetzt.</p>
        </div>

        <div className="card">
          <h3>Zurücksetzen</h3>
          <p className="muted small">Löscht alle Schränke und eigenen Komponenten und legt den Demo-Schrank neu an. Lade vorher eine Sicherung herunter, wenn du die Daten behalten willst.</p>
          <button type="button" className="btn danger" onClick={async () => {
            if (!(await confirmAction({ title: 'Alle Daten zurücksetzen?', message: 'Alle Schränke, eigenen Komponenten und das Lager werden gelöscht und der Demo-Schrank neu angelegt. Lade vorher eine Sicherung herunter, wenn du die Daten behalten willst.', confirmLabel: 'Alles zurücksetzen', danger: true }))) return
            resetToDemo()
            setNotice({ kind: 'ok', text: 'Auf Demo-Daten zurückgesetzt.' })
          }}>Alle Daten zurücksetzen</button>
        </div>

        <div className="card">
          <h3>Allgemein</h3>
          <label className="field"><span>Firma / Kunde</span>
            <input value={companyName} placeholder="erscheint auf der Dokumentation" onChange={(e) => setCompanyName(e.target.value)} />
          </label>
          <p className="muted small">Wird auf dem Deckblatt der Schrankdokumentation gedruckt.</p>
        </div>

        <Users notify={setNotice} />

        <div className="card about">
          <h3>Über RackMASTER</h3>
          <dl className="facts">
            <div><dt>Version</dt><dd>{__APP_VERSION__}</dd></div>
            <div><dt>Speicherort</dt><dd>Nur auf diesem Gerät</dd></div>
          </dl>
          <p className="muted small">
            <b>Datenschutz:</b> RackMASTER speichert alle Eingaben ausschließlich lokal in diesem Browser bzw. in der Desktop-App.
            Es werden keine Daten an Server übertragen, keine Cookies gesetzt und keine Analyse- oder Tracking-Dienste verwendet.
            Externe Inhalte werden nur geladen, wenn du bei eigenen Komponenten selbst eine https-Adresse für Bild oder 3D-Modell einträgst.
          </p>
          <p className="muted small">Die technischen Werte im Katalog sind Planungs-Richtwerte, keine verbindlichen Herstellerangaben; geschätzte Werte sind gekennzeichnet.</p>
        </div>
      </div>
    </section>
  )
}

function Users({ notify }: { notify: (n: Notice) => void }) {
  const users = useRackStore((s) => s.users)
  const me = useRackStore(currentUser)
  const saveUser = useRackStore((s) => s.saveUser)
  const deleteUser = useRackStore((s) => s.deleteUser)
  const setCurrentUser = useRackStore((s) => s.setCurrentUser)
  const [draft, setDraft] = useState<AppUser>({ id: '', name: '', role: 'planer' })
  const isAdmin = me?.role === 'admin'

  const save = (u: AppUser) => {
    const r = saveUser(u)
    notify(r.ok ? { kind: 'ok', text: `Benutzer „${u.name.trim()}“ gespeichert.` } : { kind: 'error', text: r.reason })
    return r.ok
  }

  return (
    <div className="card settings-wide">
      <h3>Benutzer und Rollen</h3>
      <p className="muted small">
        Profile auf diesem Gerät. Der angemeldete Name wird z. B. im Änderungsprotokoll eingetragen; die Rolle Betrachter sperrt alle Änderungen (Ansichtsmodus).
        Echte Anmeldung mit Passwort und getrennte Kundenbereiche (Mandanten) brauchen einen Server und folgen mit dem Backend.
      </p>
      <table className="table compact user-table">
        <thead><tr><th>Name</th><th>E-Mail</th><th>Rolle</th><th /></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className={u.id === me?.id ? 'selected-row' : ''}>
              <td><strong>{u.name}</strong>{u.id === me?.id && <span className="pill small">angemeldet</span>}</td>
              <td>{u.email ?? <span className="muted">–</span>}</td>
              <td>
                {isAdmin ? (
                  <select value={u.role} aria-label={`Rolle von ${u.name}`} onChange={(e) => save({ ...u, role: e.target.value as UserRole })}>
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                ) : ROLE_LABELS[u.role]}
              </td>
              <td className="actions">
                {u.id !== me?.id && <button type="button" className="btn small" onClick={() => setCurrentUser(u.id)}>Wechseln</button>}
                {isAdmin && u.id !== me?.id && (
                  <button type="button" className="icon-btn danger" aria-label={`${u.name} löschen`} onClick={async () => {
                    if (!(await confirmAction({ title: `Benutzer „${u.name}“ löschen?`, confirmLabel: 'Löschen', danger: true }))) return
                    const r = deleteUser(u.id)
                    if (!r.ok) notify({ kind: 'error', text: r.reason })
                  }}>✕</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {isAdmin ? (
        <form className="row gap user-form" onSubmit={(e) => { e.preventDefault(); if (save(draft)) setDraft({ id: '', name: '', role: 'planer' }) }}>
          <input required placeholder="Name" aria-label="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <input type="email" placeholder="E-Mail (optional)" aria-label="E-Mail" value={draft.email ?? ''} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          <select value={draft.role} aria-label="Rolle" onChange={(e) => setDraft({ ...draft, role: e.target.value as UserRole })}>
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
          <button type="submit" className="btn primary">Benutzer anlegen</button>
        </form>
      ) : (
        <p className="muted small">Benutzer verwalten nur Administratoren.</p>
      )}
      <ul className="role-hints muted small">
        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => <li key={r}><b>{ROLE_LABELS[r]}:</b> {ROLE_HINTS[r]}</li>)}
      </ul>
    </div>
  )
}
