import { useRef, useState } from 'react'
import { useRackStore } from '../store/useRackStore'

const MAX_EDGE = 1800

/** Foto verkleinern (längste Kante 1800 px) und als JPEG-Data-URL speichern, damit es in den lokalen Speicher passt. */
function loadPhoto(file: File): Promise<{ url: string; aspect: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const src = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(src)
      resolve({ url: c.toDataURL('image/jpeg', 0.85), aspect: c.width / c.height })
    }
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error('Bild konnte nicht gelesen werden.')) }
    img.src = src
  })
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="slider">
      <span>{label}<output>{format(value)}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

/** Schwebendes Bedienfeld der Raumansicht: Position, Größe, Drehung und Foto. */
export function RoomControls() {
  const room = useRackStore((s) => s.room)
  const setRoom = useRackStore((s) => s.setRoom)
  const resetRoom = useRackStore((s) => s.resetRoom)
  const [open, setOpen] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const pct = (v: number) => `${Math.round(v * 100)} %`

  return (
    <div className={`room-controls glass${open ? '' : ' collapsed'}`}>
      <button type="button" className="room-controls-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>Raum anpassen</span>
        <span className="chev" aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div className="room-controls-body">
          <Slider label="Links / rechts" value={room.x} min={0} max={1} step={0.002} onChange={(x) => setRoom({ x })} format={pct} />
          <Slider label="Vorn / hinten (Standfläche)" value={room.y} min={0.3} max={1} step={0.002} onChange={(y) => setRoom({ y })} format={pct} />
          <Slider label="Größe" value={room.sizePerM} min={0.05} max={0.6} step={0.002} onChange={(sizePerM) => setRoom({ sizePerM })} format={(v) => `${Math.round(v * 500)} %`} />
          <Slider label="Drehung" value={room.rotationDeg} min={-180} max={180} step={1} onChange={(rotationDeg) => setRoom({ rotationDeg })} format={(v) => `${v}°`} />
          <div className="room-actions">
            <button type="button" className="btn small" onClick={() => file.current?.click()}>Eigenes Foto…</button>
            {room.imageUrl && <button type="button" className="btn small ghost" onClick={() => setRoom({ imageUrl: null })}>Beispielraum</button>}
            <button type="button" className="btn small ghost" onClick={resetRoom}>Zurücksetzen</button>
          </div>
          {error && <p className="form-error small">{error}</p>}
          <p className="hint">Tipp: Den Fußpunkt auf den Boden an die Wunschstelle legen, dann Größe und Drehung an Wand und Boden ausrichten.</p>
          <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const { url, aspect } = await loadPhoto(f)
              setError(null)
              setRoom({ imageUrl: url, imageAspect: aspect, x: 0.5, y: 0.8, sizePerM: 0.28, rotationDeg: 20 })
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Bild konnte nicht geladen werden.')
            }
          }} />
        </div>
      )}
    </div>
  )
}
