import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Bildschirmhintergrund: dunkel mit roten und grauen Wellenbändern */
export function useRedWaveScreen(variant = 0) {
  const tex = useMemo(() => canvasTex(512, 300, (g) => {
    const bg = g.createLinearGradient(0, 0, 512, 300)
    bg.addColorStop(0, '#08080a'); bg.addColorStop(1, '#16090b')
    g.fillStyle = bg
    g.fillRect(0, 0, 512, 300)
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = k % 3 === 0 ? 'rgba(210,210,220,0.35)' : `rgba(255,${30 + k * 8},${50 + k * 5},${0.35 + (k % 4) * 0.12})`
      g.lineWidth = 1.5 + (k % 3)
      g.beginPath()
      for (let x = 0; x <= 512; x += 8) {
        const y = 170 + Math.sin(x / (70 + k * 6) + k * 0.6 + variant) * (40 + k * 4) - k * 6
        if (x) g.lineTo(x, y); else g.moveTo(x, y)
      }
      g.stroke()
    }
    // Taskleiste
    g.fillStyle = 'rgba(255,255,255,0.06)'
    g.fillRect(0, 288, 512, 12)
  }), [variant])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

