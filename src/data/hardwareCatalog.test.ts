import { describe, expect, it } from 'vitest'
import { HARDWARE_CATALOG } from './hardwareCatalog'
import { baysFor, sfpCount } from '../components/rack3d/faceDesign'

describe('Hardware-Katalog', () => {
  it('hat 190 Geräte mit eindeutigen IDs', () => {
    expect(HARDWARE_CATALOG).toHaveLength(190)
    expect(new Set(HARDWARE_CATALOG.map((h) => h.id)).size).toBe(190)
  })
  it('hat plausible Werte', () => {
    for (const h of HARDWARE_CATALOG) {
      expect(h.heightU).toBeGreaterThanOrEqual(0)
      expect(h.powerW).toBeGreaterThanOrEqual(0)
      if (h.mountType === 'zeroU') expect(h.heightU).toBe(0)
      else expect(h.heightU).toBeGreaterThan(0)
      expect(Number.isInteger(h.heightU)).toBe(true)
      if (h.mountInch === 10) expect(h.widthMm).toBeLessThanOrEqual(254)
    }
  })
  it('enthält die neuen Hersteller', () => {
    const makers = new Set(HARDWARE_CATALOG.map((h) => h.manufacturer))
    for (const m of ['GeeekPi', 'DeskPi', 'Tecmojo', 'INFITRONIC', 'rackmount.it', 'nVent Schroff', 'the t.amp', 'Fun Generation', 'the t.racks']) expect(makers.has(m)).toBe(true)
  })
})

describe('Frontblenden-Ableitung', () => {
  const get = (id: string) => HARDWARE_CATALOG.find((h) => h.id === id)!
  it('zählt SFP-Ports aus den Anschlüssen', () => {
    expect(sfpCount(get('cisco-c9300-24t'))).toBe(4)
    expect(sfpCount(get('mikrotik-ccr2004'))).toBe(14)
    expect(sfpCount(get('cisco-n93180yc-fx3'))).toBe(54)
  })
  it('nimmt Laufwerksschächte aus face, sonst aus Höhe', () => {
    expect(baysFor(get('qnap-ts-h1677axu'))).toEqual({ count: 16, format: 'lff' })
    expect(baysFor(get('dell-r760')).count).toBe(24)
  })
})
