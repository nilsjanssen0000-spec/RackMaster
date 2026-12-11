/*
 * Breiten der verschiebbaren Leisten (Navigation, linke und rechte Leiste im Rack Designer).
 * UI-unabhängig: Grenzen, Standardwerte und Begrenzung auf die Fensterbreite.
 */

export type PanelId = 'nav' | 'left' | 'right'

export const PANEL_DEFAULTS: Record<PanelId, number> = { nav: 248, left: 312, right: 312 }
export const PANEL_LIMITS: Record<PanelId, [number, number]> = { nav: [180, 420], left: [240, 640], right: [220, 640] }
/** Breite der eingeklappten Navigation (nur Symbole) */
export const NAV_MINI_W = 64
/** Zieht man die Navigation schmaler als diese Breite, klappt sie auf Symbole zusammen (und umgekehrt) */
export const NAV_SNAP_W = 130

/** Navigation beim Ziehen: eingeklappt (nur Symbole) oder normale Breite */
export function navDragState(requested: number): 'mini' | 'full' {
  return requested < NAV_SNAP_W ? 'mini' : 'full'
}

/** Mindestbreite, die für die 3D-Ansicht in der Mitte frei bleiben soll */
export const CENTER_MIN = 360

export type PanelWidths = Record<PanelId, number>

/**
 * Neue Breite einer Leiste begrenzen: eigene Grenzen und genug Platz für die Mitte.
 * viewport = Fensterbreite in px; die anderen Leisten bleiben, wie sie sind.
 */
export function clampPanel(id: PanelId, width: number, widths: PanelWidths, viewport: number): number {
  const [lo, hi] = PANEL_LIMITS[id]
  const others = (Object.keys(widths) as PanelId[]).filter((k) => k !== id).reduce((s, k) => s + widths[k], 0)
  const room = viewport - others - CENTER_MIN
  return Math.round(Math.max(lo, Math.min(hi, room, width)))
}

/** Gespeicherte Werte prüfen (z. B. aus localStorage), Unbrauchbares durch Standardwerte ersetzen */
export function sanitizeWidths(v: unknown): PanelWidths {
  const out = { ...PANEL_DEFAULTS }
  if (v && typeof v === 'object') {
    for (const id of Object.keys(PANEL_DEFAULTS) as PanelId[]) {
      const w = (v as Record<string, unknown>)[id]
      const [lo, hi] = PANEL_LIMITS[id]
      if (typeof w === 'number' && Number.isFinite(w)) out[id] = Math.round(Math.max(lo, Math.min(hi, w)))
    }
  }
  return out
}
