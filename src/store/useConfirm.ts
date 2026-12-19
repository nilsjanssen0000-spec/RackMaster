import { create } from 'zustand'

export interface ConfirmRequest {
  title: string
  message?: string
  confirmLabel?: string
  /** rote Bestätigung für Löschen/Ersetzen */
  danger?: boolean
}

interface ConfirmState {
  open: (ConfirmRequest & { resolve: (ok: boolean) => void }) | null
  answer: (ok: boolean) => void
}

export const useConfirmStore = create<ConfirmState>()((set, get) => ({
  open: null,
  answer: (ok) => {
    const cur = get().open
    set({ open: null })
    cur?.resolve(ok)
  },
}))

/**
 * Bestätigungsdialog im RackMASTER-Design statt window.confirm.
 * Liefert true bei „Bestätigen“, false bei Abbrechen/Escape/Klick daneben.
 */
export function confirmAction(req: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.getState().open?.resolve(false)
    useConfirmStore.setState({ open: { ...req, resolve } })
  })
}
