/** Abmessungen der Werkstattmöbel in Metern (für Modell und Kollision im Laufmodus) */
/** Insel 5 m lang (Nils' Wunsch 2026-12-11: verlängert), 1,9 m tief, Arbeitshöhe 0,92 m */
export const ISLAND = { w: 5.0, d: 1.9, h: 0.92 }
/** Lochwand als Mittelsteg der Insel */
export const PEG_W = ISLAND.w - 0.6
export const SHELF_RUN = { w: 4.6, d: 0.55 }
/** Hocker relativ zur Inselmitte: [x, z, Drehung]; drei vorn, zwei hinten */
export const STOOLS: [number, number, number][] = [
  [-1.4, ISLAND.d / 2 + 0.55, Math.PI + 0.25],
  [0.25, ISLAND.d / 2 + 0.6, Math.PI - 0.1],
  [1.75, ISLAND.d / 2 + 0.55, Math.PI - 0.2],
  [-0.9, -ISLAND.d / 2 - 0.55, 0.15],
  [1.2, -ISLAND.d / 2 - 0.55, -0.1],
]
