import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { isLightHex, parseHex, shadeHex } from './color'

function threeShade(hex: string, amount: number): string {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)))
  return `#${c.getHexString()}`
}
function threeIsLight(hex: string): boolean {
  const c = new THREE.Color(hex)
  return c.r * 0.299 + c.g * 0.587 + c.b * 0.114 > 0.5
}

const SAMPLES = ['#1d1f22', '#3a3f47', '#e8e9eb', '#c9ccd1', '#2f8f4e', '#b9bec5', '#e5323f', '#ffffff', '#000000', '#7f7f7f', '#ffcc00', '#0a84ff']

describe('Farbhelfer ohne three.js', () => {
  it('liest #rgb und #rrggbb, ungültig wird schwarz', () => {
    expect(parseHex('#fff')).toEqual({ r: 1, g: 1, b: 1 })
    expect(parseHex('#000000')).toEqual({ r: 0, g: 0, b: 0 })
    expect(parseHex('kaputt')).toEqual({ r: 0, g: 0, b: 0 })
  })
  it('shadeHex entspricht THREE.Color (±1 Stufe Rundung)', () => {
    for (const hex of SAMPLES) {
      for (const a of [-0.2, -0.06, 0.04, 0.1, 0.3]) {
        const mine = parseHex(shadeHex(hex, a))
        const ref = parseHex(threeShade(hex, a))
        for (const k of ['r', 'g', 'b'] as const) expect(Math.abs(mine[k] - ref[k])).toBeLessThanOrEqual(1 / 255 + 1e-9)
      }
    }
  })
  it('isLightHex entspricht THREE.Color', () => {
    for (const hex of SAMPLES) expect(isLightHex(hex)).toBe(threeIsLight(hex))
  })
})
