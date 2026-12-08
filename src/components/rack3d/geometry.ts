import { cabinetHeightMm } from '../../domain/rackLogic'
import type { Rack } from '../../domain/types'

export const mm = (v: number) => v / 1000

export function rackDimensions(rack: Rack) {
  const c = rack.config
  const W = mm(c.widthMm)
  const D = mm(c.depthMm)
  const H = mm(cabinetHeightMm(c))
  const lift = c.mounting === 'wall' ? 1.0 : mm(c.baseHeightMm)
  return { W, D, H, lift }
}
