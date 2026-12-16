import type { Category, HardwareModel } from './types'

export function filterHardware(all: HardwareModel[], query: string, category: Category | 'all') {
  const q = query.trim().toLowerCase()
  return all.filter(
    (m) =>
      (category === 'all' || m.category === category) &&
      (!q || `${m.manufacturer} ${m.model} ${m.type} ${m.specs ?? ''}`.toLowerCase().includes(q)),
  )
}
