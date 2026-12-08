import type { PowerConfig, RackConfig } from '../domain/types'

export const DEFAULT_POWER: PowerConfig = {
  voltage: 230,
  ampsPerFeed: 16,
  feeds: 2,
  redundant: true,
  upsCapacityW: 0,
  warnThresholdPct: 80,
}

export const DEFAULT_RACK_CONFIG: RackConfig = {
  heightU: 42,
  widthMm: 600,
  depthMm: 1000,
  mounting: 'floor',
  frontDoor: 'perforated',
  rearDoor: 'perforated',
  sideWallLeft: true,
  sideWallRight: true,
  base: 'feet',
  frontRailOffsetMm: 100,
  railSpacingMm: 745,
  baseHeightMm: 60,
  maxLoadKg: 1000,
}

export interface RackTemplate {
  id: string
  name: string
  description: string
  config: RackConfig
}

export const RACK_TEMPLATES: RackTemplate[] = [
  {
    id: 'wall-12u',
    name: 'Wandverteiler 12U',
    description: 'Kleiner Netzwerkschrank für Büro und Etage, Glastür, Wandmontage.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 12, widthMm: 600, depthMm: 600, mounting: 'wall', frontDoor: 'glass', rearDoor: 'none', railSpacingMm: 380, frontRailOffsetMm: 60, baseHeightMm: 0, maxLoadKg: 60 },
  },
  {
    id: 'net-24u',
    name: 'Netzwerkschrank 24U',
    description: 'Freistehend, 800 mm breit für seitliche Kabelführung.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 24, widthMm: 800, depthMm: 800, frontDoor: 'glass', rearDoor: 'perforated', railSpacingMm: 560, base: 'castors', baseHeightMm: 80, maxLoadKg: 600 },
  },
  {
    id: 'server-42u',
    name: 'Serverschrank 42U',
    description: 'Standard-Serverschrank 600 × 1000 mm, perforierte Türen vorn und hinten.',
    config: { ...DEFAULT_RACK_CONFIG },
  },
  {
    id: 'server-47u-xl',
    name: 'Serverschrank 47U XL',
    description: '800 × 1200 mm für tiefe Server und viel Verkabelung.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 47, widthMm: 800, depthMm: 1200, railSpacingMm: 900, base: 'plinth', baseHeightMm: 100, maxLoadKg: 1500 },
  },
  {
    id: 'open-27u',
    name: 'Open Frame 27U',
    description: 'Offene Bauweise ohne Türen und Seitenwände, für Labor und Technikraum.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 27, widthMm: 600, depthMm: 800, frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, railSpacingMm: 600, maxLoadKg: 500 },
  },
]
