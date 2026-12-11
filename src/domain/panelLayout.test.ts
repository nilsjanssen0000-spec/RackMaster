import { describe, expect, it } from 'vitest'
import { CENTER_MIN, PANEL_DEFAULTS, clampPanel, sanitizeWidths } from './panelLayout'

describe('Verschiebbare Leisten', () => {
  it('hält eigene Grenzen ein', () => {
    expect(clampPanel('nav', 50, PANEL_DEFAULTS, 2000)).toBe(180)
    expect(clampPanel('left', 2000, PANEL_DEFAULTS, 3000)).toBe(640)
    expect(clampPanel('right', 400.4, PANEL_DEFAULTS, 2000)).toBe(400)
  })
  it('lässt der 3D-Ansicht Platz', () => {
    const w = clampPanel('left', 640, PANEL_DEFAULTS, 1400)
    expect(PANEL_DEFAULTS.nav + w + PANEL_DEFAULTS.right).toBeLessThanOrEqual(1400 - CENTER_MIN)
  })
  it('ersetzt kaputte gespeicherte Werte', () => {
    expect(sanitizeWidths({ nav: 'x', left: 9999, right: 300 })).toEqual({ nav: 248, left: 640, right: 300 })
    expect(sanitizeWidths(null)).toEqual(PANEL_DEFAULTS)
  })
})

import { NAV_SNAP_W, navDragState } from './panelLayout'
describe('Navigation einklappen', () => {
  it('klappt beim schmalen Ziehen auf Symbole zusammen', () => {
    expect(navDragState(NAV_SNAP_W - 1)).toBe('mini')
    expect(navDragState(NAV_SNAP_W + 20)).toBe('full')
  })
})
