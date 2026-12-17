import { useEffect, useRef } from 'react'
import { useConfirmStore } from '../store/useConfirm'

/** Zeigt den jeweils offenen Bestätigungsdialog (einmal in App eingebunden). */
export function ConfirmHost() {
  const req = useConfirmStore((s) => s.open)
  const answer = useConfirmStore((s) => s.answer)
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!req) return
    const before = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); answer(false) }
    }
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('keydown', onKey, true); before?.focus?.() }
  }, [req, answer])
  if (!req) return null
  return (
    <div className="modal-backdrop confirm-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) answer(false) }}>
      <div className="modal confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby={req.message ? 'confirm-msg' : undefined}>
        <h2 id="confirm-title">{req.title}</h2>
        {req.message && <p id="confirm-msg" className="muted">{req.message}</p>}
        <div className="row gap end">
          <button ref={cancelRef} type="button" className="btn" onClick={() => answer(false)}>Abbrechen</button>
          <button type="button" className={`btn ${req.danger ? 'danger-solid' : 'primary'}`} onClick={() => answer(true)}>{req.confirmLabel ?? 'Bestätigen'}</button>
        </div>
      </div>
    </div>
  )
}
