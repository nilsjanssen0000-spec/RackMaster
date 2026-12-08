import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { makeLookup } from './rackLogic'
import { bomReport, elevationReport, toCsv } from './reports'
import type { HardwareModel, Rack } from './types'

const hw = (id: string, heightU: number, priceEur?: number): HardwareModel => ({
  id, manufacturer: 'Acme', model: id, category: 'server', type: 'S', heightU, widthMm: 482, depthMm: 500,
  weightKg: 5, powerW: 100, networkPorts: 0, connectors: '', color: '#000', material: '', mountType: 'rails', priceEur,
})
const lookup = makeLookup([hw('a', 1, 100), hw('b', 2)])
const rack: Rack = {
  id: 'r', name: 'R1', location: '', config: { ...DEFAULT_RACK_CONFIG, heightU: 6 }, power: DEFAULT_POWER,
  devices: [
    { id: '1', hardwareId: 'a', positionU: 1 },
    { id: '2', hardwareId: 'a', positionU: 2 },
    { id: '3', hardwareId: 'b', positionU: 4 },
  ],
  createdAt: '', updatedAt: '',
}

describe('CSV', () => {
  it('nutzt Semikolon, Dezimalkomma, BOM und maskiert Sonderzeichen', () => {
    const csv = toCsv({ title: 't', columns: ['A', 'B'], numeric: [1], rows: [['x;y', 1.5], ['sagt "hi"', null]] })
    expect(csv.startsWith('﻿A;B\r\n')).toBe(true)
    expect(csv).toContain('"x;y";1,5\r\n')
    expect(csv).toContain('"sagt ""hi""";\r\n')
  })

  it('entschärft Formeln gegen CSV-Injektion', () => {
    const csv = toCsv({ title: 't', columns: ['A'], numeric: [], rows: [['=HYPERLINK("x")'], ['@SUM(1)'], ['-5']] })
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
    expect(csv).toContain("'@SUM(1)")
    expect(csv).toContain("'-5")
  })
})

describe('Berichte', () => {
  it('fasst die Stückliste nach Modell zusammen', () => {
    const r = bomReport(rack, lookup)
    expect(r.rows).toHaveLength(2)
    const a = r.rows.find((x) => x[1] === 'a')!
    expect(a[4]).toBe(2)
    expect(a[6]).toBe(200)
    expect(r.footer?.[4]).toBe(3)
    expect(r.footer?.[6]).toBe(200)
  })

  it('listet den Belegungsplan von oben inkl. freier Bereiche', () => {
    const r = elevationReport(rack, lookup)
    expect(r.rows.map((x) => x[0])).toEqual(['U6', 'U5–U4', 'U3', 'U2', 'U1'])
    expect(r.rows[0][1]).toBe('frei')
    expect(r.rows[2][1]).toBe('frei')
  })
})
