import { describe, expect, it } from 'vitest'
import { alertsFor, levelFor, limitsFor, mergeReadings, parseReadingsCsv, parseTime, rackLevel, validateReading } from './monitoring'
import type { Reading } from './types'

const r = (at: string, v: Partial<Reading>): Reading => ({ id: at, at, ...v })

describe('Grenzwerte', () => {
  it('bewertet Zuluft nach ASHRAE A1', () => {
    const l = limitsFor('inletC', 0)
    expect(levelFor(22, l)).toBe('ok')
    expect(levelFor(28, l)).toBe('warn')
    expect(levelFor(33, l)).toBe('critical')
    expect(levelFor(14, l)).toBe('critical')
  })

  it('bewertet Leistung relativ zur Kapazität', () => {
    const l = limitsFor('powerW', 5000, 80)
    expect(levelFor(3900, l)).toBe('ok')
    expect(levelFor(4100, l)).toBe('warn')
    expect(levelFor(5100, l)).toBe('critical')
    expect(limitsFor('powerW', 0)).toBeNull()
  })

  it('meldet Alarme, neueste zuerst, und ermittelt den Status aus den neuesten Werten', () => {
    const rs = [r('2026-12-01T10:00:00.000Z', { inletC: 29 }), r('2026-12-02T10:00:00.000Z', { inletC: 22, humidityPct: 85 })]
    const a = alertsFor(rs, 0)
    expect(a.map((x) => [x.metric, x.level])).toEqual([['humidityPct', 'critical'], ['inletC', 'warn']])
    expect(a[0].message).toContain('über 80 %')
    expect(rackLevel(rs, 0)).toBe('critical')
    expect(rackLevel([], 0)).toBeNull()
  })
})

describe('Messwerte', () => {
  it('führt Messwerte zusammen und ersetzt gleiche Zeitpunkte', () => {
    const m = mergeReadings([r('b', { inletC: 20 }), r('a', { inletC: 19 })], [{ id: 'x', at: 'b', powerW: 100 }])
    expect(m.map((x) => x.at)).toEqual(['a', 'b'])
    expect(m[1]).toEqual({ id: 'b', at: 'b', inletC: 20, powerW: 100 })
  })

  it('prüft Eingaben', () => {
    expect(validateReading({ at: '2026-12-01T10:00' })).toMatch(/Mindestens/)
    expect(validateReading({ at: 'x', inletC: 20 })).toMatch(/Zeitpunkt/)
    expect(validateReading({ at: '2026-12-01T10:00', humidityPct: 120 })).toMatch(/Luftfeuchte/)
    expect(validateReading({ at: '2026-12-01T10:00', inletC: 21.5 })).toBeNull()
  })

  it('erkennt deutsche und ISO-Zeitangaben', () => {
    expect(parseTime('08.12.2026 14:30')).toBe(new Date(2026, 11, 8, 14, 30).toISOString())
    expect(parseTime('2026-12-08 14:30')).toBe(new Date(2026, 11, 8, 14, 30).toISOString())
    expect(parseTime('31.02.2026')).toBeNull()
  })

  it('importiert CSV mit Dezimalkomma und meldet fehlerhafte Zeilen', () => {
    const csv = '﻿Zeit;Zuluft °C;Feuchte %;Leistung W\r\n08.12.2026 10:00;22,5;45;3.250\r\n08.12.2026 11:00;abc;45;\r\nkaputt;1;2;3\r\n08.12.2026 12:00;23;;\r\n'
    const res = parseReadingsCsv(csv)
    expect(res.readings).toHaveLength(2)
    expect(res.readings[0]).toMatchObject({ inletC: 22.5, humidityPct: 45, powerW: 3250 })
    expect(res.readings[1]).toEqual({ at: new Date(2026, 11, 8, 12).toISOString(), inletC: 23 })
    expect(res.errors).toHaveLength(2)
    expect(parseReadingsCsv('a;b\n1;2').errors[0]).toMatch(/Zeit/)
  })
})
