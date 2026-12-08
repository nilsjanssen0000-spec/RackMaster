import * as THREE from 'three'
import type { HardwareModel } from '../../domain/types'

const PX_PER_U = 64
const FACE_W = 1024

const cache = new Map<string, THREE.CanvasTexture>()

function finish(canvas: HTMLCanvasElement, key: string): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}

function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)))
  return `#${c.getHexString()}`
}

function isLight(hex: string): boolean {
  const c = new THREE.Color(hex)
  return c.r * 0.299 + c.g * 0.587 + c.b * 0.114 > 0.5
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Frontblende eines Geräts, prozedural gezeichnet je nach Gerätetyp. */
export function faceTexture(hw: HardwareModel): THREE.CanvasTexture {
  const key = `face:${hw.id}:${hw.heightU}:${hw.color}:${hw.networkPorts}:${hw.type}`
  const hit = cache.get(key)
  if (hit) return hit

  const hU = Math.max(1, hw.heightU)
  const H = PX_PER_U * hU
  const canvas = document.createElement('canvas')
  canvas.width = FACE_W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const base = hw.color || '#2b2f36'
  const light = isLight(base)
  const ink = light ? '#1d2127' : '#e6e9ee'
  const inset = light ? shade(base, -0.25) : shade(base, -0.08)

  // Grundfläche mit leichtem Verlauf
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, shade(base, 0.06))
  g.addColorStop(1, shade(base, -0.06))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, FACE_W, H)

  // Rackwinkel links/rechts mit Schraublöchern
  const ear = 34
  ctx.fillStyle = shade(base, -0.12)
  ctx.fillRect(0, 0, ear, H)
  ctx.fillRect(FACE_W - ear, 0, ear, H)
  ctx.fillStyle = '#0b0d10'
  for (let u = 0; u < hU; u++) {
    const cy = u * PX_PER_U + PX_PER_U / 2
    for (const cx of [ear / 2, FACE_W - ear / 2]) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, 6, 9, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const left = ear + 16
  const right = FACE_W - ear - 16
  const type = hw.type.toLowerCase()

  const drawPorts = (count: number, x0: number, x1: number, color = '#0f1114') => {
    const rows = hU >= 2 || count > 24 ? 2 : 1
    const perRow = Math.ceil(Math.min(count, 96) / rows)
    const pw = Math.min(22, (x1 - x0) / perRow - 4)
    const ph = Math.min(18, (H - 20) / rows - 8)
    const gap = (x1 - x0 - perRow * pw) / Math.max(1, perRow - 1)
    const top = (H - rows * ph - (rows - 1) * 6) / 2
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < perRow; i++) {
        const x = x0 + i * (pw + gap)
        const y = top + r * (ph + 6)
        ctx.fillStyle = color
        ctx.fillRect(x, y, pw, ph)
        ctx.fillStyle = i % 3 === 0 ? '#3ad16b' : '#2a6b3d'
        ctx.fillRect(x + 2, y + 2, 3, 3)
      }
    }
  }

  const drawBays = (cols: number, rows: number, x0: number, x1: number) => {
    const bw = (x1 - x0) / cols
    const bh = (H - 12) / rows
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = x0 + c * bw + 3
        const y = 6 + r * bh + 3
        roundRect(ctx, x, y, bw - 6, bh - 6, 3)
        ctx.fillStyle = inset
        ctx.fill()
        ctx.fillStyle = '#0b0d10'
        ctx.fillRect(x + 6, y + (bh - 6) / 2 - 1, bw - 26, 3)
        ctx.fillStyle = (r + c) % 4 === 0 ? '#4aa3ff' : '#3ad16b'
        ctx.fillRect(x + bw - 16, y + 5, 4, 4)
      }
    }
  }

  const label = () => {
    ctx.fillStyle = ink
    ctx.font = `600 ${Math.min(22, PX_PER_U * 0.34)}px system-ui, sans-serif`
    ctx.textBaseline = 'middle'
    ctx.fillText(hw.manufacturer.toUpperCase(), left + 4, Math.min(H / 2, 22))
    ctx.font = `400 ${Math.min(16, PX_PER_U * 0.26)}px system-ui, sans-serif`
    ctx.globalAlpha = 0.75
    ctx.fillText(hw.model, left + 4, Math.min(H / 2, 22) + 20)
    ctx.globalAlpha = 1
  }

  switch (hw.category) {
    case 'server': {
      label()
      drawBays(hU >= 4 ? 6 : hU >= 2 ? 8 : 10, hU >= 4 ? 4 : hU >= 2 ? 2 : 1, left + 230, right - 30)
      break
    }
    case 'storage': {
      label()
      drawBays(12, Math.max(1, hU * 2), left + 230, right - 10)
      break
    }
    case 'network':
    case 'patch': {
      if (type.includes('kabel')) {
        // Kabelmanager: Bürstenleiste
        ctx.fillStyle = '#101216'
        roundRect(ctx, left + 20, H * 0.3, right - left - 40, H * 0.4, 6)
        ctx.fill()
        ctx.strokeStyle = '#2a2e35'
        for (let x = left + 26; x < right - 26; x += 6) {
          ctx.beginPath()
          ctx.moveTo(x, H * 0.32)
          ctx.lineTo(x + 2, H * 0.68)
          ctx.stroke()
        }
      } else {
        label()
        drawPorts(Math.max(hw.networkPorts, 4), left + 230, right - 20)
      }
      break
    }
    case 'power': {
      label()
      if (type.includes('usv')) {
        ctx.fillStyle = '#0d1a12'
        roundRect(ctx, right - 260, H * 0.25, 150, H * 0.5, 4)
        ctx.fill()
        ctx.fillStyle = '#3ad16b'
        ctx.font = '600 18px ui-monospace, monospace'
        ctx.fillText('ONLINE 230V', right - 250, H * 0.5)
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.arc(right - 80 + i * 26, H / 2, 8, 0, Math.PI * 2)
          ctx.fillStyle = '#1a1d22'
          ctx.fill()
        }
        // Lüftungsschlitze
        ctx.fillStyle = shade(base, -0.15)
        for (let x = left + 240; x < right - 300; x += 14) ctx.fillRect(x, H * 0.2, 6, H * 0.6)
      } else {
        for (let i = 0; i < 12; i++) {
          const x = left + 260 + i * ((right - left - 300) / 12)
          ctx.fillStyle = '#0f1114'
          roundRect(ctx, x, H * 0.22, 34, H * 0.56, 4)
          ctx.fill()
        }
      }
      break
    }
    case 'cooling': {
      const n = 4
      const step = (right - left) / n
      for (let i = 0; i < n; i++) {
        const cx = left + step * (i + 0.5)
        ctx.beginPath()
        ctx.arc(cx, H / 2, Math.min(H * 0.42, step * 0.4), 0, Math.PI * 2)
        ctx.fillStyle = '#0b0d10'
        ctx.fill()
        ctx.strokeStyle = '#3a3f47'
        ctx.lineWidth = 2
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(cx, H / 2)
          ctx.lineTo(cx + Math.cos(a) * H * 0.38, H / 2 + Math.sin(a) * H * 0.38)
          ctx.stroke()
        }
      }
      break
    }
    case 'security': {
      label()
      ctx.fillStyle = shade(base, -0.2)
      roundRect(ctx, FACE_W / 2 - 120, H * 0.3, 240, H * 0.4, 8)
      ctx.fill()
      break
    }
    case 'accessory': {
      if (type.includes('fachboden')) {
        ctx.fillStyle = shade(base, -0.2)
        ctx.fillRect(left, H * 0.75, right - left, H * 0.2)
      }
      break
    }
  }

  return finish(canvas, key)
}

