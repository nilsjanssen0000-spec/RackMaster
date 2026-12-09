import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { computeCooling, exhaustRiseK, minutesUntil, simulateFailure, zoneFor } from './cooling'
import { makeLookup } from './rackLogic'
import type { HardwareModel, Rack } from './types'

const hw = (id: string, heightU: number, powerW: number, category: HardwareModel['category'] = 'server'): HardwareModel => ({
  id, manufacturer: 'M', model: id, category, type: 'T', heightU, widthMm: 482, depthMm: 600, weightKg: 1, powerW,
  networkPorts: 0, connectors: '', color: '#000', material: '', mountType: 'rails',
})
const lookup = makeLookup([hw('s', 1, 450), hw('fan', 1, 40, 'cooling')])
const rack = (devices: Rack['devices'], extra: Partial<Rack['config']> = {}): Rack => ({
  id: 'r', name: 'R', location: '', config: { ...DEFAULT_RACK_CONFIG, heightU: 12, frontDoor: 'perforated', rearDoor: 'perforated', ...extra },
  power: DEFAULT_POWER, devices, createdAt: '', updatedAt: '',
})

describe('Kühlung', () => {
  it('ordnet Temperaturzonen nach ASHRAE A1 zu', () => {
    expect(zoneFor(25)).toBe('ok')
    expect(zoneFor(28)).toBe('warn')
    expect(zoneFor(33)).toBe('critical')
  })

  it('berechnet Abluftanstieg nach Leistungsdichte, begrenzt', () => {
    expect(exhaustRiseK(450, 1)).toBe(15)
    expect(exhaustRiseK(700, 2)).toBeCloseTo(11.67, 1)
    expect(exhaustRiseK(5000, 1)).toBe(25)
    expect(exhaustRiseK(0, 1)).toBe(0)
  })

  it('summiert Wärme und Luftbedarf', () => {
    const c = computeCooling(rack([{ id: 'a', hardwareId: 's', positionU: 1 }, { id: 'b', hardwareId: 's', positionU: 2 }]), lookup)
    expect(c.heatW).toBe(900)
    expect(c.airflowM3h).toBe(Math.round((900 * 3600) / (1.2 * 1005) / 12))
    expect(c.openGapsU).toBe(0)
  })

  it('erkennt Lücken und erhöht dort die Ansaugtemperatur', () => {
    const tight = computeCooling(rack([{ id: 'a', hardwareId: 's', positionU: 1 }, { id: 'b', hardwareId: 's', positionU: 2 }]), lookup)
    const gap = computeCooling(rack([{ id: 'a', hardwareId: 's', positionU: 1 }, { id: 'b', hardwareId: 's', positionU: 3 }]), lookup)
    expect(gap.openGapsU).toBe(1)
    const inletA = (c: typeof tight) => c.devices.find((d) => d.device.id === 'a')!.inletC
    expect(inletA(gap)).toBeGreaterThan(inletA(tight))
    expect(gap.hints.some((h) => h.includes('Blindblenden'))).toBe(true)
  })

  it('Glastür erhöht, Einhausung und Lüfter senken die Temperaturen', () => {
    const devs = [{ id: 'a', hardwareId: 's', positionU: 1 }, { id: 'b', hardwareId: 's', positionU: 3 }]
    const base = computeCooling(rack(devs), lookup).maxInletC
    expect(computeCooling(rack(devs, { frontDoor: 'glass' }), lookup).maxInletC).toBeGreaterThan(base)
    const contained = computeCooling({ ...rack(devs), cooling: { inletTempC: 22, coolingCapacityW: 0, containment: true } }, lookup).maxInletC
    expect(contained).toBeLessThan(base)
    const withFan = computeCooling(rack([...devs, { id: 'f', hardwareId: 'fan', positionU: 5 }]), lookup)
    expect(withFan.fanUnits).toBe(1)
  })

  it('verwendet gemessene Temperaturen statt der Schätzung', () => {
    const c = computeCooling(rack([{ id: 'a', hardwareId: 's', positionU: 1, measuredInletC: 34 }]), lookup)
    expect(c.devices[0].inletC).toBe(34)
    expect(c.devices[0].measured).toBe(true)
    expect(c.devices[0].zone).toBe('critical')
  })

  it('meldet überschrittene Kühlleistung', () => {
    const r = { ...rack([{ id: 'a', hardwareId: 's', positionU: 1 }]), cooling: { inletTempC: 22, coolingCapacityW: 300, containment: false } }
    const c = computeCooling(r, lookup)
    expect(c.utilizationPct).toBe(150)
    expect(c.hints.some((h) => h.includes('übersteigt'))).toBe(true)
  })
})

describe('Kühlung: passive Geräte', () => {
  it('ignoriert passive Komponenten bei Warnungen', () => {
    const l = makeLookup([hw('pp', 1, 0, 'patch')])
    const r = { ...rack([{ id: 'p', hardwareId: 'pp', positionU: 1 }]), cooling: { inletTempC: 34, coolingCapacityW: 0, containment: false } }
    const c = computeCooling(r, l)
    expect(c.devices[0].zone).toBe('critical')
    expect(c.hints.some((h) => h.includes('Ansaugtemperatur'))).toBe(false)
  })

  it('berücksichtigt konfigurierte Lüfter', () => {
    const devs = [{ id: 'a', hardwareId: 's', positionU: 11 }]
    const glass = rack(devs, { frontDoor: 'glass', rearDoor: 'glass' })
    const without = computeCooling(glass, lookup)
    const withFans = computeCooling(glass, lookup, { fans: [{ id: 'f', location: 'roof', count: 2, airflowM3h: 200 }] })
    expect(withFans.fanAirflowM3h).toBe(400)
    expect(withFans.maxInletC).toBeLessThan(without.maxInletC)
    expect(without.hints.some((h) => h.includes('Geschlossene Tür'))).toBe(true)
    expect(withFans.hints.some((h) => h.includes('Geschlossene Tür'))).toBe(false)
  })
})

describe('Ausfall der Kühlung', () => {
  it('steigt erst schnell, dann langsamer, und in großen Räumen langsamer', () => {
    const small = simulateFailure(4000, 22, 30, 0, 30)
    const big = simulateFailure(4000, 22, 120, 0, 30)
    expect(small[0].tempC).toBe(22)
    const first = small[5].tempC - small[0].tempC
    const later = small[30].tempC - small[25].tempC
    expect(first).toBeGreaterThan(later)
    expect(later).toBeGreaterThan(0)
    expect(big[10].tempC).toBeLessThan(small[10].tempC)
    expect(small[30].tempC).toBeLessThan(60)
    expect(minutesUntil(small, 27)).toBeGreaterThan(0)
    expect(minutesUntil(big, 100)).toBeNull()
  })
})
