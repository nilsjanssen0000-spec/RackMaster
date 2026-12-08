import { describe, expect, it } from 'vitest'
import { validateCable } from '../domain/cabling'
import { makeLookup, validateRack } from '../domain/rackLogic'
import { HARDWARE_CATALOG } from '../data/hardwareCatalog'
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
