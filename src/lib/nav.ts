import type { ViewId } from './router'

export type NavGroup = 'Planung' | 'Infrastruktur' | 'Betrieb' | 'System'

export const NAV: { id: ViewId; label: string; hint: string; ready: boolean; group: NavGroup }[] = [
  { id: 'dashboard', label: 'Dashboard', hint: 'Übersicht aller Serverschränke', ready: true, group: 'Planung' },
  { id: 'designer', label: 'Studio', hint: '3D-Serverschrank konfigurieren', ready: true, group: 'Planung' },
  { id: 'rack-library', label: 'Rack Library', hint: 'Vorlagen und Rackmodelle', ready: true, group: 'Planung' },
  { id: 'hardware', label: 'Hardware Library', hint: 'Geräte und Komponenten', ready: true, group: 'Planung' },
  { id: 'network', label: 'Network Planner', hint: 'Netzwerkplanung', ready: true, group: 'Infrastruktur' },
  { id: 'power', label: 'Power Manager', hint: 'Stromversorgung berechnen', ready: true, group: 'Infrastruktur' },
  { id: 'cooling', label: 'Cooling Manager', hint: 'Temperatur und Luftstrom', ready: true, group: 'Infrastruktur' },
  { id: 'cables', label: 'Cable Manager', hint: 'Kabelverbindungen planen', ready: true, group: 'Infrastruktur' },
  { id: 'inventory', label: 'Inventory', hint: 'Hardwareinventar', ready: true, group: 'Betrieb' },
  { id: 'monitoring', label: 'Monitoring', hint: 'Messwerte und Alarme', ready: true, group: 'Betrieb' },
  { id: 'docs', label: 'Documentation', hint: 'Technische Dokumentation', ready: true, group: 'Betrieb' },
  { id: 'reports', label: 'Reports', hint: 'Berichte und Exporte', ready: true, group: 'Betrieb' },
  { id: 'settings', label: 'Settings', hint: 'Einstellungen und Benutzer', ready: true, group: 'System' },
]

/** Gruppen in der Navigation; System (Settings) steht unten über dem Benutzer */
export const NAV_GROUPS: NavGroup[] = ['Planung', 'Infrastruktur', 'Betrieb']
