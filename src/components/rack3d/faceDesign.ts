import * as THREE from 'three'
import type { HardwareModel } from '../../domain/types'

/**
 * Prozedural gezeichnete Frontblenden. Maßstab: 1024 px = 482,6 mm (19"-Front inkl. Rackwinkel),
 * 1 HE = 94 px, damit Pixel quadratisch sind und Kreise rund bleiben.
 * Zwei Leinwände: `color` (sichtbare Oberfläche) und `glow` (nur leuchtende LEDs/Displays, als Emissive-Map).
 */
export const FACE_W = 1024
export const FACE_PX_PER_U = 94
const PX_PER_MM = FACE_W / 482.6
const mm = (v: number) => v * PX_PER_MM

/** Akzentfarben der Hersteller (für Logo-Schriftzug und Zierleisten) */
const ACCENT: Record<string, string> = {
  dell: '#1e88e5', hpe: '#01a982', lenovo: '#e2231a', fujitsu: '#e60012', supermicro: '#2b6cb0',
  cisco: '#049fd9', ubiquiti: '#2f7bff', mikrotik: '#d9363e', 'tp-link': '#4acbd6', netgear: '#8e5bd6',
  apc: '#78be20', eaton: '#2f80ed', synology: '#f39200', qnap: '#1d9bf0', fortinet: '#ee3124',
}

export interface FaceCanvases {
  color: HTMLCanvasElement
  glow: HTMLCanvasElement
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

/** Anzahl SFP-Ports aus den Anschlüssen ("4× SFP+", "2× SFP28", "6× QSFP28") */
export function sfpCount(hw: HardwareModel): number {
  if (hw.face?.sfp !== undefined) return hw.face.sfp
  let n = 0
  for (const m of hw.connectors.matchAll(/(\d+)\s*×\s*(?:Q?SFP|10GBASE-T\/SFP)/gi)) n += Number(m[1])
  return Math.min(n, hw.networkPorts)
}

/** Laufwerksschächte: aus face, sonst aus Typ und Höhe abgeleitet */
export function baysFor(hw: HardwareModel): { count: number; format: 'sff' | 'lff' } {
  const hU = Math.max(1, hw.heightU)
  if (hw.face?.bays !== undefined) return { count: hw.face.bays, format: hw.face.bayFormat ?? (hU === 1 ? 'sff' : 'lff') }
  const t = hw.type.toLowerCase()
  if (hw.category === 'storage') {
    if (t.includes('san')) return { count: hU * 12, format: 'sff' }
    return { count: hU * 6 > 12 ? hU * 4 : hU === 1 ? 4 : 12, format: 'lff' }
  }
  if (hw.category === 'server') {
    if (hU === 1) return { count: hw.depthMm < 500 ? 4 : 10, format: hw.depthMm < 500 ? 'lff' : 'sff' }
    if (hU === 2) return { count: 24, format: 'sff' }
    return { count: 8 * Math.min(4, hU - 2), format: 'sff' }
  }
  return { count: 0, format: 'sff' }
}

/** Breite der Frontblende in px: 19" = 1024 px, 10" (254 mm) im selben Maßstab */
export const faceWidthPx = (hw: HardwareModel) => (hw.mountInch === 10 ? Math.round(254 * PX_PER_MM) : FACE_W)

export function drawFace(hw: HardwareModel): FaceCanvases {
  // bewusst verdeckt: alle Zeichenfunktionen nutzen die Gerätebreite
  const FACE_W = faceWidthPx(hw)
  const hU = Math.max(1, hw.heightU)
  const H = FACE_PX_PER_U * hU
  const color = document.createElement('canvas')
  const glow = document.createElement('canvas')
  color.width = glow.width = FACE_W
  color.height = glow.height = H
  const c = color.getContext('2d')!
  const gl = glow.getContext('2d')!
  gl.fillStyle = '#000'
  gl.fillRect(0, 0, FACE_W, H)

  const base = hw.color || '#2b2f36'
  const light = isLight(base)
  const dim = light ? '#5b626d' : '#8d95a3'
  const accent = ACCENT[hw.manufacturer.toLowerCase()] ?? '#7f8a99'
  const type = hw.type.toLowerCase()
  const model = hw.model.toLowerCase()

  // --- Grundelemente ---------------------------------------------------------
  const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) => {
    c.fillStyle = fill
    if (r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() } else c.fillRect(x, y, w, h)
  }
  const stroke = (x: number, y: number, w: number, h: number, col: string, lw = 1, r = 0) => {
    c.strokeStyle = col
    c.lineWidth = lw
    c.beginPath()
    c.roundRect(x + lw / 2, y + lw / 2, w - lw, h - lw, r)
    c.stroke()
  }
  const circle = (x: number, y: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill() }
  /** LED: farbiger Punkt plus Eintrag in der Glow-Map */
  const led = (x: number, y: number, r: number, col: string, on = true) => {
    circle(x, y, r + 0.8, '#0a0b0d')
    circle(x, y, r, on ? col : shade(col, -0.35))
    if (on) { gl.fillStyle = col; gl.beginPath(); gl.arc(x, y, r, 0, Math.PI * 2); gl.fill() }
  }
  const text = (s: string, x: number, y: number, size: number, col: string, weight = 600, align: CanvasTextAlign = 'left', font = 'system-ui, sans-serif') => {
    c.fillStyle = col
    c.font = `${weight} ${size}px ${font}`
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(s, x, y)
  }
  const glowRect = (x: number, y: number, w: number, h: number, col: string) => { gl.fillStyle = col; gl.fillRect(x, y, w, h) }