/** Lochraster der Montageschiene (3 Löcher pro U), vertikal wiederholt. */
export function railTexture(heightU: number): THREE.CanvasTexture {
  const key = `rail:${heightU}`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = PX_PER_U * heightU
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#23262b'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#050607'
  for (let u = 0; u < heightU; u++) {
    for (const f of [0.18, 0.5, 0.82]) {
      const y = u * PX_PER_U + PX_PER_U * f
      ctx.fillRect(10, y - 4, 12, 8)
    }
    ctx.fillStyle = '#3a3f47'
    ctx.fillRect(0, u * PX_PER_U, 32, 1)
    ctx.fillStyle = '#050607'
  }
  const tex = finish(canvas, key)
  tex.flipY = true
  return tex
}

/** U-Nummerierung neben der Schiene (U1 unten). */
export function uLabelTexture(heightU: number): THREE.CanvasTexture {
  const key = `ulabel:${heightU}`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = PX_PER_U * heightU
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#c9ced6'
  ctx.font = '600 34px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let u = 1; u <= heightU; u++) {
    const y = canvas.height - (u - 0.5) * PX_PER_U
    ctx.fillText(String(u), 32, y, 60)
  }
  return finish(canvas, key)
}

/** Alpha-Maske einer perforierten Tür (weiß = Blech, schwarz = Loch). */
export function perforationTexture(): THREE.CanvasTexture {
  const key = 'perf'
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 64, 64)
  ctx.fillStyle = '#000000'
  for (const [x, y] of [[16, 16], [48, 16], [32, 48], [0, 48], [64, 48]]) {
    ctx.beginPath()
    ctx.moveTo(x, y - 11)
    ctx.lineTo(x + 11, y)
    ctx.lineTo(x, y + 11)
    ctx.lineTo(x - 11, y)
    ctx.closePath()
    ctx.fill()
  }
  const tex = finish(canvas, key)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}
