import { describe, expect, it } from 'vitest'
import { HARDWARE_CATALOG } from './hardwareCatalog'
import { baysFor, sfpCount } from '../components/rack3d/faceDesign'

describe('Hardware-Katalog', () => {
  it('hat 96 Geräte mit eindeutigen IDs', () => {
    expect(HARDWARE_CATALOG).toHaveLength(96)
    expect(new Set(HARDWARE_CATALOG.map((h) => h.id)).size).toBe(96)
  })
  it('hat plausible Werte', () => {
    for (const h of HARDWARE_CATALOG) {
      expect(h.heightU).toBeGreaterThanOrEqual(0)
      expect(h.powerW).toBeGreaterThanOrEqual(0)
      if (h.mountType === 'zeroU') expect(h.heightU).toBe(0)
      else expect(h.heightU).toBeGreaterThan(0)
    }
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
