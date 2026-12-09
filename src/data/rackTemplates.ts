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
  // --- Herstellerschränke (Erweiterung Dezember 2026, Planungs-Richtwerte) ---
  {
    id: 'deskpi-t0-4u',
    name: 'DeskPi RackMate T0 4U (10")',
    description: '10"-Mini-Rack für den Schreibtisch, offen, ca. 200 mm tief. Für Raspberry Pi, Mini-PC und kleine Switches.',
    config: { ...DEFAULT_RACK_CONFIG, mountInch: 10, heightU: 4, widthMm: 280, depthMm: 200, frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, base: 'feet', baseHeightMm: 10, frontRailOffsetMm: 15, railSpacingMm: 160, maxLoadKg: 10 },
  },
  {
    id: 'deskpi-t1-8u',
    name: 'DeskPi RackMate T1 8U (10")',
    description: '10"-Mini-Rack, 8 HE, offen, ca. 200 mm tief. Aluminiumrahmen.',
    config: { ...DEFAULT_RACK_CONFIG, mountInch: 10, heightU: 8, widthMm: 280, depthMm: 200, frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, base: 'feet', baseHeightMm: 10, frontRailOffsetMm: 15, railSpacingMm: 160, maxLoadKg: 20 },
  },
  {
    id: 'deskpi-t2-12u',
    name: 'DeskPi RackMate T2 12U (10")',
    description: '10"-Mini-Rack, 12 HE, ca. 260 mm tief, Seitenteile geschlossen.',
    config: { ...DEFAULT_RACK_CONFIG, mountInch: 10, heightU: 12, widthMm: 280, depthMm: 260, frontDoor: 'none', rearDoor: 'none', sideWallLeft: true, sideWallRight: true, base: 'feet', baseHeightMm: 10, frontRailOffsetMm: 15, railSpacingMm: 220, maxLoadKg: 25 },
  },
  {
    id: 'geeekpi-12u-10in',
    name: 'GeeekPi 10" Netzwerkschrank 12U',
    description: '10"-Schrank aus Aluminium mit Acryl-Fronttür, 12 HE.',
    config: { ...DEFAULT_RACK_CONFIG, mountInch: 10, heightU: 12, widthMm: 280, depthMm: 260, frontDoor: 'glass', rearDoor: 'none', base: 'feet', baseHeightMm: 10, frontRailOffsetMm: 25, railSpacingMm: 200, maxLoadKg: 25 },
  },
  {
    id: 'tecmojo-10in-6u',
    name: 'Tecmojo 10" Wandschrank 6U',
    description: '10"-Wandschrank mit Glastür, 330 mm tief.',
    config: { ...DEFAULT_RACK_CONFIG, mountInch: 10, heightU: 6, widthMm: 310, depthMm: 330, mounting: 'wall', frontDoor: 'glass', rearDoor: 'none', baseHeightMm: 0, frontRailOffsetMm: 30, railSpacingMm: 250, maxLoadKg: 20 },
  },
  {
    id: 'tecmojo-10in-12u',
    name: 'Tecmojo 10" Wandschrank 12U',
    description: '10"-Wandschrank mit Glastür, 330 mm tief.',
    config: { ...DEFAULT_RACK_CONFIG, mountInch: 10, heightU: 12, widthMm: 310, depthMm: 330, mounting: 'wall', frontDoor: 'glass', rearDoor: 'none', baseHeightMm: 0, frontRailOffsetMm: 30, railSpacingMm: 250, maxLoadKg: 30 },
  },
  {
    id: 'tecmojo-19-6u-wall',
    name: 'Tecmojo 19" Wandschrank 6U',
    description: 'Wandschrank mit Glastür, ca. 550 × 350 mm.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 6, widthMm: 550, depthMm: 350, mounting: 'wall', frontDoor: 'glass', rearDoor: 'none', baseHeightMm: 0, frontRailOffsetMm: 40, railSpacingMm: 250, maxLoadKg: 30 },
  },
  {
    id: 'tecmojo-19-12u-open',
    name: 'Tecmojo 19" Wandrahmen 12U, offen',
    description: 'Offener Wandrahmen ohne Türen, 450 mm Montagetiefe.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 12, widthMm: 550, depthMm: 450, mounting: 'wall', frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, baseHeightMm: 0, frontRailOffsetMm: 20, railSpacingMm: 380, maxLoadKg: 45 },
  },
  {
    id: 'tecmojo-19-16u-open',
    name: 'Tecmojo 19" Open Frame 16U',
    description: 'Offenes 4-Säulen-Gestell, freistehend.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 16, widthMm: 600, depthMm: 600, frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, base: 'feet', baseHeightMm: 30, frontRailOffsetMm: 30, railSpacingMm: 500, maxLoadKg: 250 },
  },
  {
    id: 'infitronic-inws1109',
    name: 'INFITRONIC INWS1109 Wandschrank 9U',
    description: '9 HE, 600 × 450 mm, Glastür, Traglast 60 kg.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 9, widthMm: 600, depthMm: 450, mounting: 'wall', frontDoor: 'glass', rearDoor: 'none', baseHeightMm: 0, frontRailOffsetMm: 25, railSpacingMm: 350, maxLoadKg: 60 },
  },
  {
    id: 'infitronic-inws1112',
    name: 'INFITRONIC INWS1112 Wandschrank 12U',
    description: '12 HE, 600 × 450 mm, Glastür, Traglast 60 kg.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 12, widthMm: 600, depthMm: 450, mounting: 'wall', frontDoor: 'glass', rearDoor: 'none', baseHeightMm: 0, frontRailOffsetMm: 25, railSpacingMm: 350, maxLoadKg: 60 },
  },
  {
    id: 'infitronic-indr12',
    name: 'INFITRONIC INDR12STL Desktop-Rack 12U',
    description: 'Offenes Tischrack, 12 HE, Traglast 30 kg.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 12, widthMm: 550, depthMm: 450, frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, base: 'feet', baseHeightMm: 10, frontRailOffsetMm: 20, railSpacingMm: 380, maxLoadKg: 30 },
  },
  {
    id: 'infitronic-innws32v',
    name: 'INFITRONIC INNWS32V Open Rack 32U',
    description: 'Offenes 4-Säulen-Rack auf Rollen, Tiefe 600–800 mm verstellbar, Traglast 400 kg.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 32, widthMm: 600, depthMm: 800, frontDoor: 'none', rearDoor: 'none', sideWallLeft: false, sideWallRight: false, base: 'castors', baseHeightMm: 80, frontRailOffsetMm: 40, railSpacingMm: 700, maxLoadKg: 400 },
  },
  {
    id: 'schroff-varistar-42u',
    name: 'nVent Schroff Varistar 42U',
    description: 'Serverschrank 2000 × 600 × 800 mm, perforierte Türen.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 42, widthMm: 600, depthMm: 800, frontRailOffsetMm: 80, railSpacingMm: 600, base: 'feet', baseHeightMm: 50, maxLoadKg: 1000 },
  },
  {
    id: 'schroff-varistar-cp-42u',
    name: 'nVent Schroff Varistar CP 42U XL',
    description: 'Serverschrank 800 × 1200 mm für tiefe Server und Kabelführung.',
    config: { ...DEFAULT_RACK_CONFIG, heightU: 42, widthMm: 800, depthMm: 1200, frontRailOffsetMm: 120, railSpacingMm: 900, base: 'plinth', baseHeightMm: 100, maxLoadKg: 1500 },
  },
]
