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

  const zeroU = hw.mountType === 'zeroU' || hw.heightU === 0
  const units = Math.min(4, Math.max(1, hw.heightU))
  const src = hw.imageUrl ?? (visible && !zeroU ? faceThumbnail(hw) : undefined)
  return (
    <span ref={ref} className={`face-thumb u${units}${zeroU ? ' zero' : ''} ${className}`} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : zeroU ? <span className={`zero-strip cat-${hw.category}`}><i /><i /><i /><i /><i /><i /></span> : null}
    </span>
  )
}
