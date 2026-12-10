import { describe, expect, it } from 'vitest'
import { HARDWARE_CATALOG } from '../data/hardwareCatalog'
import { deviceHw, moduleFits, validateSlot } from './modules'
import { computePower, makeLookup } from './rackLogic'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import type { PlacedDevice, Rack } from './types'

const lookup = makeLookup(HARDWARE_CATALOG)
const get = (id: string) => lookup(id)!

describe('Pi-Einschübe', () => {
  it('prüft Bauform und Baureihe', () => {
    expect(moduleFits(get('uct-u6195'), get('rpi-5-8gb'))).toBeNull()
    expect(moduleFits(get('uct-rm0014'), get('rpi-4b-4gb'))).not.toBeNull()
    expect(moduleFits(get('uct-u6195'), get('rpi-zero2-w'))).not.toBeNull()
    expect(validateSlot(get('uct-rm0014'), { hardwareId: 'rpi-5-8gb', addons: ['rpi-active-cooler', 'rpi-m2-hat-plus'] }, lookup)).toBeNull()
    expect(validateSlot(get('uct-rm0014'), { hardwareId: 'rpi-5-8gb', addons: ['rpi-poe-plus-hat'] }, lookup)).not.toBeNull()
  })
  it('zählt Module und Zubehör zur Leistung des Einschubs', () => {
    const d: PlacedDevice = { id: 'd', hardwareId: 'kksb-19-1u', positionU: 1, slots: [{ hardwareId: 'rpi-5-8gb', addons: ['rpi-active-cooler'] }, null, { hardwareId: 'rpi-4b-4gb' }] }
    const hw = deviceHw(d, lookup)!
    expect(hw.powerW).toBeCloseTo(8.8 + 0.4 + 6.4, 5)
    expect(hw.face?.kit?.filled).toEqual([true, false, true, false, false])
    const rack: Rack = { id: 'r', name: 'R', location: '', createdAt: '', updatedAt: '', config: { ...DEFAULT_RACK_CONFIG }, power: { ...DEFAULT_POWER }, devices: [d] }
    expect(computePower(rack, lookup).totalW).toBeCloseTo(15.6, 5)
  })
})
