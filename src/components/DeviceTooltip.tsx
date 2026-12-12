import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Rack } from '../domain/types'
import type { HardwareLookup } from '../domain/rackLogic'
import { deviceInfo } from '../domain/deviceInfo'
import { useHoverStore } from '../store/useHoverStore'

/** Verzögerung, bis das Pop-up erscheint (Maus bleibt auf dem Gerät) */
const DELAY_MS = 600

/**
 * Info-Pop-up zu einem Gerät, wenn die Maus eine Weile darauf bleibt (Nils' Wunsch 2026-12-12).
 * Verschwindet beim Verlassen des Geräts, bei Mausklick und beim Kameraziehen.
 */
export function DeviceTooltip({ racks, lookup }: { racks: Rack[]; lookup: HardwareLookup }) {
  const tip = useHoverStore((s) => s.tip)
  const clearTip = useHoverStore((s) => s.clearTip)
  const [shown, setShown] = useState<string | null>(null)
  const key = tip ? `${tip.rackId}:${tip.deviceId}` : null

  useEffect(() => {
    if (!key) return
    const t = window.setTimeout(() => setShown(key), DELAY_MS)
    return () => { window.clearTimeout(t); setShown(null) }
  }, [key])

  useEffect(() => {
    const down = () => clearTip()
    window.addEventListener('pointerdown', down)
    window.addEventListener('wheel', down, { passive: true })
    window.addEventListener('keydown', down)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('wheel', down)
      window.removeEventListener('keydown', down)
    }
  }, [clearTip])

  if (!tip || shown !== key) return null
  const device = racks.find((r) => r.id === tip.rackId)?.devices.find((d) => d.id === tip.deviceId)
  const info = device ? deviceInfo(device, lookup) : null
  if (!info) return null
  const W = 300
  const left = Math.min(tip.x + 18, window.innerWidth - W - 12)
  const top = Math.min(tip.y + 18, window.innerHeight - 40 - info.rows.length * 22 - 60)
  // per Portal an <body>, damit position: fixed nicht von transformierten Eltern verschoben wird
  return createPortal(
    <div className="device-tip" role="tooltip" style={{ left, top, width: W }}>
      <b className="device-tip-title">{info.title}</b>
      {info.subtitle && <span className="device-tip-sub">{info.subtitle}</span>}
      <dl>
        {info.rows.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {info.note && <span className="device-tip-note">{info.note}</span>}
    </div>,
    document.body,
  )
}
