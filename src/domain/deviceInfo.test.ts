import { describe, expect, it } from 'vitest'
import { deviceInfo } from './deviceInfo'
import { HARDWARE_CATALOG } from '../data/hardwareCatalog'
import type { PlacedDevice } from './types'

const lookup = (id: string) => HARDWARE_CATALOG.find((h) => h.id === id)

describe('Geräte-Info-Pop-up', () => {
  it('zeigt Name, Position, Leistung und Netzwerkdaten', () => {
    const d: PlacedDevice = { id: 'x', hardwareId: 'synology-rs2423rp', positionU: 10, label: 'nas01', network: { ipAddress: '10.0.0.5/24', vlans: [10, 20] } }
    const info = deviceInfo(d, lookup)!
    expect(info.title).toBe('nas01')
    expect(info.subtitle).toContain('Synology')
    const rows = Object.fromEntries(info.rows)
    expect(rows['Position']).toBe('U10–U11 (2 HE)')
    expect(rows['Leistung']).toMatch(/W$/)
    expect(rows['IP-Adresse']).toBe('10.0.0.5/24')
    expect(rows['VLAN']).toBe('10, 20')
  })
  it('zeigt Laufwerke und Kapazität bei bestückten Gehäusen', () => {
    const d: PlacedDevice = { id: 'y', hardwareId: 'supermicro-2u-storage', positionU: 1, drives: { '3.5': Array(12).fill('hdd-seagate-exos-x24-24') }, raid: 'raid6' }
    const rows = Object.fromEntries(deviceInfo(d, lookup)!.rows)
    expect(rows['Laufwerke']).toContain('12 HDD')
    expect(rows['Kapazität']).toContain('240 TB nutzbar')
  })
  it('unbekanntes Gerät ergibt kein Pop-up', () => {
    expect(deviceInfo({ id: 'z', hardwareId: 'gibt-es-nicht', positionU: 1 }, lookup)).toBeNull()
  })
})
