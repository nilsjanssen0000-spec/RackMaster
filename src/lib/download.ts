/** Dateiname aus einem Titel: Umlaute ausgeschrieben, nur a–z, 0–9 und Bindestriche. */
export function fileSlug(s: string, fallback = 'export'): string {
  const map: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
  return (
    s
      .toLowerCase()
      .replace(/[äöüß]/g, (c) => map[c])
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  )
}

/** Datei im Browser bzw. in der App speichern (Download). */
export function downloadFile(name: string, content: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Manche Browser lesen die Adresse erst nach dem Klick: verzögert freigeben
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
