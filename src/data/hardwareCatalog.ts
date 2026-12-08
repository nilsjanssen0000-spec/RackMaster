import type { HardwareModel } from '../domain/types'

/**
 * Beispielkatalog. Die technischen Werte sind gerundete Planungs-Richtwerte
 * (typische Konfiguration), keine verbindlichen Herstellerangaben.
 */
type Seed = Omit<HardwareModel, 'id' | 'widthMm' | 'color' | 'material' | 'connectors'> &
  Partial<Pick<HardwareModel, 'widthMm' | 'color' | 'material' | 'connectors'>>

const seed = (id: string, s: Seed): HardwareModel => ({
  id,
  widthMm: 482,
  color: '#2b2f36',
  material: 'Stahl',
  connectors: '',
  ...s,
})

export const HARDWARE_CATALOG: HardwareModel[] = [
  // Server
  seed('dell-r660', { manufacturer: 'Dell', model: 'PowerEdge R660', category: 'server', type: '1U Server', heightU: 1, depthMm: 823, weightKg: 18, powerW: 450, networkPorts: 4, connectors: '2× PSU C14, iDRAC, USB, VGA', mountType: 'rails', priceEur: 6500 }),
  seed('dell-r760', { manufacturer: 'Dell', model: 'PowerEdge R760', category: 'server', type: '2U Server', heightU: 2, depthMm: 772, weightKg: 28, powerW: 700, networkPorts: 4, connectors: '2× PSU C14, iDRAC, USB, VGA', mountType: 'rails', priceEur: 9800 }),
  seed('hpe-dl360-g11', { manufacturer: 'HPE', model: 'ProLiant DL360 Gen11', category: 'server', type: '1U Server', heightU: 1, depthMm: 750, weightKg: 16, powerW: 420, networkPorts: 4, connectors: '2× PSU C14, iLO, USB', mountType: 'rails', priceEur: 6200 }),
  seed('hpe-dl380-g11', { manufacturer: 'HPE', model: 'ProLiant DL380 Gen11', category: 'server', type: '2U Server', heightU: 2, depthMm: 730, weightKg: 26, powerW: 650, networkPorts: 4, connectors: '2× PSU C14, iLO, USB', mountType: 'rails', priceEur: 9200 }),
  seed('lenovo-sr650v3', { manufacturer: 'Lenovo', model: 'ThinkSystem SR650 V3', category: 'server', type: '2U Server', heightU: 2, depthMm: 765, weightKg: 27, powerW: 680, networkPorts: 4, connectors: '2× PSU C14, XCC, USB', mountType: 'rails', priceEur: 9000 }),
  seed('fujitsu-rx2540m7', { manufacturer: 'Fujitsu', model: 'PRIMERGY RX2540 M7', category: 'server', type: '2U Server', heightU: 2, depthMm: 770, weightKg: 26, powerW: 640, networkPorts: 4, connectors: '2× PSU C14, iRMC', mountType: 'rails', priceEur: 8700 }),
  seed('supermicro-4u', { manufacturer: 'Supermicro', model: 'SuperServer 4U GPU', category: 'server', type: '4U Server', heightU: 4, depthMm: 800, weightKg: 45, powerW: 2200, networkPorts: 2, connectors: '4× PSU C20, IPMI', mountType: 'rails', priceEur: 28000 }),
  // Netzwerk
  seed('cisco-c9300-48p', { manufacturer: 'Cisco', model: 'Catalyst 9300-48P', category: 'network', type: 'Switch', heightU: 1, depthMm: 445, weightKg: 8, powerW: 350, networkPorts: 52, connectors: '48× RJ45 PoE+, 4× SFP+, Konsole', mountType: 'ears', priceEur: 7500, color: '#3a3f47' }),
  seed('ubnt-usw-pro-48-poe', { manufacturer: 'Ubiquiti', model: 'USW-Pro-48-PoE', category: 'network', type: 'Switch', heightU: 1, depthMm: 400, weightKg: 6.5, powerW: 200, networkPorts: 52, connectors: '48× RJ45 PoE+, 4× SFP+', mountType: 'ears', priceEur: 1100, color: '#c9ccd1', material: 'Aluminium' }),
  seed('ubnt-udm-pro', { manufacturer: 'Ubiquiti', model: 'UniFi Dream Machine Pro', category: 'network', type: 'Firewall/Gateway', heightU: 1, depthMm: 285, weightKg: 4, powerW: 33, networkPorts: 10, connectors: '8× RJ45, 2× SFP+', mountType: 'ears', priceEur: 450, color: '#c9ccd1', material: 'Aluminium' }),
  seed('mikrotik-ccr2116', { manufacturer: 'MikroTik', model: 'CCR2116-12G-4S+', category: 'network', type: 'Router', heightU: 1, depthMm: 300, weightKg: 3.5, powerW: 60, networkPorts: 17, connectors: '13× RJ45, 4× SFP+', mountType: 'ears', priceEur: 1000 }),
  seed('tplink-tl-sg3428', { manufacturer: 'TP-Link', model: 'TL-SG3428', category: 'network', type: 'Switch', heightU: 1, depthMm: 220, weightKg: 3, powerW: 25, networkPorts: 28, connectors: '24× RJ45, 4× SFP', mountType: 'ears', priceEur: 250 }),
  seed('netgear-m4300-24x', { manufacturer: 'Netgear', model: 'M4300-24X', category: 'network', type: 'Switch', heightU: 1, depthMm: 300, weightKg: 4.5, powerW: 80, networkPorts: 24, connectors: '24× 10GBASE-T/SFP+', mountType: 'ears', priceEur: 3000 }),
  // Patchmanagement
  seed('patch-24-cat6a', { manufacturer: 'Generisch', model: 'Patchpanel 24× Cat6A', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 120, weightKg: 1.2, powerW: 0, networkPorts: 24, connectors: '24× RJ45 Keystone', mountType: 'ears', priceEur: 90 }),
  seed('patch-48-cat6a', { manufacturer: 'Generisch', model: 'Patchpanel 48× Cat6A', category: 'patch', type: 'Patchpanel', heightU: 2, depthMm: 120, weightKg: 2.2, powerW: 0, networkPorts: 48, connectors: '48× RJ45 Keystone', mountType: 'ears', priceEur: 160 }),
  seed('cable-mgr-1u', { manufacturer: 'Generisch', model: 'Kabelführung 1U mit Bürste', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 80, weightKg: 0.8, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 25 }),
  // Strom
  seed('apc-srt3000', { manufacturer: 'APC', model: 'Smart-UPS SRT 3000 RM', category: 'power', type: 'USV', heightU: 2, depthMm: 620, weightKg: 37, powerW: 120, networkPorts: 1, connectors: '8× C13, 2× C19, Netzwerkkarte', mountType: 'rails', priceEur: 2600 }),
  seed('eaton-5px3000', { manufacturer: 'Eaton', model: '5PX 3000 G2 Rack', category: 'power', type: 'USV', heightU: 2, depthMm: 640, weightKg: 32, powerW: 110, networkPorts: 1, connectors: '8× C13, 1× C19', mountType: 'rails', priceEur: 2200 }),
  seed('apc-pdu-1u', { manufacturer: 'APC', model: 'Basic Rack PDU 1U 16A', category: 'power', type: 'PDU', heightU: 1, depthMm: 120, weightKg: 1.5, powerW: 0, networkPorts: 0, connectors: '12× C13, Zuleitung C20', mountType: 'ears', priceEur: 180 }),
  seed('eaton-epdu-metered', { manufacturer: 'Eaton', model: 'ePDU Metered 1U', category: 'power', type: 'PDU', heightU: 1, depthMm: 160, weightKg: 2, powerW: 10, networkPorts: 1, connectors: '8× C13, 2× C19', mountType: 'ears', priceEur: 650 }),
  // Speicher
  seed('synology-rs3621xs', { manufacturer: 'Synology', model: 'RackStation RS3621xs+', category: 'storage', type: 'NAS', heightU: 2, depthMm: 724, weightKg: 15, powerW: 230, networkPorts: 4, connectors: '4× RJ45, 2× PCIe', mountType: 'rails', priceEur: 5000 }),
  seed('qnap-ts-h1887xu', { manufacturer: 'QNAP', model: 'TS-h1887XU-RP', category: 'storage', type: 'NAS', heightU: 2, depthMm: 555, weightKg: 16, powerW: 210, networkPorts: 4, connectors: '2× 10GbE, 2× 2.5GbE', mountType: 'rails', priceEur: 4000 }),
  seed('dell-me5024', { manufacturer: 'Dell', model: 'PowerVault ME5024', category: 'storage', type: 'SAN', heightU: 2, depthMm: 630, weightKg: 30, powerW: 450, networkPorts: 8, connectors: 'FC/iSCSI/SAS Controller', mountType: 'rails', priceEur: 14000 }),
  // Kühlung
  seed('fan-tray-1u', { manufacturer: 'Generisch', model: 'Lüftereinschub 1U, 4 Lüfter', category: 'cooling', type: 'Lüftermodul', heightU: 1, depthMm: 300, weightKg: 3, powerW: 40, networkPorts: 0, connectors: 'C14, Thermostat', mountType: 'ears', priceEur: 160 }),
  // Sicherheit
  seed('kvm-console-1u', { manufacturer: 'Generisch', model: 'KVM-Konsole 17" 8-Port', category: 'security', type: 'KVM-Konsole', heightU: 1, depthMm: 600, weightKg: 14, powerW: 30, networkPorts: 0, connectors: '8× KVM, VGA, USB', mountType: 'rails', priceEur: 1100 }),
  seed('apc-netbotz', { manufacturer: 'APC', model: 'NetBotz Rack Monitor 250', category: 'security', type: 'Sensor/Überwachung', heightU: 1, depthMm: 200, weightKg: 1.5, powerW: 15, networkPorts: 1, connectors: 'Sensorports, RJ45', mountType: 'ears', priceEur: 1400 }),
  // Zubehör
  seed('shelf-1u', { manufacturer: 'Generisch', model: 'Fachboden 1U, 550 mm', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 550, weightKg: 3, powerW: 0, networkPorts: 0, mountType: 'shelf', priceEur: 45 }),
  seed('blank-1u', { manufacturer: 'Generisch', model: 'Blindblende 1U', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 20, weightKg: 0.4, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 8 }),
  seed('blank-2u', { manufacturer: 'Generisch', model: 'Blindblende 2U', category: 'accessory', type: 'Blende', heightU: 2, depthMm: 20, weightKg: 0.7, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 12 }),
]
