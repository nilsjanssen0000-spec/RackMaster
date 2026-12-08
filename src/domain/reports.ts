import type { InventoryRow } from './inventory'
import type { HardwareLookup } from './rackLogic'
import { computePower, deviceName, heatBtuH, occupiesUnits } from './rackLogic'
import type { Rack } from './types'
import { CATEGORY_LABELS, INVENTORY_STATUS_LABELS } from './types'

export type Cell = string | number | null | undefined

export interface Report {
  title: string
  columns: string[]
  /** Spalten-Indizes mit Zahlen (rechtsbündig) */
  numeric: number[]
  rows: Cell[][]
  footer?: Cell[]
}

const de2 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2, useGrouping: false })

/** Formel-Injektion in Tabellenkalkulationen verhindern (z. B. "=HYPERLINK(...)"). */
function neutralize(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
}

function csvCell(v: Cell): string {
  if (v === null || v === undefined) return ''
  const text = typeof v === 'number' ? (Number.isFinite(v) ? de2.format(v) : '') : neutralize(v)
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** CSV im Format für deutsches Excel: Semikolon, Dezimalkomma, UTF-8 mit BOM. */
export function toCsv(report: Report): string {
  const lines = [report.columns, ...report.rows, ...(report.footer ? [report.footer] : [])].map((r) =>
    r.map(csvCell).join(';'),
  )
  return `﻿${lines.join('\r\n')}\r\n`
}

export function bomReport(rack: Rack, lookup: HardwareLookup): Report {
  const groups = new Map<string, number>()
  for (const d of rack.devices) groups.set(d.hardwareId, (groups.get(d.hardwareId) ?? 0) + 1)
  const rows: Cell[][] = []
  let total = 0
  let count = 0
  for (const [id, n] of groups) {
    const hw = lookup(id)
    const unit = hw?.priceEur
    const sum = unit != null ? unit * n : undefined
    total += sum ?? 0
    count += n
    rows.push([
      hw?.manufacturer ?? '?',
      hw?.model ?? 'Gelöschte Komponente',
      hw ? CATEGORY_LABELS[hw.category] : '',
      hw ? (occupiesUnits(hw) ? hw.heightU : 0) : '',
      n,
      unit,
      sum,
    ])
  }
  rows.sort((a, b) => String(a[2]).localeCompare(String(b[2]), 'de') || String(a[0]).localeCompare(String(b[0]), 'de'))
  return {
    title: `Stückliste – ${rack.name}`,
    columns: ['Hersteller', 'Modell', 'Kategorie', 'HE', 'Anzahl', 'Einzelpreis €', 'Summe €'],
    numeric: [3, 4, 5, 6],
    rows,
    footer: ['Summe', '', '', '', count, '', total],
  }
}

export function elevationReport(rack: Rack, lookup: HardwareLookup): Report {
  const byTop = new Map<number, Cell[]>()
  for (const d of rack.devices) {
    const hw = lookup(d.hardwareId)
    if (!hw || !occupiesUnits(hw)) continue
    const top = d.positionU + hw.heightU - 1
    byTop.set(top, [
      hw.heightU > 1 ? `U${top}–U${d.positionU}` : `U${d.positionU}`,
      deviceName(d, hw),
      `${hw.manufacturer} ${hw.model}`,
      hw.heightU,
      hw.powerW,
      hw.weightKg,
    ])
  }
  const rows: Cell[][] = []
  for (let u = rack.config.heightU; u >= 1; ) {
    const row = byTop.get(u)
    if (row) {
      rows.push(row)
      u -= Number(row[3])
    } else {
      // zusammenhängende freie Bereiche zusammenfassen
      let low = u
      while (low - 1 >= 1 && !byTop.has(low - 1) && !coveredBy(byTop, low - 1)) low--
      rows.push([low === u ? `U${u}` : `U${u}–U${low}`, 'frei', '', u - low + 1, '', ''])
      u = low - 1
    }
  }
  return {
    title: `Belegungsplan – ${rack.name} (${rack.config.heightU}U)`,
    columns: ['Position', 'Bezeichnung', 'Gerät', 'HE', 'Leistung W', 'Gewicht kg'],
    numeric: [3, 4, 5],
    rows,
  }
}

function coveredBy(byTop: Map<number, Cell[]>, u: number): boolean {
  for (const [top, row] of byTop) if (u <= top && u > top - Number(row[3])) return true
  return false
}

export function powerReport(rack: Rack, lookup: HardwareLookup): Report {
  const s = computePower(rack, lookup)
  const rows: Cell[][] = rack.devices
    .map((d) => ({ d, hw: lookup(d.hardwareId) }))
    .filter((x) => x.hw)
    .sort((a, b) => b.hw!.powerW - a.hw!.powerW)
    .map(({ d, hw }) => [deviceName(d, hw), `U${d.positionU}`, hw!.powerW, heatBtuH(hw!), s.totalW ? (hw!.powerW / s.totalW) * 100 : 0])
  return {
    title: `Stromübersicht – ${rack.name}`,
    columns: ['Gerät', 'Position', 'Leistung W', 'Wärme BTU/h', 'Anteil %'],
    numeric: [2, 3, 4],
    rows,
    footer: [`Summe (Kapazität ${s.capacityW} W, Reserve ${s.reserveW} W)`, '', s.totalW, rows.reduce((a, r) => a + Number(r[3]), 0), 100],
  }
}

export function inventoryReport(rows: InventoryRow[]): Report {
  return {
    title: 'Inventarliste',
    columns: ['Schrank', 'Position', 'Bezeichnung', 'Hersteller', 'Modell', 'Status', 'Seriennummer', 'Inventarnummer', 'Kaufdatum', 'Garantie bis', 'Preis €', 'Lieferant'],
    numeric: [10],
    rows: rows.map((r) => {
      const inv = r.device.inventory ?? {}
      return [
        r.rack.name,
        `U${r.device.positionU}`,
        r.name,
        r.hw?.manufacturer,
        r.hw?.model,
        INVENTORY_STATUS_LABELS[r.status],
        inv.serialNumber,
        inv.assetTag,
        inv.purchaseDate,
        inv.warrantyUntil,
        r.priceEur,
        inv.supplier,
      ]
    }),
  }
}
