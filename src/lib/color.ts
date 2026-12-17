/**
 * Kleine Farbhelfer ohne three.js, damit die Frontansichten der Hardware Library
 * gezeichnet werden können, ohne die 3D-Bibliothek ins Haupt-Bundle zu ziehen.
 * Die Rechnung entspricht THREE.Color (sRGB-Eingabe, lineare Helligkeit), damit
 * Vorschau und 3D-Ansicht dieselben Töne zeigen (siehe color.test.ts).
 */

interface Rgb { r: number; g: number; b: number }

/** "#rgb" oder "#rrggbb" → sRGB-Kanäle 0..1; ungültige Werte werden schwarz. */
export function parseHex(hex: string): Rgb {
  let h = hex.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}$/i.test(h)) return { r: 0, g: 0, b: 0 }
  const n = parseInt(h, 16)
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}

const toLinear = (c: number) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4))
const toSrgb = (c: number) => (c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055)

function toHex({ r, g, b }: Rgb): string {
  const ch = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')
  return `#${ch(r)}${ch(g)}${ch(b)}`
}

function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (min + max) / 2
  if (min === max) return { h: 0, s: 0, l }
  const d = max - min
  const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min)
  let h: number
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return { h: h / 6, s, l }
}

function hue2rgb(p: number, q: number, t: number): number {
  if (t < 0) t += 1
  if (t > 1) t -= 1
  if (t < 1 / 6) return p + (q - p) * 6 * t
  if (t < 1 / 2) return q
  if (t < 2 / 3) return p + (q - p) * 6 * (2 / 3 - t)
  return p
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  if (s === 0) return { r: l, g: l, b: l }
  const q = l <= 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return { r: hue2rgb(p, q, h + 1 / 3), g: hue2rgb(p, q, h), b: hue2rgb(p, q, h - 1 / 3) }
}

/**
 * Helligkeit um `amount` verschieben, Ergebnis als "#rrggbb".
 * Wie THREE.Color.getHSL/setHSL wird im linearen Farbraum gerechnet.
 */
export function shadeHex(hex: string, amount: number): string {
  const srgb = parseHex(hex)
  const { h, s, l } = rgbToHsl({ r: toLinear(srgb.r), g: toLinear(srgb.g), b: toLinear(srgb.b) })
  const lin = hslToRgb(h, s, Math.min(1, Math.max(0, l + amount)))
  return toHex({ r: toSrgb(lin.r), g: toSrgb(lin.g), b: toSrgb(lin.b) })
}

/** Heller Hintergrund? (gewichtete lineare Helligkeit > 0,5, wie bisher mit THREE.Color) */
export function isLightHex(hex: string): boolean {
  const { r, g, b } = parseHex(hex)
  return toLinear(r) * 0.299 + toLinear(g) * 0.587 + toLinear(b) * 0.114 > 0.5
}

