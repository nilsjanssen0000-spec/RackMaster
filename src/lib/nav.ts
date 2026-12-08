import type { ViewId } from './router'

export const NAV: { id: ViewId; label: string; hint: string; ready: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', hint: 'Übersicht aller Serverschränke', ready: true },
  { id: 'designer', label: 'Rack Designer', hint: '3D-Serverschrank konfigurieren', ready: true },
  { id: 'rack-library', label: 'Rack Library', hint: 'Vorlagen und Rackmodelle', ready: true },
  { id: 'hardware', label: 'Hardware Library', hint: 'Geräte und Komponenten', ready: true },
  { id: 'network', label: 'Network Planner', hint: 'Netzwerkplanung', ready: false },
  { id: 'power', label: 'Power Manager', hint: 'Stromversorgung berechnen', ready: true },
  { id: 'cooling', label: 'Cooling Manager', hint: 'Temperatur und Luftstrom', ready: false },
  { id: 'cables', label: 'Cable Manager', hint: 'Kabelverbindungen planen', ready: false },
  { id: 'inventory', label: 'Inventory', hint: 'Hardwareinventar', ready: false },
  { id: 'monitoring', label: 'Monitoring', hint: 'Live-Überwachung', ready: false },
  { id: 'docs', label: 'Documentation', hint: 'Technische Dokumentation', ready: false },
  { id: 'reports', label: 'Reports', hint: 'Berichte und Exporte', ready: false },
  { id: 'settings', label: 'Settings', hint: 'Einstellungen und Benutzer', ready: false },
]
