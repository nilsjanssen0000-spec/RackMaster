import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import {
  canPlace,
  computePower,
  computeStats,
  findFreeSlot,
  makeLookup,
  occupancy,
  usableDepthMm,
  validateRack,
} from './rackLogic'
import type { HardwareModel, Rack } from './types'

const hw = (id: string, heightU: number, powerW: number, extra: Partial<HardwareModel> = {}): HardwareModel => ({
  id,
  manufacturer: 'Test',
  model: id,
  category: 'server',
  type: 'Server',
  heightU,
  widthMm: 482,
  depthMm: 700,
  weightKg: 10,
  powerW,
  networkPorts: 2,
  connectors: '',
  color: '#000',
  material: 'Stahl',
  mountType: 'rails',
  ...extra,
})

const models = [hw('s1', 1, 300), hw('s2', 2, 500), hw('pdu0', 0, 0, { mountType: 'zeroU' })]
const lookup = makeLookup(models)

const rack = (devices: Rack['devices'] = [], heightU: Rack['config']['heightU'] = 12): Rack => ({
  id: 'r',
  name: 'R',
  location: '',
  config: { ...DEFAULT_RACK_CONFIG, heightU },
  power: { ...DEFAULT_POWER },
  devices,
  createdAt: '',
  updatedAt: '',
})

describe('Platzierung', () => {
  it('belegt Höheneinheiten von unten nach oben', () => {
    const r = rack([{ id: 'a', hardwareId: 's2', positionU: 3 }])
    const slots = occupancy(r, lookup)
    expect(slots[1]).toBeNull()
    expect(slots[2]).toBe('a')
    expect(slots[3]).toBe('a')
    expect(slots[4]).toBeNull()
  })

  it('verhindert Überschneidungen und Überstand', () => {
    const r = rack([{ id: 'a', hardwareId: 's2', positionU: 3 }])
    expect(canPlace(r, models[0], 4, lookup).ok).toBe(false)
    expect(canPlace(r, models[0], 5, lookup).ok).toBe(true)
    expect(canPlace(r, models[1], 12, lookup).ok).toBe(false)
    expect(canPlace(r, models[1], 11, lookup).ok).toBe(true)
    expect(canPlace(r, models[0], 0, lookup).ok).toBe(false)
  })

  it('erlaubt Verschieben auf die eigene Position', () => {
    const r = rack([{ id: 'a', hardwareId: 's2', positionU: 3 }])
    expect(canPlace(r, models[1], 4, lookup, 'a').ok).toBe(true)
  })

  it('findet die erste passende Lücke', () => {
    const r = rack([
      { id: 'a', hardwareId: 's1', positionU: 1 },
      { id: 'b', hardwareId: 's1', positionU: 3 },
    ])
    expect(findFreeSlot(r, models[0], lookup)).toBe(2)
    expect(findFreeSlot(r, models[1], lookup)).toBe(4)
  })

  it('meldet vollen Schrank', () => {
    const devices = Array.from({ length: 6 }, (_, i) => ({ id: `d${i}`, hardwareId: 's2', positionU: i * 2 + 1 }))
    expect(findFreeSlot(rack(devices), models[0], lookup)).toBeNull()
  })

  it('0U-Geräte belegen keine Höheneinheiten', () => {
    const r = rack([{ id: 'p', hardwareId: 'pdu0', positionU: 1 }])
    expect(computeStats(r, lookup).usedU).toBe(0)
  })
})

describe('Leistung', () => {
  it('summiert Watt und berechnet Reserve bei A/B-Redundanz', () => {
    const r = rack([
      { id: 'a', hardwareId: 's1', positionU: 1 },
      { id: 'b', hardwareId: 's2', positionU: 2 },
    ])
    const p = computePower(r, lookup)
    expect(p.totalW).toBe(800)
    expect(p.capacityW).toBe(230 * 16) // eine Einspeisung trägt alles
    expect(p.reserveW).toBe(3680 - 800)
    expect(p.perFeedW).toBe(400)
    expect(p.status).toBe('ok')
  })

  it('addiert Einspeisungen ohne Redundanz', () => {
    const r = rack()
    r.power = { ...r.power, redundant: false, feeds: 2 }
    expect(computePower(r, lookup).capacityW).toBe(7360)
  })

  it('warnt ab Schwelle und meldet Überlast', () => {
    const r = rack([{ id: 'a', hardwareId: 's2', positionU: 1 }])
    r.power = { ...r.power, ampsPerFeed: 2.5 } // 575 W
    expect(computePower(r, lookup).status).toBe('warn')
    r.power = { ...r.power, ampsPerFeed: 2 } // 460 W
    const p = computePower(r, lookup)
    expect(p.status).toBe('over')
    expect(validateRack(r, lookup).some((w) => w.level === 'error')).toBe(true)
  })

  it('prüft die USV-Kapazität', () => {
    const r = rack([{ id: 'a', hardwareId: 's2', positionU: 1 }])
    r.power = { ...r.power, upsCapacityW: 400 }
    expect(computePower(r, lookup).upsStatus).toBe('over')
  })
})

describe('Validierung', () => {
  it('warnt bei zu tiefen Geräten', () => {
    const deep = hw('deep', 1, 0, { depthMm: 1000 })
    const l = makeLookup([deep])
    const r = rack([{ id: 'x', hardwareId: 'deep', positionU: 1 }])
    r.config = { ...r.config, depthMm: 800 }
    expect(usableDepthMm(r.config)).toBe(650)
    expect(validateRack(r, l).some((w) => w.deviceId === 'x' && w.level === 'warn')).toBe(true)
  })

  it('meldet gelöschte Komponenten', () => {
    const r = rack([{ id: 'x', hardwareId: 'gibtsnicht', positionU: 1 }])
    expect(validateRack(r, lookup)[0].level).toBe('error')
  })
})
