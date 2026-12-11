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


/** Bildschirme des Master-Arbeitsplatzes: Rack-Übersicht (Ultrawide), Netzwerk-Topologie, Code, Messwerte */
export function useMasterScreens() {
  const tex = useMemo(() => makeMasterScreens(), [])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  return tex
}

function makeMasterScreens() {
    let v = 11
    const rnd = () => { v = (v * 16807) % 2147483647; return v / 2147483647 }
    const frame = (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.fillStyle = '#0a0a0c'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#141418'
      g.fillRect(0, 0, w, 18)
      g.fillStyle = '#ff2a3a'
      g.fillRect(8, 6, 6, 6)
    }
    // 49"-Ultrawide: Schrankansichten mit belegten Höheneinheiten und Auslastungskurve
    const ultra = canvasTex(1024, 280, (g) => {
      frame(g, 1024, 280)
      for (let r = 0; r < 6; r++) {
        const x = 20 + r * 100
        g.strokeStyle = '#2a2b31'
        g.strokeRect(x, 32, 80, 230)
        for (let u = 0; u < 22; u++) {
          if (rnd() < 0.55) {
            g.fillStyle = rnd() < 0.15 ? '#ff2a3a' : `rgba(200,205,215,${0.25 + rnd() * 0.35})`
            g.fillRect(x + 4, 36 + u * 10, 72, 8)
          }
        }
      }
      g.strokeStyle = '#ff2a3a'
      g.lineWidth = 2
      g.beginPath()
      for (let x = 0; x <= 360; x += 6) {
        const y = 200 - Math.sin(x / 40) * 40 - rnd() * 30
        if (x) g.lineTo(640 + x, y); else g.moveTo(640, y)
      }
      g.stroke()
      g.fillStyle = 'rgba(255,255,255,0.75)'
      g.font = 'bold 40px sans-serif'
      g.fillText('3.680 W', 650, 80)
      g.font = '18px sans-serif'
      g.fillStyle = 'rgba(255,255,255,0.45)'
      g.fillText('Leistung gesamt · 6 Schränke · 142 Geräte', 650, 108)
    })
    // Netzwerk-Topologie
    const net = canvasTex(512, 300, (g) => {
      frame(g, 512, 300)
      const nodes: [number, number][] = [[256, 60]]
      for (let i = 0; i < 4; i++) nodes.push([80 + i * 117, 150])
      for (let i = 0; i < 9; i++) nodes.push([40 + i * 54, 245])
      g.strokeStyle = 'rgba(255,42,58,0.6)'
      g.lineWidth = 1.5
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(256, 60); g.lineTo(nodes[i][0], 150); g.stroke() }
      for (let i = 5; i < nodes.length; i++) { const p = nodes[1 + Math.floor((i - 5) / 2.3)]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(nodes[i][0], nodes[i][1]); g.stroke() }
      nodes.forEach(([x, y], i) => { g.fillStyle = i === 0 ? '#ff2a3a' : '#d8dae0'; g.fillRect(x - 12, y - 8, 24, 16) })
    })
    // Code-Editor
    const code = canvasTex(300, 512, (g) => {
      frame(g, 300, 512)
      for (let y = 30; y < 505; y += 13) {
        let x = 12 + Math.floor(rnd() * 4) * 14
        const n = 2 + Math.floor(rnd() * 5)
        for (let k = 0; k < n; k++) {
          const w = 12 + rnd() * 50
          g.fillStyle = ['#ff5a66', '#c9ccd4', '#8a8f9c', '#ffb066', '#9fd0ff'][Math.floor(rnd() * 5)]
          g.fillRect(x, y, w, 6)
          x += w + 6
          if (x > 280) break
        }
      }
    })
    // Messwerte: Kacheln mit Balken
    const stats = canvasTex(300, 512, (g) => {
      frame(g, 300, 512)
      for (let i = 0; i < 6; i++) {
        const y = 30 + i * 80
        g.fillStyle = '#141418'
        g.fillRect(10, y, 280, 70)
        g.fillStyle = i === 2 ? '#ff2a3a' : '#c9ccd4'
        g.fillRect(20, y + 46, 40 + rnd() * 220, 8)
        g.fillStyle = 'rgba(255,255,255,0.7)'
        g.font = 'bold 22px sans-serif'
        g.fillText(`${(20 + rnd() * 60).toFixed(1)} ${['°C', '%', 'kW', 'A', 'dB', 'Gbit/s'][i]}`, 20, y + 32)
      }
    })
    return { ultra, net, code, stats }
}
