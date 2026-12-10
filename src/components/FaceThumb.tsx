import { useEffect, useRef, useState } from 'react'
import type { HardwareModel } from '../domain/types'
import { faceThumbnail } from './rack3d/textures'

/**
 * Frontansicht eines Geräts als Vorschaubild. Das Bild wird erst gezeichnet, wenn der Eintrag
 * in die Nähe des sichtbaren Bereichs kommt, und danach zwischengespeichert. So bleiben auch
 * lange Listen flüssig.
 */
export function FaceThumb({ hw, className = '' }: { hw: HardwareModel; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || visible) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setVisible(true); io.disconnect() }
    }, { rootMargin: '300px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [visible])

  if (hw.mountType === 'module') return <ModuleThumb hw={hw} className={className} />
  const zeroU = hw.mountType === 'zeroU' || hw.heightU === 0
  const units = Math.min(4, Math.max(1, hw.heightU))
  const src = hw.imageUrl ?? (visible && !zeroU ? faceThumbnail(hw) : undefined)
  return (
    <span ref={ref} className={`face-thumb u${units}${zeroU ? ' zero' : ''} ${className}`} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : zeroU ? <span className={`zero-strip cat-${hw.category}`}><i /><i /><i /><i /><i /><i /></span> : null}
    </span>
  )
}

/** Steckmodul (Pi-Platine) oder Zubehör als kleine Zeichnung */
function ModuleThumb({ hw, className }: { hw: HardwareModel; className: string }) {
  const zero = hw.module?.form === 'pi-zero'
  if (hw.module) {
    const w = zero ? 46 : 60
    const h = zero ? 21 : 40
    return (
      <span className={`face-thumb module ${className}`} aria-hidden="true">
        <svg viewBox="0 0 64 44" width="64" height="44">
          <rect x={(64 - w) / 2} y={(44 - h) / 2} width={w} height={h} rx={3} fill="#2f8f4e" />
          <rect x={(64 - w) / 2 + 4} y={(44 - h) / 2 + 2} width={w - 8} height={3} fill="#d4af37" opacity={0.8} />
          <rect x={30} y={18} width={9} height={9} fill="#c8ccd0" />
          {!zero && <><rect x={52} y={6} width={9} height={8} fill="#c8ccd0" /><rect x={52} y={16} width={9} height={8} fill="#c8ccd0" /><rect x={52} y={27} width={9} height={11} fill="#c8ccd0" /></>}
        </svg>
      </span>
    )
  }
  return (
    <span className={`face-thumb module ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 44" width="64" height="44">
        <rect x={10} y={10} width={44} height={24} rx={4} fill={hw.color} />
        <circle cx={18} cy={22} r={3} fill="#fff" opacity={0.7} />
      </svg>
    </span>
  )
}
