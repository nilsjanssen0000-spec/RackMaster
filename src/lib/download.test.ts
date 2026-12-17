import { describe, expect, it } from 'vitest'
import { fileSlug } from './download'

describe('fileSlug', () => {
  it('schreibt Umlaute aus', () => {
    expect(fileSlug('Stückliste: Demo-Serverraum A-01')).toBe('stueckliste-demo-serverraum-a-01')
    expect(fileSlug('Größe Maß')).toBe('groesse-mass')
  })
  it('entfernt Akzente und Sonderzeichen', () => {
    expect(fileSlug('Café / Büro #2')).toBe('cafe-buero-2')
  })
  it('nutzt den Ersatznamen bei leerem Ergebnis', () => {
    expect(fileSlug('***', 'bericht')).toBe('bericht')
  })
})
