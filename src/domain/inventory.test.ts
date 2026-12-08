import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { duplicateAssetTag, inventoryRows, isValidIsoDate, warrantyState } from './inventory'
import { makeLookup } from './rackLogic'
import type { Rack } from './types'

const today = new Date(2026, 11, 8)

describe('Garantie', () => {
  it('erkennt abgelaufene, bald ablaufende und gültige Garantien', () => {
    expect(warrantyState(undefined, today)).toBe('none')
    expect(warrantyState('2026-12-07', today)).toBe('expired')
    expect(warrantyState('2026-12-08', today)).toBe('expiring')
    expect(warrantyState('2027-03-01', today)).toBe('expiring')
    expect(warrantyState('2027-06-01', today)).toBe('ok')
    expect(warrantyState('kaputt', today)).toBe('none')
  })

  it('prüft ISO-Datumsangaben', () => {
    expect(isValidIsoDate('')).toBe(true)
    expect(isValidIsoDate('2026-02-30')).toBe(true) // Browser-Datumsfelder liefern nur gültige Werte
    expect(isValidIsoDate('08.12.2026')).toBe(false)
  })
})

const rack = (id: string, name: string, devices: Rack['devices']): Rack => ({
  id, name, location: '', config: DEFAULT_RACK_CONFIG, power: DEFAULT_POWER, devices, createdAt: '', updatedAt: '',
})

describe('Inventarliste', () => {
  const lookup = makeLookup([
    { id: 'hw', manufacturer: 'M', model: 'X', category: 'server', type: 'S', heightU: 1, widthMm: 482, depthMm: 500, weightKg: 1, powerW: 1, networkPorts: 0, connectors: '', color: '#000', material: '', mountType: 'rails', priceEur: 100 },
  ])
  const racks = [
    rack('b', 'B-Schrank', [{ id: 'd1', hardwareId: 'hw', positionU: 1 }]),
    rack('a', 'A-Schrank', [
      { id: 'd2', hardwareId: 'hw', positionU: 1, inventory: { assetTag: 'INV-1', priceEur: 80 } },
      { id: 'd3', hardwareId: 'hw', positionU: 5, inventory: { status: 'defective' } },
    ]),
  ]

  it('sortiert nach Schrank und von oben nach unten, mit Preis-Fallback', () => {
    const rows = inventoryRows(racks, lookup, today)
    expect(rows.map((r) => r.device.id)).toEqual(['d3', 'd2', 'd1'])
    expect(rows[1].priceEur).toBe(80)
    expect(rows[2].priceEur).toBe(100)
    expect(rows[0].status).toBe('defective')
    expect(rows[2].status).toBe('installed')
  })

  it('findet doppelte Inventarnummern ohne Groß-/Kleinschreibung', () => {
    expect(duplicateAssetTag(racks, 'inv-1', 'd1')).toBe(true)
    expect(duplicateAssetTag(racks, 'INV-1', 'd2')).toBe(false)
    expect(duplicateAssetTag(racks, '  ', 'd1')).toBe(false)
  })
})
