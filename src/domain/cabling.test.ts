import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import {
  addressConflicts, isValidIPv4, nextCableNumber, normalizeMac, parseVlanList, portUsage, portsFor, pruneCables, validateCable, vlanMembers,
} from './cabling'
import { makeLookup } from './rackLogic'
import type { Cable, HardwareModel, Rack } from './types'

const hw = (id: string, ports: number, powerW = 100, extra: Partial<HardwareModel> = {}): HardwareModel => ({
  id, manufacturer: 'M', model: id, category: 'network', type: 'Switch', heightU: 1, widthMm: 482, depthMm: 300, weightKg: 1, powerW,
  networkPorts: ports, connectors: '', color: '#000', material: '', mountType: 'ears', ...extra,
})
const lookup = makeLookup([hw('sw', 24, 350), hw('pp', 24, 0, { category: 'patch', type: 'Patchpanel' }), hw('pdu', 0, 0, { category: 'power', type: 'PDU' })])
const cable = (id: string, from: [string, string], to: [string, string], extra: Partial<Cable> = {}): Cable => ({
  id, number: `K-${id}`, type: 'cat6a', color: '#2f6bff', from: { deviceId: from[0], port: from[1] }, to: { deviceId: to[0], port: to[1] }, ...extra,
})
const rack = (cables: Cable[] = []): Rack => ({
  id: 'r', name: 'R', location: '', config: DEFAULT_RACK_CONFIG, power: DEFAULT_POWER, createdAt: '', updatedAt: '',
  devices: [
    { id: 'sw', hardwareId: 'sw', positionU: 2 },
    { id: 'pp', hardwareId: 'pp', positionU: 1 },
    { id: 'pdu', hardwareId: 'pdu', positionU: 3 },
  ],
  cables,
})

describe('Ports und Kabel', () => {
  it('liefert Daten- und Stromports', () => {
    expect(portsFor(lookup('sw'), 'data')).toHaveLength(24)
    expect(portsFor(lookup('sw'), 'power')).toEqual(['PSU1', 'PSU2'])
    expect(portsFor(lookup('pp'), 'power')).toEqual([])
    expect(portsFor(lookup('pdu'), 'power')[0]).toBe('OUT1')
  })

  it('vergibt fortlaufende Kabelnummern', () => {
    expect(nextCableNumber([])).toBe('K-001')
    expect(nextCableNumber([cable('1', ['sw', '1'], ['pp', '1'], { number: 'K-009' })])).toBe('K-010')
  })

  it('prüft Ports, Belegung und Nummern', () => {
    const r = rack([cable('1', ['sw', '1'], ['pp', '1'])])
    expect(validateCable(r, cable('2', ['sw', '2'], ['pp', '2']), lookup).ok).toBe(true)
    expect(validateCable(r, cable('2', ['sw', '1'], ['pp', '2']), lookup).ok).toBe(false) // belegt
    expect(validateCable(r, cable('2', ['sw', '25'], ['pp', '2']), lookup).ok).toBe(false) // Port fehlt
    expect(validateCable(r, cable('2', ['sw', '3'], ['sw', '3']), lookup).ok).toBe(false) // gleicher Port
    expect(validateCable(r, cable('2', ['sw', '3'], ['pp', '3'], { number: 'k-1' }), lookup).ok).toBe(false) // Nummer doppelt
    expect(validateCable(r, cable('2', ['pdu', 'OUT1'], ['sw', 'PSU1'], { type: 'power' }), lookup).ok).toBe(true)
    expect(validateCable(r, cable('2', ['pdu', 'OUT1'], ['sw', '5'], { type: 'power' }), lookup).ok).toBe(false)
    // Bearbeiten eines bestehenden Kabels blockiert sich nicht selbst
    expect(validateCable(r, cable('1', ['sw', '1'], ['pp', '1']), lookup).ok).toBe(true)
  })

  it('zählt Portbelegung und räumt verwaiste Kabel auf', () => {
    const cs = [cable('1', ['sw', '1'], ['pp', '1']), cable('2', ['sw', '2'], ['gone', '1'])]
    expect(portUsage(cs).has('pp#1')).toBe(true)
    expect(pruneCables(cs, rack().devices).map((c) => c.id)).toEqual(['1'])
  })
})

describe('Adressen und VLANs', () => {
  it('prüft IPv4-Adressen', () => {
    for (const ok of ['10.0.0.1', '192.168.1.254/24', '0.0.0.0/0']) expect(isValidIPv4(ok)).toBe(true)
    for (const bad of ['256.1.1.1', '10.0.0', '10.0.0.01', '10.0.0.1/33', 'abc']) expect(isValidIPv4(bad)).toBe(false)
  })

  it('normalisiert MAC-Adressen', () => {
    expect(normalizeMac('AA-BB-CC-DD-EE-FF')).toBe('aa:bb:cc:dd:ee:ff')
    expect(normalizeMac('aabb.ccdd.eeff')).toBe('aa:bb:cc:dd:ee:ff')
    expect(normalizeMac('zz:bb:cc:dd:ee:ff')).toBeNull()
  })

  it('liest VLAN-Listen mit Bereichen', () => {
    expect(parseVlanList('10, 20 30-32')).toEqual([10, 20, 30, 31, 32])
    expect(parseVlanList('0')).toBeNull()
    expect(parseVlanList('5000')).toBeNull()
    expect(parseVlanList('')).toEqual([])
  })

  it('findet doppelte IPs und MACs über Schränke hinweg', () => {
    const a = rack()
    a.devices[0].network = { ipAddress: '10.0.0.1/24', macAddress: 'AA:BB:CC:DD:EE:FF' }
    const b = { ...rack(), id: 'r2' }
    b.devices = [{ id: 'x', hardwareId: 'sw', positionU: 1, network: { ipAddress: '10.0.0.1', macAddress: 'aabbccddeeff' } }]
    const c = addressConflicts([a, b])
    expect(c.map((x) => x.kind).sort()).toEqual(['ip', 'mac'])
  })

  it('sammelt VLAN-Mitglieder aus Geräten und Kabeln', () => {
    const r = rack([cable('1', ['sw', '1'], ['pp', '1'], { vlan: 20 })])
    r.devices[0].network = { vlans: [10, 20] }
    const m = vlanMembers(r)
    expect([...m.keys()]).toEqual([10, 20])
    expect([...m.get(20)!].sort()).toEqual(['pp', 'sw'])
  })
})