  /** Lochgitter (Lüftung): Sechsecke oder Rundlöcher */
  const vents = (x0: number, y0: number, w: number, h: number, kind: 'hex' | 'dots' | 'slots' = 'dots') => {
    if (w < 8 || h < 8) return
    c.save()
    c.beginPath(); c.rect(x0, y0, w, h); c.clip()
    const hole = shade(base, light ? -0.45 : -0.2)
    if (kind === 'slots') {
      for (let x = x0 + 4; x < x0 + w - 4; x += 10) rect(x, y0 + 4, 5, h - 8, hole, 2)
    } else if (kind === 'hex') {
      const r = 6
      const dx = r * 1.75
      const dy = r * 1.52
      let row = 0
      for (let y = y0 + r; y < y0 + h; y += dy, row++) {
        for (let x = x0 + r + (row % 2 ? dx / 2 : 0); x < x0 + w; x += dx) {
          c.fillStyle = hole
          c.beginPath()
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k * Math.PI) / 3
            const px = x + Math.cos(a) * (r - 1.6)
            const py = y + Math.sin(a) * (r - 1.6)
            if (k) c.lineTo(px, py)
            else c.moveTo(px, py)
          }
          c.closePath()
          c.fill()
        }
      }
    } else {
      let row = 0
      for (let y = y0 + 4; y < y0 + h - 2; y += 7, row++) {
        for (let x = x0 + 4 + (row % 2 ? 3.5 : 0); x < x0 + w - 2; x += 7) circle(x, y, 2, hole)
      }
    }
    c.restore()
  }

  /** RJ45-Buchse; `up` = Rastnase oben */
  const rj45 = (x: number, y: number, w: number, h: number, up: boolean, ledOn: boolean, jackColor = '#101215') => {
    rect(x, y, w, h, shade(base, light ? -0.35 : -0.15), 2)
    rect(x + 2, y + 2, w - 4, h - 4, jackColor, 1)
    // Rastnase
    const tabW = w * 0.42
    rect(x + (w - tabW) / 2, up ? y + 2 : y + h - 2 - h * 0.18, tabW, h * 0.18, shade(jackColor, 0.12))
    // Kontakte
    c.fillStyle = '#b8923a'
    for (let i = 0; i < 6; i++) c.fillRect(x + 4 + i * ((w - 8) / 6), up ? y + h - 6 : y + 3, 1.4, 3)
    // LEDs in den Ecken
    const ly = up ? y + h - 4 : y + 4
    led(x + 3.5, ly, 1.6, '#39d353', ledOn)
    led(x + w - 3.5, ly, 1.6, '#f5a623', ledOn && x % 3 < 1)
  }

  /** SFP-Käfig */
  const sfp = (x: number, y: number, w: number, h: number, populated: boolean) => {
    rect(x, y, w, h, '#9aa1ab', 1.5)
    rect(x + 2, y + 2, w - 4, h - 4, '#16181c', 1)
    if (populated) {
      rect(x + 3, y + 3, w - 6, h * 0.35, '#c4c8ce', 1)
      rect(x + w / 2 - 3, y + h * 0.45, 6, h * 0.35, '#1e6fd9', 1)
    }
    led(x + w / 2, y - 4, 1.8, '#39d353', populated)
  }

  /** Rackwinkel mit Bohrungen und ggf. Rändelschraube/Griff */
  const ears = (handles: boolean) => {
    const ear = mm(16)
    rect(0, 0, ear, H, shade(base, light ? -0.08 : -0.1))
    rect(FACE_W - ear, 0, ear, H, shade(base, light ? -0.08 : -0.1))
    for (let u = 0; u < hU; u++) {
      const cy = u * FACE_PX_PER_U + FACE_PX_PER_U / 2
      for (const cx of [ear / 2, FACE_W - ear / 2]) {
        if (handles && u === 0) {
          circle(cx, cy, 9, '#c9cdd3')
          circle(cx, cy, 6.5, '#9aa1ab')
          c.strokeStyle = '#7a818b'
          c.lineWidth = 1
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2
            c.beginPath(); c.moveTo(cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5); c.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); c.stroke()
          }
        } else {
          rect(cx - 5, cy - 5, 10, 10, '#0b0d10', 1)
        }
      }
    }
    return ear
  }

  /** Laufwerksschacht mit Rahmen, Hebel und zwei LEDs */
  const bay = (x: number, y: number, w: number, h: number, vertical: boolean, i: number, empty = false) => {
    const frame = light ? '#2b2f36' : '#15171b'
    rect(x, y, w, h, frame, 2)
    if (empty) {
      rect(x + 3, y + 3, w - 6, h - 6, shade(frame, 0.08), 1)
      vents(x + 5, y + 5, w - 10, h - 10, 'slots')
      return
    }
    const tray = light ? '#3a3f47' : '#23272d'
    rect(x + 2, y + 2, w - 4, h - 4, tray, 1.5)
    if (vertical) {
      // 2,5": Lüftungsschlitze oben, Hebel unten
      vents(x + 4, y + 6, w - 8, h * 0.45, 'dots')
      rect(x + 3, y + h * 0.62, w - 6, h * 0.3, '#2f343b', 2)
      rect(x + w / 2 - 1.5, y + h * 0.66, 3, h * 0.22, accent, 1)
      led(x + w / 2 - 3.5, y + h * 0.56, 1.7, '#39d353', i % 5 !== 3)
      led(x + w / 2 + 3.5, y + h * 0.56, 1.7, '#3a8ee6', i % 7 === 0)
    } else {
      // 3,5": Hebel rechts, Lüftungsfeld links
      vents(x + 6, y + 4, w * 0.55, h - 8, 'dots')
      rect(x + w * 0.64, y + 4, w * 0.32, h - 8, '#2f343b', 2)
      rect(x + w * 0.66, y + h / 2 - 1.5, w * 0.26, 3, accent, 1)
      led(x + w * 0.6, y + h * 0.3, 1.8, '#39d353', i % 5 !== 3)
      led(x + w * 0.6, y + h * 0.7, 1.8, '#3a8ee6', i % 7 === 0)
    }
  }

  /** Feld mit Laufwerksschächten in einem Bereich */
  const bayField = (x0: number, x1: number, count: number, format: 'sff' | 'lff') => {
    if (count <= 0) return
    const y0 = 6
    const h = H - 12
    if (format === 'sff') {
      // 2,5" hochkant: Höhe 1 HE pro Reihe
      const rows = Math.max(1, Math.min(hU, Math.ceil(count / Math.max(1, Math.floor((x1 - x0) / mm(14.5))))))
      const perRow = Math.ceil(count / rows)
      const bw = Math.min(mm(15.2), (x1 - x0) / perRow)
      const bh = h / rows
      const startX = x1 - perRow * bw
      for (let r = 0; r < rows; r++) for (let k = 0; k < perRow && r * perRow + k < count; k++) bay(startX + k * bw + 1, y0 + r * bh + 1, bw - 2, bh - 2, true, r * perRow + k)
    } else {
      // 3,5" quer: ca. 102 × 26 mm
      const cols = Math.max(1, Math.min(4, Math.floor((x1 - x0) / mm(104))))
      const rows = Math.ceil(count / cols)
      const bw = Math.min(mm(104), (x1 - x0) / cols)
      const bh = Math.min(mm(27), h / rows)
      const startX = x1 - cols * bw
      const startY = y0 + (h - rows * bh) / 2
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols && r * cols + k < count; k++) bay(startX + k * bw + 1.5, startY + r * bh + 1.5, bw - 3, bh - 3, false, r * cols + k)
    }
  }

  /** Bedienfeld: Ein-Taster mit LED-Ring, ID-Taste, USB, Typenschild */
  const controlPanel = (x: number, w: number) => {
    const cy = Math.min(H / 2, FACE_PX_PER_U / 2)
    circle(x + 16, cy, 10, '#0d0f12')
    c.strokeStyle = '#39d353'
    c.lineWidth = 2
    c.beginPath(); c.arc(x + 16, cy, 8, 0, Math.PI * 2); c.stroke()
    gl.strokeStyle = '#39d353'; gl.lineWidth = 2; gl.beginPath(); gl.arc(x + 16, cy, 8, 0, Math.PI * 2); gl.stroke()
    circle(x + 16, cy, 5, '#22262c')
    circle(x + 42, cy, 6, '#0d0f12')
    led(x + 42, cy, 3, '#3a8ee6', false)
    rect(x + 56, cy - 5, 16, 10, '#0d0f12', 1)
    rect(x + 58, cy - 2, 12, 4, '#2563eb', 0.5)
    if (w > 110) {
      // ausziehbares Typenschild / Service-Tag
      rect(x + 80, cy + 10, w - 88, 8, light ? '#cfd3d9' : '#3a3f47', 2)
      text('SERVICE TAG', x + 84, cy + 14, 6, dim, 600)
    }
  }

  /** Hersteller-Schriftzug und Modell */
  const branding = (x: number, y: number, maxW: number, size = 20) => {
    const name = hw.manufacturer.toUpperCase()
    text(name, x, y, size, light ? shade(accent, -0.15) : accent, 800)
    c.font = `500 ${Math.round(size * 0.62)}px system-ui, sans-serif`
    const m = hw.model.length > 34 ? `${hw.model.slice(0, 33)}…` : hw.model
    c.fillStyle = dim
    c.fillText(m, x, y + size * 0.95, maxW)
  }

  // --- Gerätetypen -------------------------------------------------------------
  const rackRails = hw.mountType === 'rails'
  const ear = ears(rackRails && (hw.category === 'server' || hw.category === 'storage' || type.includes('usv')))
  const left = ear + 8
  const right = FACE_W - ear - 8

  // Grundfläche
  const grad = c.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, shade(base, 0.05))
  grad.addColorStop(1, shade(base, -0.05))
  c.fillStyle = grad
  c.fillRect(ear, 0, FACE_W - 2 * ear, H)
  // Kante oben/unten
  rect(ear, 0, FACE_W - 2 * ear, 2, shade(base, 0.12))
  rect(ear, H - 2, FACE_W - 2 * ear, 2, shade(base, -0.18))

  // Einbausatz (rackmount.it, DeskPi): Frontplatte mit Fenstern, darin die Desktop-Geräte
  if (hw.face?.kit) {
    const { slots, color: dev, filled } = hw.face.kit
    const n = Math.max(1, slots)
    const gap = 16
    const span = right - left - 40
    const w = Math.min(mm(190), (span - gap * (n - 1)) / n)
    const total = n * w + (n - 1) * gap
    const x0 = left + 20 + (span - total) / 2
    branding(left + 4, 20, 90, 10)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (w + gap)
      rect(x - 3, 7, w + 6, H - 14, '#07080a', 5)
      if (filled && !filled[i]) {
        // leerer Steckplatz: Blindabdeckung mit Lüftungsschlitzen
        rect(x, 10, w, H - 20, '#16181c', 4)
        for (let k = 0; k < 6; k++) rect(x + 12 + k * ((w - 30) / 6), H / 2 - 10, 3, 20, '#0b0c0e', 1)
        continue
      }
      const g2 = c.createLinearGradient(0, 10, 0, H - 10)
      g2.addColorStop(0, shade(dev, 0.06)); g2.addColorStop(1, shade(dev, -0.08))
      c.fillStyle = g2; c.beginPath(); c.roundRect(x, 10, w, H - 20, 4); c.fill()
      const devLight = isLight(dev)
      for (let k = 0; k < 4; k++) led(x + 14 + k * 12, H - 20, 2, k === 3 ? '#3a8ee6' : '#39d353', k !== 2)
      rect(x + w - 30, H / 2 - 4, 18, 8, devLight ? '#b9bdc3' : '#0d0f12', 2)
    }
    return { color, glow }
  }

  switch (hw.category) {
    case 'server': {
      const { count, format } = baysFor(hw)
      // linkes Bedienfeld
      controlPanel(left, 150)
      branding(left + 4, Math.min(H / 2, FACE_PX_PER_U / 2) + (hU > 1 ? 34 : 0) - (hU > 1 ? 0 : 22), 150, hU > 1 ? 18 : 13)
      const fieldX0 = left + 170
      const fieldX1 = right - 70
      // Lüftungsgitter hinter/neben den Schächten
      vents(fieldX0, 6, fieldX1 - fieldX0, H - 12, model.includes('poweredge') || hw.manufacturer === 'Dell' ? 'hex' : 'dots')
      bayField(fieldX0, fieldX1, count, format)
      // rechts: Status-LEDs und Zierleiste
      rect(right - 60, 8, 4, H - 16, accent, 2)
      glowRect(right - 60, 8, 4, H - 16, shade(accent, -0.3))
      led(right - 36, 18, 3, '#39d353')
      led(right - 22, 18, 3, '#3a8ee6', false)
      text('ID', right - 40, H - 14, 9, dim, 700)
      break
    }
    case 'storage': {
      const { count, format } = baysFor(hw)
      const isSan = type.includes('san')
      branding(left + 4, 22, 140, 16)
      if (isSan) {
        // Controller-Status links
        led(left + 10, H - 22, 3, '#39d353')
        led(left + 24, H - 22, 3, '#39d353')
        led(left + 38, H - 22, 3, '#f5a623', false)
      } else {
        // NAS: Ein-Taster, Status, LAN-LEDs
        circle(left + 16, H - 24, 9, '#0d0f12')
        led(left + 16, H - 24, 4, '#3a8ee6')
        for (let i = 0; i < 4; i++) led(left + 40 + i * 14, H - 24, 2.5, i < 2 ? '#39d353' : '#f5a623', i < 3)
      }
      if (count > 0) bayField(left + 150, right - 10, count, format)
      else {
        // Schubladengehäuse (Top-Loader): zwei Auszüge mit Griffmulde und Status-LEDs
        const dh = (H - 18) / 2
        for (let i = 0; i < 2; i++) {
          const dy = 6 + i * (dh + 6)
          rect(left + 150, dy, right - left - 160, dh, shade(base, -0.08), 4)
          rect(right - 220, dy + dh / 2 - 9, 160, 18, '#c4c8ce', 9)
          led(right - 30, dy + dh / 2, 3.5, '#39d353')
        }
      }
      break
    }
    case 'network': {
      const isGateway = /firewall|gateway|router/.test(type)
      const sfpN = sfpCount(hw)
      const rjN = Math.max(0, hw.networkPorts - sfpN)
      // linkes Feld: Marke, System-LEDs, Konsole/USB
      branding(left + 4, hU > 1 ? 24 : 22, 200, hU > 1 ? 18 : 15)
      const ledY = H - 18
      const leds = ['SYS', 'PSU', 'FAN', 'STAT']
      leds.forEach((l, i) => {
        led(left + 8 + i * 34, ledY, 3, i === 3 ? '#3a8ee6' : '#39d353')
        text(l, left + 14 + i * 34, ledY, 8, dim, 700)
      })
      let x = left + 180
      if (hw.manufacturer === 'Cisco' || hw.manufacturer === 'MikroTik' || hw.manufacturer === 'Fortinet' || isGateway) {
        // Konsolenport (blau) und USB
        rj45(x, H / 2 - 13, 26, 22, true, false, '#2563eb')
        text('CON', x + 13, H / 2 + 18, 7, dim, 700, 'center')
        rect(x + 34, H / 2 - 6, 18, 10, '#0d0f12', 1)
        rect(x + 36, H / 2 - 3, 14, 4, '#2563eb', 0.5)
        x += 66
      }
      if (hw.face?.display || (isGateway && hw.manufacturer === 'Ubiquiti')) {
        // Touch-/Statusdisplay
        rect(x, H / 2 - 22, 76, 44, '#0b0d10', 4)
        rect(x + 4, H / 2 - 18, 68, 36, '#10233f', 2)
        glowRect(x + 4, H / 2 - 18, 68, 36, '#1d3e6e')
        text('● Online', x + 9, H / 2 - 6, 9, '#7fd1ff', 700)
        text('1.2 Gbps', x + 9, H / 2 + 8, 9, '#cfe6ff', 600)
        x += 90
      }
      // SFP rechts
      const sfpRows = hU >= 2 || sfpN > 6 ? 2 : 1
      const sfpCols = Math.ceil(sfpN / sfpRows)
      // SFP-Käfige schrumpfen, wenn sie sonst ins linke Bedienfeld laufen würden
      const sfpW = Math.max(14, Math.min(30, (right - (x + 10)) / Math.max(1, sfpCols) - 6))
      const sfpX0 = right - sfpCols * (sfpW + 6)
      for (let i = 0; i < sfpN; i++) {
        const col = Math.floor(i / sfpRows)
        const row = i % sfpRows
        const sh = sfpRows === 2 ? H / 2 - 16 : 26
        const sy = sfpRows === 2 ? 12 + row * (H / 2 - 4) : H / 2 - 13
        sfp(sfpX0 + col * (sfpW + 6), sy, sfpW, sh, i < Math.ceil(sfpN / 2))
      }
      // RJ45-Blöcke zu je 12 (6 Spalten × 2 Reihen, Rastnasen gegenläufig)
      const x1 = (sfpN ? sfpX0 - 16 : right - 10)
      if (rjN > 0) {
        const rows = rjN > 12 || hU >= 2 ? 2 : 1
        const cols = Math.ceil(rjN / rows)
        const groups = Math.ceil(cols / 6)
        const avail = x1 - x
        const pw = Math.min(30, (avail - (groups - 1) * 10) / cols - 2)
        const ph = Math.min(26, (H - 22) / rows - 4)
        let px = x1 - (cols * (pw + 2) + (groups - 1) * 10)
        const top = (H - rows * ph - (rows - 1) * 4) / 2
        for (let col = 0; col < cols; col++) {
          if (col && col % 6 === 0) px += 10
          for (let r = 0; r < rows; r++) {
            const idx = col * rows + r
            if (idx >= rjN) continue
            rj45(px, top + r * (ph + 4), pw, ph, r === 0, (idx * 7) % 5 < 3)
          }
          px += pw + 2
        }
      }
      break
    }
    case 'patch': {
      if (type.includes('kabel')) {
        if (model.includes('bügel') || model.includes('ösen')) {
          // D-Ringe / Bügel
          const n = 5
          for (let i = 0; i < n; i++) {
            const cx = left + 40 + i * ((right - left - 80) / (n - 1))
            c.strokeStyle = shade(base, 0.25)
            c.lineWidth = 7
            c.beginPath()
            c.roundRect(cx - 34, H * 0.18, 68, H * 0.64, 12)
            c.stroke()
          }
        } else {
          // Bürstenleiste
          rect(left + 20, H * 0.28, right - left - 40, H * 0.44, '#101216', 6)
          c.strokeStyle = '#2a2e35'
          c.lineWidth = 1
          for (let xx = left + 26; xx < right - 26; xx += 4) {
            c.beginPath(); c.moveTo(xx, H * 0.3); c.lineTo(xx + 2, H * 0.5); c.stroke()
            c.beginPath(); c.moveTo(xx + 1, H * 0.7); c.lineTo(xx - 1, H * 0.5); c.stroke()
          }
        }
        break
      }
      const fiber = /lc|sc|lwl/i.test(hw.model + hw.connectors)
      const n = Math.max(1, hw.networkPorts)
      const rows = hU >= 2 || n > 24 ? 2 : 1
      const perRow = Math.ceil(n / rows)
      const groups = Math.ceil(perRow / 6)
      const x0 = left + 70
      const avail = right - 20 - x0 - (groups - 1) * 14
      const pw = Math.min(fiber ? 26 : 30, avail / perRow - 3)
      const rowH = (H - 10) / rows
      text(hw.manufacturer === 'Generisch' ? (fiber ? 'FIBER' : 'CAT') : hw.manufacturer.toUpperCase(), left + 6, 16, 11, dim, 800)
      for (let r = 0; r < rows; r++) {
        let px = x0
        for (let i = 0; i < perRow; i++) {
          if (i && i % 6 === 0) px += 14
          const idx = r * perRow + i
          if (idx >= n) break
          const py = 5 + r * rowH
          // Beschriftungsfeld
          rect(px, py + 2, pw, 10, light ? '#ffffff' : '#e8ebef', 1)
          text(String(idx + 1), px + pw / 2, py + 7.5, 8, '#222', 700, 'center')
          const jy = py + 15
          const jh = Math.min(26, rowH - 20)
          if (fiber) {
            rect(px + 2, jy, pw - 4, jh, '#1f2329', 2)
            rect(px + 4, jy + 3, (pw - 10) / 2, jh - 6, '#3cc8e0', 1)
            rect(px + pw / 2 + 1, jy + 3, (pw - 10) / 2, jh - 6, '#3cc8e0', 1)
          } else {
            rj45(px, jy, pw, jh, true, false, '#0f1114')
          }
          px += pw + 3
        }
      }
      break
    }
    case 'power': {
      const isUps = type.includes('usv')
      if (isUps) {
        branding(left + 6, 24, 180, hU > 1 ? 20 : 15)
        // Display mit Lastanzeige
        const dx = hU > 1 ? left + 220 : left + 200
        const dh = Math.min(70, H - 24)
        const dy = (H - dh) / 2
        rect(dx, dy, 170, dh, '#0b0d10', 5)
        rect(dx + 6, dy + 6, 158, dh - 12, '#0f2a1c', 2)
        glowRect(dx + 6, dy + 6, 158, dh - 12, '#123d27')
        text('ONLINE', dx + 14, dy + 18, 12, '#5ff59a', 800, 'left', 'ui-monospace, monospace')
        text('230V  50Hz', dx + 14, dy + 34, 10, '#9ff7c2', 600, 'left', 'ui-monospace, monospace')
        for (let i = 0; i < 10; i++) {
          rect(dx + 92 + i * 7, dy + dh - 20, 5, 10, i < 6 ? '#5ff59a' : '#1d4630', 1)
          if (i < 6) glowRect(dx + 92 + i * 7, dy + dh - 20, 5, 10, '#2fbf6a')
        }
        // Tasten
        for (let i = 0; i < 4; i++) {
          rect(dx + 190 + i * 30, H / 2 - 10, 22, 20, '#1a1d22', 4)
          stroke(dx + 190 + i * 30, H / 2 - 10, 22, 20, '#3a3f47', 1, 4)
        }
        // Status-LEDs
        led(dx + 330, H / 2 - 12, 3.5, '#39d353')
        led(dx + 330, H / 2, 3.5, '#f5a623', false)
        led(dx + 330, H / 2 + 12, 3.5, '#ff4d4d', false)
        // Lüftungsfeld
        vents(dx + 350, 8, right - (dx + 350), H - 16, 'slots')
      } else {
        const meter = /metered|switched|ats/i.test(hw.model + hw.type)
        branding(left + 6, 22, 160, 13)
        let x = left + 170
        if (meter) {
          rect(x, H / 2 - 16, 70, 32, '#0b0d10', 3)
          text('12.4A', x + 35, H / 2, 16, '#ff5a3c', 700, 'center', 'ui-monospace, monospace')
          gl.fillStyle = '#ff5a3c'; gl.font = '700 16px ui-monospace, monospace'; gl.textAlign = 'center'; gl.textBaseline = 'middle'; gl.fillText('12.4A', x + 35, H / 2)
          x += 84
        }
        const schuko = /schuko/i.test(hw.connectors)
        const listed = Number(hw.connectors.match(/(\d+)\s*×\s*(?:C13|Schuko)/i)?.[1])
        const n = Math.max(4, Math.min(16, listed || 8 + (schuko ? 0 : 4)))
        const step = (right - 10 - x) / n
        for (let i = 0; i < n; i++) {
          const ox = x + i * step + step / 2
          if (schuko) {
            circle(ox, H / 2, Math.min(step * 0.42, H * 0.36), '#14161a')
            circle(ox - 7, H / 2, 3, '#000')
            circle(ox + 7, H / 2, 3, '#000')
          } else {
            // C13: Sechseck-ähnliche Form mit drei Schlitzen
            const w = Math.min(step * 0.72, 34)
            const h = Math.min(H * 0.55, 30)
            c.fillStyle = '#14161a'
            c.beginPath()
            c.moveTo(ox - w / 2 + 6, H / 2 - h / 2)
            c.lineTo(ox + w / 2 - 6, H / 2 - h / 2)
            c.lineTo(ox + w / 2, H / 2 - h / 2 + 7)
            c.lineTo(ox + w / 2, H / 2 + h / 2)
            c.lineTo(ox - w / 2, H / 2 + h / 2)
            c.lineTo(ox - w / 2, H / 2 - h / 2 + 7)
            c.closePath()
            c.fill()
            rect(ox - w / 4 - 2, H / 2 - 2, 4, 8, '#000')
            rect(ox + w / 4 - 2, H / 2 - 2, 4, 8, '#000')
            rect(ox - 2, H / 2 - h / 2 + 4, 4, 7, '#000')
            if (/switched/i.test(hw.model)) led(ox, H / 2 + h / 2 + 6, 1.8, '#39d353')
          }
        }
      }
      break
    }
    case 'cooling': {
      if (/luftleit|passiv/i.test(hw.model + hw.type)) {
        // Luftleitblech: geschlossene Fläche mit Sicke, keine Lüfter
        rect(left + 6, H * 0.2, right - left - 12, H * 0.6, shade(base, -0.05), 3)
        rect(left + 6, H / 2 - 2, right - left - 12, 4, shade(base, 0.12))
        break
      }
      const n = hU >= 2 ? 3 : Math.max(2, Math.min(6, Number(hw.model.match(/(\d+)\s*Lüfter/)?.[1]) || 4))
      const step = (right - left - 60) / n
      const r = Math.min(H * 0.44, step * 0.44)
      for (let i = 0; i < n; i++) {
        const cx = left + 30 + step * (i + 0.5)
        const cy = H / 2
        circle(cx, cy, r, '#0b0d10')
        // Rotorblätter
        c.fillStyle = '#2a2e35'
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2
          c.beginPath()
          c.moveTo(cx, cy)
          c.quadraticCurveTo(cx + Math.cos(a + 0.5) * r * 0.9, cy + Math.sin(a + 0.5) * r * 0.9, cx + Math.cos(a + 0.9) * r * 0.85, cy + Math.sin(a + 0.9) * r * 0.85)
          c.lineTo(cx + Math.cos(a + 0.4) * r * 0.85, cy + Math.sin(a + 0.4) * r * 0.85)
          c.closePath()
          c.fill()
        }
        circle(cx, cy, r * 0.25, '#3a3f47')
        // Schutzgitter
        c.strokeStyle = shade(base, 0.25)
        c.lineWidth = 1.5
        for (const k of [0.45, 0.7, 0.95]) { c.beginPath(); c.arc(cx, cy, r * k, 0, Math.PI * 2); c.stroke() }
        c.beginPath(); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.lineTo(cx, cy + r); c.stroke()
      }
      if (/thermostat|temperatur/i.test(hw.connectors + hw.model)) {
        rect(right - 46, H / 2 - 12, 40, 24, '#0b0d10', 3)
        text('24°', right - 26, H / 2, 12, '#ff9b3c', 700, 'center', 'ui-monospace, monospace')
        glowRect(right - 44, H / 2 - 9, 36, 18, '#4a2a10')
      }
      break
    }
    case 'security': {
      if (type.includes('konsole')) {
        // geschlossene Konsolenschublade mit Griff
        rect(left + 10, 8, right - left - 20, H - 16, shade(base, -0.06), 4)
        rect(FACE_W / 2 - 110, H / 2 - 7, 220, 14, '#c4c8ce', 7)
        rect(FACE_W / 2 - 104, H / 2 - 3, 208, 6, '#8c939d', 3)
        branding(left + 20, 22, 160, 13)
        led(right - 30, H / 2, 3, '#39d353')
      } else if (type === 'kvm' || type.includes('kvm')) {
        branding(left + 6, 22, 150, 14)
        const n = Number(hw.model.match(/(\d+)-Port/)?.[1]) || 8
        const step = (right - left - 200) / n
        for (let i = 0; i < n; i++) {
          led(left + 190 + i * step + step / 2, H / 2 - 12, 2.5, '#39d353', i === 2)
          rect(left + 190 + i * step + step / 2 - 8, H / 2 - 4, 16, 14, '#1a1d22', 3)
          text(String(i + 1), left + 190 + i * step + step / 2, H / 2 + 3, 8, dim, 700, 'center')
        }
      } else {
        // Sensor-/Zugangskontrolle: Display, Sensorports, Kartenleser
        branding(left + 6, 22, 160, 14)
        rect(left + 200, H / 2 - 18, 96, 36, '#0b0d10', 4)
        rect(left + 204, H / 2 - 14, 88, 28, '#10233f', 2)
        glowRect(left + 204, H / 2 - 14, 88, 28, '#1d3e6e')
        text('22.4°C  41%', left + 248, H / 2, 10, '#bfe1ff', 700, 'center', 'ui-monospace, monospace')
        for (let i = 0; i < 6; i++) rj45(left + 320 + i * 34, H / 2 - 12, 28, 24, true, i < 2)
        if (/karte|zugang/i.test(hw.model)) {
          rect(right - 110, 10, 90, H - 20, '#15171b', 6)
          c.strokeStyle = '#3a8ee6'; c.lineWidth = 2
          for (const k of [10, 16, 22]) { c.beginPath(); c.arc(right - 65, H / 2, k, -0.8, 0.8); c.stroke() }
          led(right - 65, H - 18, 3, '#39d353')
        }
      }
      break
    }
    case 'audio': {
      if (/licht|light|leuchte/i.test(model + type)) {
        // Rack-Leuchte: LED-Leiste mit Diffusor, Schalter und Drehregler
        rect(left + 60, H * 0.3, right - left - 160, H * 0.4, '#0b0d10', 4)
        rect(left + 64, H * 0.34, right - left - 168, H * 0.32, '#f4efe2', 3)
        glowRect(left + 64, H * 0.34, right - left - 168, H * 0.32, /rgb/i.test(model) ? '#b48cff' : '#fff3d6')
        branding(left + 4, 22, 54, 11)
        circle(right - 70, H / 2, 11, '#16181c'); circle(right - 70, H / 2, 7, '#3a3f47')
        rect(right - 40, H / 2 - 8, 22, 16, '#16181c', 3)
        led(right - 29, H / 2 - 13, 2, '#39d353')
        break
      }
      if (/analy|rta|spektrum/i.test(model + type)) {
        // Analyzer: Display mit Spektrumbalken, Mikrofonbuchse, Tasten
        branding(left + 6, 22, 160, 14)
        const dx = left + 200
        const dw = Math.min(right - dx - 120, 420)
        rect(dx, 10, dw, H - 20, '#06080a', 4)
        const bars = 31
        for (let i = 0; i < bars; i++) {
          const bh = (H - 30) * (0.25 + 0.7 * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.17)))
          const col = i % 3 === 0 ? '#ffb020' : '#2fd36b'
          rect(dx + 6 + i * ((dw - 12) / bars), H - 14 - bh, (dw - 12) / bars - 2, bh, col)
          glowRect(dx + 6 + i * ((dw - 12) / bars), H - 14 - bh, (dw - 12) / bars - 2, bh, col)
        }
        circle(right - 90, H / 2, 13, '#0b0d10'); circle(right - 90, H / 2, 8, '#2b2f36')
        for (let i = 0; i < 3; i++) rect(right - 60 + i * 18, H / 2 - 7, 14, 14, '#2b2f36', 2)
        break
      }
      // Endstufe/Verstärker: Griffe, Lüftungsgitter, Pegel-LEDs je Kanal, Netzschalter
      const ch = /quadro|tsa 4|e4-|d4-|4-\d/i.test(model) ? 4 : 2
      if (hU >= 2) {
        for (const hx of [left + 4, right - 24]) {
          rect(hx, 8, 20, H - 16, shade(base, 0.18), 6)
          rect(hx + 5, 14, 10, H - 28, shade(base, -0.25), 4)
        }
      }
      const vx0 = left + (hU >= 2 ? 34 : 6)
      vents(vx0, 8, Math.min(260, (right - left) * 0.32), H - 16, 'hex')
      branding(vx0 + Math.min(260, (right - left) * 0.32) + 16, H / 2 - 8, 200, hU >= 2 ? 22 : 14)
      const kx0 = right - (hU >= 2 ? 34 : 6) - ch * 64
      for (let k = 0; k < ch; k++) {
        const kx = kx0 + k * 64 + 32
        circle(kx, H * 0.45, Math.min(18, H * 0.2), '#0f1114')
        circle(kx, H * 0.45, Math.min(13, H * 0.15), '#3a3f47')
        rect(kx - 1.5, H * 0.45 - Math.min(13, H * 0.15), 3, 8, '#e8eaed')
        for (let l = 0; l < 4; l++) led(kx - 18 + l * 12, H * 0.82, 2.2, l === 3 ? '#ff3b3b' : l === 2 ? '#ffb020' : '#39d353', l < 2)
      }
      rect(kx0 - 60, H / 2 - 14, 34, 28, '#16181c', 4)
      rect(kx0 - 56, H / 2 - 10, 26, 20, '#d8262c', 3)
      led(kx0 - 43, H / 2 - 20, 2.4, '#39d353')
      break
    }
    case 'accessory': {
      if (type.includes('fachboden')) {
        rect(left, H * 0.72, right - left, H * 0.22, shade(base, -0.2), 2)
        if (/belüftet|vent/i.test(hw.model)) vents(left + 20, H * 0.74, right - left - 40, H * 0.18, 'slots')
        if (/auszieh/i.test(hw.model)) rect(FACE_W / 2 - 60, H * 0.78, 120, 10, '#8c939d', 5)
      } else if (type.includes('schublade')) {
        // Schubladenfront mit Griffleiste und ggf. Schloss
        rect(left + 6, 6, right - left - 12, H - 12, shade(base, 0.05), 4)
        rect(FACE_W / 2 - 80, H * 0.42, 160, Math.max(10, H * 0.16), '#0d0f12', 6)
        rect(FACE_W / 2 - 74, H * 0.42 + 3, 148, Math.max(4, H * 0.16 - 6), '#8c939d', 4)
        if (/schloss|abschließ/i.test(hw.model + hw.connectors)) { circle(right - 40, H / 2, 9, '#c9cdd3'); rect(right - 41.5, H / 2 - 5, 3, 10, '#4a4f57') }
      } else if (type.includes('baugruppen')) {
        // Baugruppenträger: senkrechte Steckplätze (TE-Raster)
        const n = 21
        const step = (right - left - 20) / n
        for (let i = 0; i < n; i++) {
          rect(left + 10 + i * step + 1, 8, step - 2, H - 16, i % 4 === 0 ? '#2b2f36' : shade(base, -0.15), 2)
          if (i % 4 === 0) led(left + 10 + i * step + step / 2, 18, 2, '#39d353')
        }
      } else if (type.includes('schiene')) {
        rect(left, H * 0.4, 90, H * 0.2, '#8c939d', 2)
        rect(right - 90, H * 0.4, 90, H * 0.2, '#8c939d', 2)
      } else if (/bürste/i.test(hw.model)) {
        rect(left + 10, H * 0.3, right - left - 20, H * 0.4, '#101216', 4)
      } else if (/werkzeuglos/i.test(hw.model)) {
        rect(left + 6, H / 2 - 6, 26, 12, shade(base, -0.15), 6)
        rect(right - 32, H / 2 - 6, 26, 12, shade(base, -0.15), 6)
      }
      break
    }
  }

  return { color, glow }
}
