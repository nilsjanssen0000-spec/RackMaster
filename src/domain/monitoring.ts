import { ALLOWABLE_MAX_C, RECOMMENDED_MAX_C } from './cooling'
import type { Reading } from './types'

export type Metric = 'inletC' | 'outletC' | 'humidityPct' | 'powerW'
export type Level = 'ok' | 'warn' | 'critical'

export const METRICS: { id: Metric; label: string; unit: string; csv: string[] }[] = [
  { id: 'inletC', label: 'Zuluft', unit: '°C', csv: ['zuluft', 'inlet', 'ansaug'] },
  { id: 'outletC', label: 'Abluft', unit: '°C', csv: ['abluft', 'outlet', 'exhaust'] },
  { id: 'humidityPct', label: 'Luftfeuchte', unit: '%', csv: ['feuchte', 'humidity', 'rh'] },
  { id: 'powerW', label: 'Leistung', unit: 'W', csv: ['leistung', 'power', 'watt'] },
]

/** Höchstzahl gespeicherter Messwerte je Schrank (älteste fallen weg) */
export const MAX_READINGS = 5000

export interface Limits {
  warn: { min?: number; max?: number }
  critical: { min?: number; max?: number }
}

/**
 * Grenzwerte je Messgröße. Temperatur nach ASHRAE A1 (empfohlen ≤ 27 °C, zulässig ≤ 32 °C),
 * Feuchte nach ASHRAE A1 (empfohlen ca. 20–60 %, zulässig 8–80 %), Leistung relativ zur Planungskapazität.
 */
export function limitsFor(metric: Metric, capacityW: number, warnPct = 80): Limits | null {
  switch (metric) {
    case 'inletC': return { warn: { min: 18, max: RECOMMENDED_MAX_C }, critical: { min: 15, max: ALLOWABLE_MAX_C } }
    case 'humidityPct': return { warn: { min: 20, max: 60 }, critical: { min: 8, max: 80 } }
    case 'powerW': return capacityW > 0 ? { warn: { max: (capacityW * warnPct) / 100 }, critical: { max: capacityW } } : null
    case 'outletC': return null
  }
}

export function levelFor(value: number, limits: Limits | null): Level {
  if (!limits) return 'ok'
  const out = (l: { min?: number; max?: number }) => (l.min !== undefined && value < l.min) || (l.max !== undefined && value > l.max)
  if (out(limits.critical)) return 'critical'
  if (out(limits.warn)) return 'warn'
  return 'ok'
}

export interface Alert {
  at: string
  metric: Metric
  value: number
  level: Exclude<Level, 'ok'>
  message: string
}

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

