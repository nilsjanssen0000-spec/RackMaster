import type { HardwareLookup } from './rackLogic'
import type { HardwareModel, PiFamily, PlacedDevice, SlotEntry } from './types'
import { chassisFace, chassisParts, isChassis } from './drives'

/*
 * Einschübe mit Steckplätzen (z. B. Raspberry-Pi-Rackmounts): Module und ihr Zubehör werden in
 * Steckplätze gesteckt. Leistung, Gewicht, Wärme und Preis der Module zählen zum Einschub.
 */

export const PI_FAMILY_LABELS: Record<PiFamily, string> = {
  pi3: 'Raspberry Pi 3 B',
  pi3p: 'Raspberry Pi 3 B+',
  pi4: 'Raspberry Pi 4 B',
  pi5: 'Raspberry Pi 5',
  zero: 'Raspberry Pi Zero (W/WH)',
  zero2: 'Raspberry Pi Zero 2 (W/WH)',
}

export const isModule = (hw: HardwareModel | undefined) => hw?.mountType === 'module'

/** Steckplätze eines eingebauten Einschubs, auf die Anzahl der Plätze normiert */
export function slotsOf(d: PlacedDevice, hw: HardwareModel | undefined): (SlotEntry | null)[] {
  const n = hw?.bay?.slots ?? 0
  return Array.from({ length: n }, (_, i) => d.slots?.[i] ?? null)
}

/** Passt das Modul in den Einschub? Gibt eine Begründung zurück, wenn nicht. */
export function moduleFits(bay: HardwareModel, mod: HardwareModel): string | null {
  if (!bay.bay) return `${bay.model} hat keine Steckplätze.`
  if (!mod.module) return `${mod.model} ist kein Steckmodul.`
  if (mod.module.form !== bay.bay.form) return `${mod.model} hat die falsche Bauform für ${bay.model}.`
  const fam = bay.bay.families
  if (fam && fam.length && !fam.includes(mod.module.family)) {
    return `${bay.model} ist nur für ${fam.map((f) => PI_FAMILY_LABELS[f]).join(', ')} ausgelegt.`
  }
  return null
}

/** Passt das Zubehör zum Modul? */
export function addonFits(mod: HardwareModel, addon: HardwareModel): boolean {
  return !!mod.module && !!addon.addonFor?.includes(mod.module.family)
}

/** Prüft eine Steckplatzbelegung vollständig */
export function validateSlot(bay: HardwareModel, entry: SlotEntry, lookup: HardwareLookup): string | null {
  const mod = lookup(entry.hardwareId)
  if (!mod) return 'Unbekanntes Modul.'
  const e = moduleFits(bay, mod)
  if (e) return e
  for (const id of entry.addons ?? []) {
    const a = lookup(id)
    if (!a) return 'Unbekanntes Zubehör.'
    if (!addonFits(mod, a)) return `${a.model} passt nicht zu ${mod.model}.`
  }
  return null
}

const heat = (hw: HardwareModel) => hw.heatBtuH ?? hw.powerW * 3.412

/**
 * Gerät mit eingesteckten Modulen: Leistung, Gewicht, Wärme und Preis werden addiert,
 * die Frontansicht zeigt belegte Steckplätze. Ohne Module wird das Katalogmodell zurückgegeben.
 */
export function deviceHw(d: PlacedDevice, lookup: HardwareLookup): HardwareModel | undefined {
  const hw = lookup(d.hardwareId)
  if (hw && isChassis(hw)) return withParts(hw, chassisParts(d, hw, lookup), chassisFace(d, hw))
  if (!hw?.bay) return hw
  const slots = slotsOf(d, hw)
  const parts: HardwareModel[] = []
  for (const s of slots) {
    if (!s) continue
    const m = lookup(s.hardwareId)
    if (m) parts.push(m)
    for (const a of s.addons ?? []) {
      const x = lookup(a)
      if (x) parts.push(x)
    }
  }
  const face = { ...hw.face, kit: { slots: hw.bay.slots, color: hw.face?.kit?.color ?? '#2f8f4e', filled: slots.map((s) => !!s) } }
  return withParts(hw, parts, face)
}

/** Grundgerät plus eingebaute Teile: Leistung, Gewicht, Wärme und Preis addiert */
function withParts(hw: HardwareModel, parts: HardwareModel[], face: HardwareModel['face']): HardwareModel {
  if (!parts.length) return { ...hw, face }
  const sum = (f: (h: HardwareModel) => number) => parts.reduce((a, p) => a + f(p), 0)
  const extraHeat = sum(heat)
  return {
    ...hw,
    face,
    powerW: Math.round((hw.powerW + sum((p) => p.powerW)) * 10) / 10,
    weightKg: Math.round((hw.weightKg + sum((p) => p.weightKg)) * 1000) / 1000,
    heatBtuH: hw.heatBtuH != null || parts.some((p) => p.heatBtuH != null) ? heat(hw) + extraHeat : undefined,
    priceEur: hw.priceEur != null || parts.some((p) => p.priceEur != null) ? (hw.priceEur ?? 0) + sum((p) => p.priceEur ?? 0) : undefined,
    networkPorts: Math.max(hw.networkPorts, sum((p) => p.networkPorts)),
  }
}

/** Module, die in diesen Einschub passen */
export function modulesFor(bay: HardwareModel, all: HardwareModel[]): HardwareModel[] {
  return all.filter((m) => m.module && moduleFits(bay, m) === null)
}

/** Zubehör für dieses Modul */
export function addonsFor(mod: HardwareModel, all: HardwareModel[]): HardwareModel[] {
  return all.filter((a) => addonFits(mod, a))
}
