import { useState } from 'react'
import { useRackStore } from '../store/useRackStore'

/** Schwebendes Bedienfeld der Raumansicht. */
export function RoomControls() {
  const room = useRackStore((s) => s.room)
  const setRoom = useRackStore((s) => s.setRoom)
  const resetRoom = useRackStore((s) => s.resetRoom)
  const [open, setOpen] = useState(false)
  return (
    <div className={`room-controls glass${open ? '' : ' collapsed'}`}>
      <button type="button" className="room-controls-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>Raum</span>
        <span className="chev" aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div className="room-controls-body">
          <div className="room-actions">
            <button type="button" className="btn small" aria-pressed={!!room.serverDoor} onClick={() => setRoom({ serverDoor: !room.serverDoor })}>
              {room.serverDoor ? 'Serverraum-Tür schließen' : 'Serverraum-Tür öffnen'}
            </button>
          </div>
          <div className="room-actions">
            <button type="button" className="btn small ghost" onClick={resetRoom}>Zurücksetzen</button>
          </div>
          <p className="hint">Die zehn Stellplätze liegen im Serverraum hinter der Glasfront rechts vom Pflanzenbild. Die Glastür öffnet auch per Klick. Einzelne Schränke verschiebst du mit „Schränke verschieben“.</p>
        </div>
      )}
    </div>
  )
}
