import { describe, expect, it } from 'vitest'
import { DEFAULT_POWER, DEFAULT_RACK_CONFIG } from '../data/rackTemplates'
import { createBackup, parseBackup } from './backup'
import type { Rack } from './types'

const rack: Rack = {
  id: 'r1', name: 'R', location: '', config: DEFAULT_RACK_CONFIG, power: DEFAULT_POWER,
  devices: [{ id: 'd', hardwareId: 'x', positionU: 1 }], createdAt: '', updatedAt: '',
}

describe('Backup', () => {
  it('liest eine eigene Sicherung wieder ein', () => {
    const file = createBackup({ racks: [rack], customHardware: [] }, new Date('2026-12-08T10:00:00Z'))
    const r = parseBackup(JSON.stringify(file))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.racks[0].id).toBe('r1')
      expect(r.exportedAt).toBe('2026-12-08T10:00:00.000Z')
    }
  })

  it('lehnt fremde oder kaputte Dateien ab', () => {
    expect(parseBackup('kein json').ok).toBe(false)
    expect(parseBackup('{"format":"anderes"}').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ ...createBackup({ racks: [], customHardware: [] }), version: 99 })).ok).toBe(false)
  })

  it('prüft Schränke, Geräte und Komponenten', () => {
    const base = createBackup({ racks: [rack], customHardware: [] })
    const bad1 = { ...base, racks: [{ ...rack, config: { ...rack.config, heightU: 13 } }] }
    const bad2 = { ...base, racks: [{ ...rack, devices: [{ id: 'd', hardwareId: 'x', positionU: 1.5 }] }] }
    const bad3 = { ...base, racks: [rack, rack] }
    const bad4 = { ...base, customHardware: [{ id: 'c', manufacturer: 'a', model: 'b', category: 'server', mountType: 'rails', heightU: 1, widthMm: 1, depthMm: 1, weightKg: 1, powerW: 1, networkPorts: 0, imageUrl: 'javascript:alert(1)' }] }
    for (const b of [bad1, bad2, bad3, bad4]) expect(parseBackup(JSON.stringify(b)).ok).toBe(false)
  })

  it('prüft das Änderungsprotokoll', () => {
    const base = createBackup({ racks: [rack], customHardware: [] })
    const ok = { ...base, racks: [{ ...rack, docs: { owner: 'IT', changelog: [{ id: 'c', date: '2026-12-01', author: 'N', text: 'Neu' }] } }] }
    const bad = { ...base, racks: [{ ...rack, docs: { changelog: [{ id: 'c', text: 5 }] } }] }
    expect(parseBackup(JSON.stringify(ok)).ok).toBe(true)
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false)
  })
})

describe('Sicherung mit Lager-Inventar', () => {
  it('nimmt Lager-Einträge mit und prüft sie', () => {
    const item = { id: 's1', name: 'Switch Reserve', category: 'network', quantity: 1, condition: 'gut', addedAt: '2026-12-10' }
    const file = createBackup({ racks: [], customHardware: [], storage: [item as never] })
    const r = parseBackup(JSON.stringify(file))
    expect(r.ok && r.data.storage?.length).toBe(1)
    expect(parseBackup(JSON.stringify({ ...file, storage: [{ id: 'x' }] })).ok).toBe(false)
    expect(parseBackup(JSON.stringify({ ...file, storage: undefined })).ok).toBe(true)
  })
})
