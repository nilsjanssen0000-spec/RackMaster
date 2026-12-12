import { create } from 'zustand'

/** Gerät unter dem Mauszeiger in der 3D-Ansicht (für das Info-Pop-up), nicht gespeichert */
export interface HoverTip { rackId: string; deviceId: string; x: number; y: number }

interface HoverState {
  tip: HoverTip | null
  setTip: (t: HoverTip) => void
  clearTip: (deviceId?: string) => void
}

export const useHoverStore = create<HoverState>()((set) => ({
  tip: null,
  setTip: (t) => set({ tip: t }),
  clearTip: (deviceId) => set((s) => (!deviceId || s.tip?.deviceId === deviceId ? { tip: null } : s)),
}))