/** Alle Grenzwertverletzungen, neueste zuerst */
export function alertsFor(readings: Reading[], capacityW: number, warnPct = 80): Alert[] {
  const out: Alert[] = []
  for (const r of readings) {
    for (const m of METRICS) {
      const v = r[m.id]
      if (v === undefined) continue
      const limits = limitsFor(m.id, capacityW, warnPct)
      const level = levelFor(v, limits)
      if (level === 'ok' || !limits) continue
      const l = limits[level]
      const dir = l.max !== undefined && v > l.max ? `über ${nf.format(l.max)} ${m.unit}` : `unter ${nf.format(l.min ?? 0)} ${m.unit}`
      out.push({ at: r.at, metric: m.id, value: v, level, message: `${m.label} ${nf.format(v)} ${m.unit} (${dir})` })
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}

export function latest(readings: Reading[], metric: Metric): Reading | undefined {
  let best: Reading | undefined
  for (const r of readings) if (r[metric] !== undefined && (!best || r.at > best.at)) best = r
  return best
}

export function seriesStats(readings: Reading[], metric: Metric) {
  const vals = readings.map((r) => r[metric]).filter((v): v is number => v !== undefined)
  if (!vals.length) return null
  return { min: Math.min(...vals), max: Math.max(...vals), avg: vals.reduce((a, b) => a + b, 0) / vals.length, count: vals.length }
}

/** Gesamtstatus eines Schranks aus den jeweils neuesten Werten */
export function rackLevel(readings: Reading[], capacityW: number, warnPct = 80): Level | null {
  const rank: Record<Level, number> = { ok: 0, warn: 1, critical: 2 }
  let level: Level | null = null
  for (const m of METRICS) {
    const r = latest(readings, m.id)
    if (!r) continue
    const l = levelFor(r[m.id]!, limitsFor(m.id, capacityW, warnPct))
    if (level === null || rank[l] > rank[level]) level = l
  }
  return level
}

/** Fügt Messwerte hinzu, sortiert nach Zeit, ersetzt gleiche Zeitpunkte und begrenzt die Menge */
export function mergeReadings(existing: Reading[], added: Reading[]): Reading[] {
  const byAt = new Map(existing.map((r) => [r.at, r]))
  for (const r of added) byAt.set(r.at, { ...byAt.get(r.at), ...r, id: byAt.get(r.at)?.id ?? r.id })
  return [...byAt.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_READINGS)
}

export function validateReading(r: Omit<Reading, 'id'>): string | null {
  if (Number.isNaN(Date.parse(r.at))) return 'Zeitpunkt ist ungültig.'
  if (METRICS.every((m) => r[m.id] === undefined)) return 'Mindestens einen Messwert eingeben.'
  const bad = (v: number | undefined, min: number, max: number) => v !== undefined && (!Number.isFinite(v) || v < min || v > max)
  if (bad(r.inletC, -20, 80) || bad(r.outletC, -20, 100)) return 'Temperatur muss zwischen −20 und 100 °C liegen.'
  if (bad(r.humidityPct, 0, 100)) return 'Luftfeuchte muss zwischen 0 und 100 % liegen.'
  if (bad(r.powerW, 0, 1_000_000)) return 'Leistung muss zwischen 0 und 1.000.000 W liegen.'
  return null
}

const num = (s: string): number | undefined => {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return undefined
  // Deutsches Format: 1.234,5 → 1234.5 und 3.250 → 3250; englisches 1234.5 bleibt
  const thousands = /^-?\d{1,3}(\.\d{3})+$/.test(t)
  const norm = t.includes(',') || thousands ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(norm)
  return Number.isFinite(n) ? n : Number.NaN
}

/** Zeitangabe aus CSV: ISO (2026-12-08T10:00 / 2026-12-08 10:00) oder deutsch (08.12.2026 10:00) */
export function parseTime(s: string): string | null {
  const t = s.trim()
  const de = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/)
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/)
  let parts: number[] | null = null
  if (de) parts = [Number(de[3]), Number(de[2]), Number(de[1]), Number(de[4] ?? 0), Number(de[5] ?? 0), Number(de[6] ?? 0)]
  else if (iso) parts = [Number(iso[1]), Number(iso[2]), Number(iso[3]), Number(iso[4] ?? 0), Number(iso[5] ?? 0), Number(iso[6] ?? 0)]
  if (!parts) return null
  const [y, mo, d, h, mi, se] = parts
  const date = new Date(y, mo - 1, d, h, mi, se)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d || h > 23 || mi > 59 || se > 59) return null
  return date.toISOString()
}

export interface CsvImport {
  readings: Omit<Reading, 'id'>[]
  errors: string[]
}

/** Liest Messwerte aus CSV (Semikolon, Komma oder Tab). Erste Zeile: Spaltenköpfe mit Zeit und mindestens einer Messgröße. */
export function parseReadingsCsv(text: string): CsvImport {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { readings: [], errors: ['Die Datei enthält keine Messwerte.'] }
  const sep = [';', '\t', ','].find((s) => lines[0].includes(s)) ?? ';'
  const head = lines[0].split(sep).map((h) => h.trim().toLowerCase())
  const timeCol = head.findIndex((h) => /zeit|time|datum|date/.test(h))
  if (timeCol < 0) return { readings: [], errors: ['Spalte „Zeit“ fehlt in der ersten Zeile.'] }
  const cols = METRICS.map((m) => ({ id: m.id, idx: head.findIndex((h) => m.csv.some((k) => h.includes(k))) })).filter((c) => c.idx >= 0)
  if (!cols.length) return { readings: [], errors: ['Keine bekannte Messgröße gefunden (Zuluft, Abluft, Feuchte, Leistung).'] }
  const readings: Omit<Reading, 'id'>[] = []
  const errors: string[] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(sep)
    const at = parseTime(cells[timeCol] ?? '')
    if (!at) { errors.push(`Zeile ${i + 1}: Zeit „${cells[timeCol] ?? ''}“ nicht erkannt.`); continue }
    const r: Omit<Reading, 'id'> = { at }
    let bad = false
    for (const c of cols) {
      const v = num(cells[c.idx] ?? '')
      if (Number.isNaN(v)) bad = true
      else if (v !== undefined) r[c.id] = v
    }
    const problem = bad ? 'keine gültige Zahl.' : validateReading(r)
    if (problem) { errors.push(`Zeile ${i + 1}: ${problem}`); continue }
    readings.push(r)
  }
  return { readings, errors }
}
