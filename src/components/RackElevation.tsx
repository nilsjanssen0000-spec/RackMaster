import type React from 'react'
import { useRef, useState } from 'react'
import type { HardwareLookup } from '../domain/rackLogic'
import { deviceName, occupiesUnits } from '../domain/rackLogic'
import type { Rack } from '../domain/types'
import { CATEGORY_LABELS } from '../domain/types'
import { deviceHw } from '../domain/modules'

const ROW_H = 20
export const DND_HW = 'application/x-rackmaster-hw'
export const DND_DEV = 'application/x-rackmaster-dev'

interface Props {
  rack: Rack
  lookup: HardwareLookup
  selectedId: string | null
  errorIds: Set<string>
  onSelect: (id: string) => void
  onDropHardware: (hardwareId: string, positionU: number) => void
  onDropDevice: (deviceId: string, positionU: number) => void
}

/** 2D-Frontansicht mit Höheneinheiten. Geräte per Drag & Drop platzieren und verschieben. */
export function RackElevation({ rack, lookup, selectedId, errorIds, onSelect, onDropHardware, onDropDevice }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [hoverU, setHoverU] = useState<number | null>(null)
  const n = rack.config.heightU

  const uFromEvent = (e: React.DragEvent) => {
    const rect = ref.current!.getBoundingClientRect()
    const row = Math.floor((e.clientY - rect.top) / ROW_H)
    return Math.min(n, Math.max(1, n - row))
  }

  const isOurDrag = (e: React.DragEvent) =>
    e.dataTransfer.types.includes(DND_HW) || e.dataTransfer.types.includes(DND_DEV)

  return (
    <div className="elevation-wrap">
      <div className="elevation-numbers" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} style={{ height: ROW_H }}>{n - i}</div>
        ))}
      </div>
      <div
        ref={ref}
        className="elevation"
        style={{ gridTemplateRows: `repeat(${n}, ${ROW_H}px)` }}
        role="list"
        aria-label={`Belegung ${n} Höheneinheiten`}
        onDragOver={(e) => {
          if (!isOurDrag(e)) return
          e.preventDefault()
          setHoverU(uFromEvent(e))
        }}
        onDragLeave={() => setHoverU(null)}
        onDrop={(e) => {
          e.preventDefault()
          const u = uFromEvent(e)
          setHoverU(null)
          const hwId = e.dataTransfer.getData(DND_HW)
          const devId = e.dataTransfer.getData(DND_DEV)
          if (hwId) onDropHardware(hwId, u)
          else if (devId) onDropDevice(devId, u)
        }}
      >
        {Array.from({ length: n }, (_, i) => (
          <div key={`row${i}`} className={`elevation-row${hoverU === n - i ? ' hover' : ''}`} style={{ gridRow: i + 1, gridColumn: 1 }} />
        ))}
        {rack.devices.map((d) => {
          const hw = deviceHw(d, lookup)
          if (!hw || !occupiesUnits(hw)) return null
          const top = d.positionU + hw.heightU - 1
          const rowStart = n - top + 1
          if (rowStart < 1 || d.positionU < 1) return null
          return (
            <button
              type="button"
              role="listitem"
              key={d.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_DEV, d.id)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onClick={() => onSelect(d.id)}
              className={`elevation-device cat-${hw.category}${d.id === selectedId ? ' selected' : ''}${errorIds.has(d.id) ? ' error' : ''}`}
              style={{ gridRow: `${rowStart} / span ${hw.heightU}`, gridColumn: 1 }}
              title={`${deviceName(d, hw)} · ${CATEGORY_LABELS[hw.category]} · U${d.positionU}${hw.heightU > 1 ? `–U${top}` : ''}`}
            >
              <span className="ed-name">{deviceName(d, hw)}</span>
              <span className="ed-meta">{hw.heightU}U · {hw.powerW} W</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
