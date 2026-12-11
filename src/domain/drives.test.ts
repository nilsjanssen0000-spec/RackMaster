import { describe, expect, it } from 'vitest'
import { HARDWARE_CATALOG } from '../data/hardwareCatalog'
import { makeLookup, validateRack } from './rackLogic'
import { chassisOf, defaultChassis, deviceStorage, driveFits, driveSlots, partUsage, raidUsable, sumStorage, validateChassis } from './drives'
import { deviceHw } from './modules'
import type { PlacedDevice, Rack } from './types'

const lookup = makeLookup(HARDWARE_CATALOG)
const get = (id: string) => lookup(id)!
const dev = (p: Partial<PlacedDevice>): PlacedDevice => ({ id: 'd1', hardwareId: 'supermicro-2u-storage', positionU: 1, ...p })

describe('Laufwerke und Gehäuse', () => {
  it('leitet Schächte aus dem Katalog ab und lässt sie pro Gerät ändern', () => {
    const hw = get('supermicro-2u-storage')
    expect(defaultChassis(hw).bays35).toBe(12)
    expect(defaultChassis(get('dell-r760')).bays25).toBe(24)
    const c = chassisOf(dev({ chassis: { bays35: 8, m2: 4 } }), hw)
    expect(c.bays35).toBe(8)
    expect(c.m2).toBe(4)
    expect(driveSlots(dev({ chassis: { bays35: 8 } }), hw)['3.5']).toHaveLength(8)
  })
  it('prüft die Bauform: 2,5" passt in 3,5", nicht umgekehrt, M.2 nur in M.2', () => {
    expect(driveFits('3.5', get('ssd-samsung-pm893-384'))).toBeNull()
    expect(driveFits('2.5', get('hdd-seagate-exos-x24-24'))).toMatch(/passt nicht/)
    expect(driveFits('m2', get('m2-samsung-990pro-4'))).toBeNull()
    expect(driveFits('3.5', get('m2-samsung-990pro-4'))).toMatch(/passt nicht/)
  })
  it('rechnet RAID-Kapazität', () => {
    expect(raidUsable([24, 24, 24, 24], 'raid5').usableTB).toBe(72)
    expect(raidUsable([24, 24, 24, 24], 'raid6').usableTB).toBe(48)
    expect(raidUsable([24, 24, 24, 24], 'raid10').usableTB).toBe(48)
    expect(raidUsable([20, 24], 'raid1').usableTB).toBe(20)
    expect(raidUsable([24, 24], 'raid5').note).toMatch(/mindestens 3/)
  })
  it('summiert Kapazität, Auslastung und M.2 getrennt vom RAID', () => {
    const d = dev({ drives: { '3.5': Array(6).fill('hdd-seagate-exos-x24-24'), m2: ['m2-samsung-990pro-4'] }, raid: 'raid6', usedTB: 48 })
    const s = deviceStorage(d, lookup)
    expect(s.rawTB).toBe(148)
    expect(s.usableTB).toBe(100)
    expect(s.hdd).toBe(6)
    expect(s.ssd).toBe(1)
    expect(s.utilization).toBeCloseTo(0.48)
    expect(sumStorage([s, s]).usableTB).toBe(200)
  })
  it('zählt Laufwerke und Komponenten in Leistung und Preis, zeigt leere Schächte', () => {
    const base = get('supermicro-2u-storage')
    const d = dev({ drives: { '3.5': ['hdd-seagate-exos-x24-24', null, 'hdd-seagate-exos-x24-24'] }, parts: [{ hardwareId: 'cpu-amd-epyc-9354', qty: 1 }, { hardwareId: 'ram-samsung-ddr5-32', qty: 8 }] })
    const hw = deviceHw(d, lookup)!
    expect(hw.powerW).toBeCloseTo(base.powerW + 2 * 9.4 + 280 + 8 * 5)
    expect(hw.face?.bayFilled?.slice(0, 3)).toEqual([true, false, true])
    expect(partUsage(d, lookup)).toMatchObject({ cpu: 1, dimm: 8, ramGB: 256 })
  })
  it('warnt bei zu vielen Komponenten und falschen Laufwerken', () => {
    const base = get('supermicro-2u-storage')
    const d = dev({ parts: [{ hardwareId: 'cpu-amd-epyc-9354', qty: 3 }], drives: { '2.5': ['hdd-seagate-exos-x24-24'] }, chassis: { bays25: 2 } })
    const w = validateChassis(d, base, lookup)
    expect(w.some((x) => /Sockel/.test(x.message))).toBe(true)
    expect(w.some((x) => /passt nicht/.test(x.message))).toBe(true)
    const rack = { config: { heightU: 42, widthMm: 600, depthMm: 1000, mounting: 'floor', maxLoadKg: 1000 }, devices: [d], power: { voltage: 230, ampsPerFeed: 16, feeds: 2 } } as unknown as Rack
    expect(validateRack(rack, lookup).some((x) => x.deviceId === 'd1' && /Sockel/.test(x.message))).toBe(true)
  })
})
