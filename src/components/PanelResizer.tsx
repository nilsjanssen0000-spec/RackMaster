import { useRef } from 'react'
import type { PanelId } from '../domain/panelLayout'
import { clampPanel, navDragState } from '../domain/panelLayout'
import { usePanelStore } from '../store/usePanelStore'

/**
 * Griff zum Verschieben einer Leistenkante. side: auf welcher Seite die Leiste liegt
 * ('start' = links, Ziehen nach rechts macht sie breiter; 'end' = rechts, umgekehrt).
 * Doppelklick setzt die Standardbreite zurück, Pfeiltasten verschieben in 16-px-Schritten.
 */
export function PanelResizer({ id, side, label }: { id: PanelId; side: 'start' | 'end'; label: string }) {
  const width = usePanelStore((s) => s.widths[id])
  const setWidth = usePanelStore((s) => s.setWidth)
  const reset = usePanelStore((s) => s.reset)
  const drag = useRef<{ x: number; w: number } | null>(null)

  const apply = (w: number) => {
    // Navigation: schmal ziehen klappt sie auf Symbole zusammen, breiter ziehen wieder auf
    if (id === 'nav') {
      const mini = navDragState(w) === 'mini'
      usePanelStore.getState().setNavMini(mini)
      if (mini) return
    }
    setWidth(id, clampPanel(id, w, usePanelStore.getState().widths, window.innerWidth))
  }

  return (
    <div
      className={`panel-resizer ${side}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={`${label}: Breite ändern`}
      aria-valuenow={width}
      tabIndex={0}
      title="Ziehen zum Verschieben · Doppelklick: Standardbreite"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, w: id === 'nav' && usePanelStore.getState().navMini ? 64 : width }
        document.body.classList.add('resizing')
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const dx = e.clientX - d.x
        apply(side === 'start' ? d.w + dx : d.w - dx)
      }}
      onPointerUp={(e) => {
        drag.current = null
        document.body.classList.remove('resizing')
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
      }}
      onPointerCancel={() => { drag.current = null; document.body.classList.remove('resizing') }}
      onDoubleClick={() => { reset(id); if (id === 'nav') usePanelStore.getState().setNavMini(false) }}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0
        if (!step) return
        e.preventDefault()
        apply(width + (side === 'start' ? step : -step))
      }}
    />
  )
}
