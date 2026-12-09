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

/** Maße der Einbauebene: 19" (Lochabstand 465,1 mm, Front 482,6 mm) oder 10" (236,5 mm, Front 254 mm) */
export interface MountGeo {
  /** Halber Abstand der Lochreihen */
  railX: number
  faceW: number
  bodyW: number
}
export function mountGeo(inch: 19 | 10): MountGeo {
  return inch === 10
    ? { railX: mm(236.5 / 2), faceW: mm(254), bodyW: mm(222) }
    : { railX: mm(465.1 / 2), faceW: mm(482.6), bodyW: mm(440) }
}
