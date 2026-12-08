import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { makeLookup } from './rackLogic'
import { buildTopology, layerFor, subnetOf, subnets, unconnected } from './topology'
import type { Cable, HardwareModel, PlacedDevice, Rack } from './types'

const hw = (id: string, category: HardwareModel['category'], type: string, ports: number): HardwareModel => ({
  id, manufacturer: 'M', model: id, category, type, heightU: 1, widthMm: 482, depthMm: 300, weightKg: 1, powerW: 100,
  networkPorts: ports, connectors: '', color: '#000', material: '', mountType: 'ears',
})
const lookup = makeLookup([
  hw('fw', 'network', 'Firewall/Gateway', 8), hw('sw', 'network', 'Switch', 24), hw('srv', 'server', 'Server', 2),
  hw('pdu', 'power', 'PDU', 0),
])
const cable = (id: string, a: string, pa: string, b: string, pb: string, extra: Partial<Cable> = {}): Cable => ({
  id, number: id, type: 'cat6a', color: '#123456', from: { deviceId: a, port: pa }, to: { deviceId: b, port: pb }, ...extra,
})
const rack = (devices: PlacedDevice[], cables: Cable[]): Rack => ({
  id: 'r', name: 'R', location: '', config: DEFAULT_RACK_CONFIG, power: DEFAULT_POWER, createdAt: '', updatedAt: '', devices, cables,
})

describe('Topologie', () => {
  it('ordnet Ebenen nach Gerätetyp zu', () => {
    expect(layerFor(lookup('fw'))).toBe(0)
    expect(layerFor(lookup('sw'))).toBe(1)
    expect(layerFor(lookup('srv'))).toBe(3)
  })

  it('fasst parallele Kabel zusammen und lässt Geräte ohne Datenports weg', () => {
    const r = rack(
      [{ id: 'fw', hardwareId: 'fw', positionU: 10 }, { id: 'sw', hardwareId: 'sw', positionU: 9 }, { id: 'p', hardwareId: 'pdu', positionU: 1 }],
      [cable('1', 'fw', '1', 'sw', '1', { vlan: 20 }), cable('2', 'sw', '2', 'fw', '2', { vlan: 10 }), { ...cable('3', 'p', 'OUT1', 'sw', 'PSU1'), type: 'power' }],
    )
    const t = buildTopology(r, lookup)
    expect(t.nodes.map((n) => n.id)).toEqual(['fw', 'sw'])
    expect(t.edges).toHaveLength(1)
    expect(t.edges[0].cableIds).toEqual(['1', '2'])
    expect(t.edges[0].vlans).toEqual([10, 20])
    expect(t.columns.map((x) => x.layer)).toEqual([0, 1])
  })

  it('sortiert Knoten nach ihren Nachbarn, um Kreuzungen zu vermeiden', () => {
    const r = rack(
      [
        { id: 'swA', hardwareId: 'sw', positionU: 20 }, { id: 'swB', hardwareId: 'sw', positionU: 19 },
        // srv1 liegt im Schrank oben, hängt aber am rechten Switch
        { id: 'srv1', hardwareId: 'srv', positionU: 10 }, { id: 'srv2', hardwareId: 'srv', positionU: 5 },
        { id: 'srv3', hardwareId: 'srv', positionU: 2 },
      ],
      [cable('a', 'swB', '1', 'srv1', '1'), cable('b', 'swA', '1', 'srv2', '1')],
    )
    const t = buildTopology(r, lookup)
    const order = t.nodes.filter((n) => n.layer === 3).sort((p, q) => p.y - q.y).map((n) => n.id)
    expect(order).toEqual(['srv2', 'srv1', 'srv3'])
    expect(unconnected(t).map((n) => n.id)).toEqual(['srv3'])
  })
})

describe('Subnetze', () => {
  it('berechnet die Netzadresse', () => {
    expect(subnetOf('10.0.10.11/24')).toBe('10.0.10.0/24')
    expect(subnetOf('192.168.5.130/25')).toBe('192.168.5.128/25')
    expect(subnetOf('10.0.0.1')).toBeNull()
  })

  it('gruppiert Geräte nach Netz, numerisch sortiert', () => {
    const r = rack([
      { id: 'a', hardwareId: 'srv', positionU: 1, network: { ipAddress: '10.0.100.1/24', vlans: [100] } },
      { id: 'b', hardwareId: 'srv', positionU: 2, network: { ipAddress: '10.0.20.2/24', vlans: [20] } },
      { id: 'c', hardwareId: 'srv', positionU: 3, network: { ipAddress: '10.0.20.3/24', vlans: [20, 1] } },
    ], [])
    expect(subnets(r).map((s) => [s.subnet, s.devices.length, s.vlans])).toEqual([
      ['10.0.20.0/24', 2, [1, 20]],
      ['10.0.100.0/24', 1, [100]],
    ])
  })
})
