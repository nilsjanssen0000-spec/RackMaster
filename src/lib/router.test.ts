import { describe, expect, it } from 'vitest'
import { isChunkLoadError } from './errors'
import { VIEW_IDS, parseHash } from './router'

describe('parseHash', () => {
  it('leerer Hash öffnet das Dashboard', () => {
    expect(parseHash('')).toBe('dashboard')
    expect(parseHash('#/')).toBe('dashboard')
  })
  it('kennt alle Module', () => {
    for (const v of VIEW_IDS) expect(parseHash(`#/${v}`)).toBe(v)
  })
  it('unbekannte Adressen führen zur 404-Seite', () => {
    expect(parseHash('#/gibtsnicht')).toBe('not-found')
    expect(parseHash('#/designer/extra')).toBe('not-found')
  })
})

describe('isChunkLoadError', () => {
  it('erkennt fehlende Code-Teile nach einem Update', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: x.js'))).toBe(true)
    expect(isChunkLoadError(new Error('x is undefined'))).toBe(false)
  })
})
