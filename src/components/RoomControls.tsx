import { useState } from 'react'
import { useRackStore } from '../store/useRackStore'

/** Schwebendes Bedienfeld der Raumansicht. */
export function RoomControls() {
  const room = useRackStore((s) => s.room)
  const setRoom = useRackStore((s) => s.setRoom)
  const resetRoom = useRackStore((s) => s.resetRoom)
  const [open, setOpen] = useState(false)
  const offset = room.wallOffset ?? 0
  return (
    <div className={`room-controls glass${open ? '' : ' collapsed'}`}>
      <button type="button" className="room-controls-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>Raum</span>
        <span className="chev" aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div className="room-controls-body">
          <label className="slider">
            <span>Position an der Wand<output>{offset > 0 ? '+' : ''}{offset.toFixed(2).replace('.', ',')} m</output></span>
            <input type="range" min={-1.6} max={0.6} step={0.01} value={offset} onChange={(e) => setRoom({ wallOffset: Number(e.target.value) })} />
          </label>
          <div className="room-actions">
            <button type="button" className="btn small ghost" onClick={resetRoom}>Zurücksetzen</button>
          </div>
          <p className="hint">Freistehende Schränke stehen an der Wand, Wandschränke (Montage „Wandmontage“) hängen dort. Mit der Maus drehen und zoomen.</p>
        </div>
      )}
    </div>
  )
}
