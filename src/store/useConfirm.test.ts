import { describe, expect, it } from 'vitest'
import { confirmAction, useConfirmStore } from './useConfirm'

describe('confirmAction', () => {
  it('löst mit der Antwort auf und schließt den Dialog', async () => {
    const p = confirmAction({ title: 'Löschen?' })
    expect(useConfirmStore.getState().open?.title).toBe('Löschen?')
    useConfirmStore.getState().answer(true)
    await expect(p).resolves.toBe(true)
    expect(useConfirmStore.getState().open).toBeNull()
  })
  it('ein neuer Dialog bricht den alten ab', async () => {
    const first = confirmAction({ title: 'A' })
    const second = confirmAction({ title: 'B' })
    await expect(first).resolves.toBe(false)
    useConfirmStore.getState().answer(false)
    await expect(second).resolves.toBe(false)
  })
})
