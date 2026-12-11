import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PanelId, PanelWidths } from '../domain/panelLayout'
import { PANEL_DEFAULTS, sanitizeWidths } from '../domain/panelLayout'

/** Breiten der Leisten; eigene Ablage, gehört nicht zu den Schrankdaten oder zum Backup */
interface PanelState {
  widths: PanelWidths
  setWidth: (id: PanelId, w: number) => void
  reset: (id: PanelId) => void
  /** eingeklappte Gruppen der Navigation */
  collapsed: Record<string, boolean>
  toggleGroup: (g: string) => void
  /** Navigation auf Symbole eingeklappt */
  navMini: boolean
  setNavMini: (v: boolean) => void
  /** Studio: Konfigurations- und Belegungsleiste ausgeblendet */
  studioPanelsHidden: boolean
  toggleStudioPanels: () => void
}

export const usePanelStore = create<PanelState>()(
  persist(
    (set) => ({
      widths: { ...PANEL_DEFAULTS },
      setWidth: (id, w) => set((s) => ({ widths: { ...s.widths, [id]: w } })),
      reset: (id) => set((s) => ({ widths: { ...s.widths, [id]: PANEL_DEFAULTS[id] } })),
      collapsed: {},
      toggleGroup: (g) => set((s) => ({ collapsed: { ...s.collapsed, [g]: !s.collapsed[g] } })),
      navMini: false,
      setNavMini: (v) => set({ navMini: v }),
      studioPanelsHidden: false,
      toggleStudioPanels: () => set((s) => ({ studioPanelsHidden: !s.studioPanelsHidden })),
    }),
    {
      name: 'rackmaster-ui-panels',
      merge: (p, cur) => {
        const saved = p as { widths?: unknown; collapsed?: unknown; navMini?: unknown; studioPanelsHidden?: unknown } | undefined
        const collapsed = saved?.collapsed && typeof saved.collapsed === 'object' ? (saved.collapsed as Record<string, boolean>) : {}
        return { ...cur, widths: sanitizeWidths(saved?.widths), collapsed, navMini: saved?.navMini === true, studioPanelsHidden: saved?.studioPanelsHidden === true }
      },
    },
  ),
)
