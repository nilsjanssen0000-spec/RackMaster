import type { ViewId } from './router'

export type NavGroup = 'Planung' | 'Infrastruktur' | 'Betrieb' | 'System'

export const NAV: { id: ViewId; label: string; hint: string; group: NavGroup }[] = [
  { id: 'dashboard', label: 'Dashboard', hint: 'Übersicht aller Serverschränke', group: 'Planung' },
  { id: 'designer', label: 'Studio', hint: '3D-Serverschrank konfigurieren', group: 'Planung' },
  { id: 'rack-library', label: 'Rack Library', hint: 'Vorlagen und Rackmodelle', group: 'Planung' },
  { id: 'hardware', label: 'Hardware Library', hint: 'Geräte und Komponenten', group: 'Planung' },
  { id: 'network', label: 'Network Planner', hint: 'Netzwerkplanung', group: 'Infrastruktur' },
  { id: 'power', label: 'Power Manager', hint: 'Stromversorgung berechnen', group: 'Infrastruktur' },
  { id: 'cooling', label: 'Cooling Manager', hint: 'Temperatur und Luftstrom', group: 'Infrastruktur' },
  { id: 'cables', label: 'Cable Manager', hint: 'Kabelverbindungen planen', group: 'Infrastruktur' },
  { id: 'inventory', label: 'Inventory', hint: 'Hardwareinventar', group: 'Betrieb' },
  { id: 'monitoring', label: 'Monitoring', hint: 'Messwerte und Alarme', group: 'Betrieb' },
  { id: 'docs', label: 'Documentation', hint: 'Technische Dokumentation', group: 'Betrieb' },
  { id: 'reports', label: 'Reports', hint: 'Berichte und Exporte', group: 'Betrieb' },
  { id: 'settings', label: 'Settings', hint: 'Einstellungen und Benutzer', group: 'System' },
]

/** Gruppen in der Navigation; System (Settings) steht unten über dem Benutzer */
export const NAV_GROUPS: NavGroup[] = ['Planung', 'Infrastruktur', 'Betrieb']
