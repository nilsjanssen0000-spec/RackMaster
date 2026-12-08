const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

export const fmtInt = (n: number) => (Number.isFinite(n) ? nf0.format(n) : '∞')
export const fmt1 = (n: number) => (Number.isFinite(n) ? nf1.format(n) : '∞')
export const fmtEur = (n: number) => eur.format(n)
export const fmtW = (n: number) => `${fmtInt(n)} W`
