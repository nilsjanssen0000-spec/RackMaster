import { useState } from 'react'
import { useRackStore } from '../store/useRackStore'

/** Schwebendes Bedienfeld der Raumansicht. */
export function RoomControls() {
  const room = useRackStore((s) => s.room)
  const setRoom = useRackStore((s) => s.setRoom)
  const resetRoom = useRackStore((s) => s.resetRoom)
  const [open, setOpen] = useState(false)
  const niche = room.niche ?? 'left'
  return (
    <div className={`room-controls glass${open ? '' : ' collapsed'}`}>
      <button type="button" className="room-controls-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>Raum</span>
        <span className="chev" aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div className="room-controls-body">
          <div className="segmented small" role="group" aria-label="Wandnische">
            <button type="button" className={niche === 'left' ? 'active' : ''} aria-pressed={niche === 'left'} onClick={() => setRoom({ niche: 'left' })}>Nische links</button>
            <button type="button" className={niche === 'right' ? 'active' : ''} aria-pressed={niche === 'right'} onClick={() => setRoom({ niche: 'right' })}>Nische rechts</button>
          </div>
          <div className="room-actions">
            <button type="button" className="btn small ghost" onClick={resetRoom}>Zurücksetzen</button>
          </div>
          <p className="hint">Bevorzugte Nische für Schränke ohne festen Platz: links oder rechts vom Pflanzenbild, Wandschränke hängen dort. Einzelne Schränke verschiebst du mit „Schränke verschieben“.</p>
        </div>
      )}
    </div>
  )
}
