import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { makeLookup } from './rackLogic'
import { serverRoomStatus } from './serverRoom'
import type { HardwareModel, Rack } from './types'

const hw: HardwareModel = {
  id: 's1', manufacturer: 'T', model: 's1', category: 'server', type: 'Server', heightU: 2, widthMm: 482, depthMm: 700,
  weightKg: 20, powerW: 400, networkPorts: 2, connectors: '', color: '#000', material: 'Stahl', mountType: 'rails',
}
const lookup = makeLookup([hw])
const rack = (id: string, devices: Rack['devices']): Rack => ({
  id, name: id, location: '', config: { ...DEFAULT_RACK_CONFIG, heightU: 42 }, power: { ...DEFAULT_POWER }, devices, createdAt: '', updatedAt: '',
})

describe('Statusanzeige Serverraum', () => {
  it('summiert Schränke, Höheneinheiten, Leistung und Gewicht', () => {
    const s = serverRoomStatus([rack('a', [{ id: 'd1', hardwareId: 's1', positionU: 1 }]), rack('b', [{ id: 'd2', hardwareId: 's1', positionU: 5 }, { id: 'd3', hardwareId: 's1', positionU: 9 }])], lookup)
    expect(s.racks).toBe(2)
    expect(s.slots).toBe(10)
    expect(s.usedU).toBe(6)
    expect(s.totalU).toBe(84)
    expect(s.powerW).toBe(1200)
    expect(s.weightKg).toBe(60)
    expect(s.devices).toBe(3)
  })
  it('leerer Serverraum ist unauffällig', () => {
    expect(serverRoomStatus([], lookup).level).toBe('ok')
  })
})
