import { beforeEach, describe, expect, it } from 'vitest'
import { isReadonly, useRackStore } from './useRackStore'

const s = () => useRackStore.getState()

describe('Benutzer und Ansichtsmodus', () => {
  beforeEach(() => {
    const admin = s().users.find((u) => u.role === 'admin')!
    useRackStore.setState({ users: [admin], currentUserId: admin.id })
  })

  it('legt Benutzer an und verlangt mindestens einen Administrator', () => {
    const admin = s().users[0]
    expect(s().saveUser({ id: '', name: 'Kunde', role: 'viewer' }).ok).toBe(true)
    expect(s().saveUser({ ...admin, role: 'planer' })).toEqual({ ok: false, reason: 'Es muss mindestens ein Administrator bleiben.' })
    expect(s().saveUser({ id: '', name: '  ', role: 'planer' }).ok).toBe(false)
    expect(s().deleteUser(admin.id).ok).toBe(false)
  })

  it('sperrt Änderungen für Betrachter, erlaubt aber Wechsel und Auswahl', () => {
    const r = s().saveUser({ id: '', name: 'Kunde', role: 'viewer' })
    const viewer = r.ok ? r.id! : ''
    const before = s().racks
    s().setCurrentUser(viewer)
    expect(isReadonly(s())).toBe(true)
    const res = s().renameRack(before[0].id, 'Geändert')
    expect(s().racks).toBe(before)
    expect(res).toMatchObject({ ok: false })
    expect(s().createRack('Neu')).toBeNull()
    expect(s().blockedAt).not.toBeNull()
    s().setActiveRack(before[0].id)
    expect(s().saveUser({ id: '', name: 'X', role: 'admin' }).ok).toBe(false)
    s().setCurrentUser(s().users.find((u) => u.role === 'admin')!.id)
    s().renameRack(before[0].id, 'Geändert')
    expect(s().racks[0].name).toBe('Geändert')
  })
})
