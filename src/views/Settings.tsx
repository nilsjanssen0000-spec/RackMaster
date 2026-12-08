import { useRef, useState } from 'react'
import { createBackup, parseBackup } from '../domain/backup'
import { fmtInt } from '../lib/format'
import { useRackStore } from '../store/useRackStore'

const MAX_IMPORT_BYTES = 20 * 1024 * 1024

type Notice = { kind: 'ok' | 'error'; text: string } | null

export function Settings() {
  const racks = useRackStore((s) => s.racks)
  const customHardware = useRackStore((s) => s.customHardware)
  const replaceAll = useRackStore((s) => s.replaceAll)
  const resetToDemo = useRackStore((s) => s.resetToDemo)
  const fileRef = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const deviceCount = racks.reduce((a, r) => a + r.devices.length, 0)
  const storedBytes = new Blob([localStorage.getItem('rackmaster-v1') ?? '']).size

  const exportBackup = () => {
    const file = createBackup({ racks, customHardware })
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rackmaster-sicherung-${file.exportedAt.slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setNotice({ kind: 'ok', text: `Sicherung mit ${racks.length} Schränken und ${customHardware.length} eigenen Komponenten erstellt.` })
  }

  const importBackup = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) return setNotice({ kind: 'error', text: 'Die Datei ist größer als 20 MB.' })
    const result = parseBackup(await file.text())
    if (fileRef.current) fileRef.current.value = ''
    if (!result.ok) return setNotice({ kind: 'error', text: result.reason })
    const { racks: r, customHardware: h } = result.data
    const when = result.exportedAt ? ` vom ${new Date(result.exportedAt).toLocaleString('de-DE')}` : ''
    if (!window.confirm(`Sicherung${when} einspielen? ${r.length} Schränke und ${h.length} eigene Komponenten ersetzen alle aktuellen Daten.`)) return
    replaceAll(r, h)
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
          <button type="button" className="btn danger" onClick={() => {
            if (!window.confirm('Wirklich alle Daten löschen und den Demo-Schrank wiederherstellen?')) return
            resetToDemo()
            setNotice({ kind: 'ok', text: 'Auf Demo-Daten zurückgesetzt.' })
          }}>Alle Daten zurücksetzen</button>
        </div>

        <div className="card">
          <h3>Benutzer und Mandanten</h3>
          <p className="muted small">Benutzerkonten, Rollen und getrennte Kundenbereiche brauchen einen Server mit Datenbank. Das ist für eine spätere Version geplant; bis dahin arbeitet RackMaster lokal ohne Anmeldung.</p>
        </div>
      </div>
    </section>
  )
}
