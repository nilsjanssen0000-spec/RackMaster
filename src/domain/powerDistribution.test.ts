import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { validateCable } from './cabling'
import { autoDistribute, computeDistribution } from './powerDistribution'
import { makeLookup } from './rackLogic'
import type { Cable, HardwareModel, Rack } from './types'

const hw = (id: string, category: HardwareModel['category'], type: string, powerW: number): HardwareModel => ({
  id, manufacturer: 'M', model: id, category, type, heightU: 1, widthMm: 482, depthMm: 300, weightKg: 1, powerW,
  networkPorts: 0, connectors: '', color: '#000', material: '', mountType: 'ears',
})
const lookup = makeLookup([hw('pdu', 'power', 'PDU', 0), hw('srv', 'server', 'Server', 600), hw('sw', 'network', 'Switch', 100)])
const pc = (id: string, src: string, out: string, dst: string, psu: string): Cable => ({
  id, number: id, type: 'power', color: '#000', from: { deviceId: src, port: out }, to: { deviceId: dst, port: psu },
})
const rack = (cables: Cable[], redundant = true): Rack => ({
  id: 'r', name: 'R', location: '', config: DEFAULT_RACK_CONFIG, createdAt: '', updatedAt: '',
  power: { ...DEFAULT_POWER, feeds: 2, redundant, voltage: 230, ampsPerFeed: 2 },
  devices: [
    { id: 'a', hardwareId: 'pdu', positionU: 1, powerFeed: 0 },
    { id: 'b', hardwareId: 'pdu', positionU: 2, powerFeed: 1 },
    { id: 's', hardwareId: 'srv', positionU: 3 },
    { id: 'w', hardwareId: 'sw', positionU: 4 },
  ],
  cables,
})

describe('PDU-Verteilung', () => {
  it('verteilt die Last auf die angeschlossenen Netzteile und rechnet den Ausfall einer Seite', () => {
    const d = computeDistribution(rack([pc('1', 'a', 'OUT1', 's', 'PSU1'), pc('2', 'b', 'OUT1', 's', 'PSU2'), pc('3', 'a', 'OUT2', 'w', 'PSU1')]), lookup)
    expect(d.sources.map((s) => s.loadW)).toEqual([400, 300])
    expect(d.feeds.map((f) => [f.normalW, f.failoverW])).toEqual([[400, 700], [300, 600]])
    expect(d.singleFeed.map((x) => x.id)).toEqual(['w'])
    expect(d.unconnected).toEqual([])
    // 2 A × 230 V = 460 W: Normalbetrieb ok, bei Ausfall überlastet
    expect(d.warnings.some((w) => w.includes('Einspeisung A') && w.includes('700'))).toBe(true)
  })

  it('meldet nicht angeschlossene Verbraucher und verteilt sie automatisch auf A und B', () => {
    const r = rack([])
    expect(computeDistribution(r, lookup).unconnected.map((x) => x.id)).toEqual(['s', 'w'])
    const cables = autoDistribute(r, lookup)
    const srv = cables.filter((c) => c.to.deviceId === 's')
    expect(srv.map((c) => c.from.deviceId).sort()).toEqual(['a', 'b'])
    let next = r
    for (const c of cables) {
      expect(validateCable(next, c, lookup).ok).toBe(true)
      next = { ...next, cables: [...(next.cables ?? []), c] }
    }
    const d = computeDistribution(next, lookup)
    expect(d.unconnected).toEqual([])
    expect(d.singleFeed.map((x) => x.id)).toEqual(['w'])
  })
})
