import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PanelId, PanelWidths } from '../domain/panelLayout'
import { PANEL_DEFAULTS, sanitizeWidths } from '../domain/panelLayout'

/** Breiten der Leisten; eigene Ablage, gehört nicht zu den Schrankdaten oder zum Backup */
export const usePanelStore = create<{ widths: PanelWidths; setWidth: (id: PanelId, w: number) => void; reset: (id: PanelId) => void }>()(
  persist(
    (set) => ({
      widths: { ...PANEL_DEFAULTS },
      setWidth: (id, w) => set((s) => ({ widths: { ...s.widths, [id]: w } })),
      reset: (id) => set((s) => ({ widths: { ...s.widths, [id]: PANEL_DEFAULTS[id] } })),
    }),
    { name: 'rackmaster-ui-panels', merge: (p, cur) => ({ ...cur, widths: sanitizeWidths((p as { widths?: unknown } | undefined)?.widths) }) },
  ),
)
