import { describe, expect, it } from 'vitest'
import { validateCable } from '../domain/cabling'
import { makeLookup, validateRack } from '../domain/rackLogic'
import { HARDWARE_CATALOG } from '../data/hardwareCatalog'
import { cableReport, ipReport } from '../domain/reports'
import { demoRack } from './useRackStore'

describe('Demo-Schrank', () => {
  const rack = demoRack()
  const lookup = makeLookup(HARDWARE_CATALOG)

  it('hat keine Platzierungsfehler', () => {
    expect(validateRack(rack, lookup).filter((w) => w.level === 'error')).toEqual([])
  })

  it('enthält nur gültige Kabel', () => {
    for (const c of rack.cables ?? []) {
      const others = { ...rack, cables: (rack.cables ?? []).filter((x) => x.id !== c.id) }
      expect(validateCable(others, c, lookup), c.number).toEqual({ ok: true })
    }
  })
})

describe('Demo-Berichte', () => {
  it('Kabel- und IP-Liste enthalten die Demodaten', () => {
    const rack = demoRack()
    const lookup = makeLookup(HARDWARE_CATALOG)
    const cables = cableReport(rack, lookup)
    expect(cables.rows).toHaveLength(rack.cables!.length)
    expect(cables.rows[0][2]).toBe('Rot')
    const ips = ipReport(rack, lookup)
    expect(ips.rows.some((r) => r[3] === '10.0.0.1/24' && r[4] === '10.0.0.0/24')).toBe(true)
  })
})
