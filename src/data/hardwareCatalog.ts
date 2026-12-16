import type { HardwareModel } from '../domain/types'
import { VENDOR_CATALOG } from './vendorCatalog'
import { PI_CATALOG } from './piCatalog'
import { DRIVE_CATALOG, PART_CATALOG } from './driveCatalog'
import { HOME_CATALOG } from './homeCatalog'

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
  seed('dell-r6625', { manufacturer: 'Dell', model: 'PowerEdge R6625', category: 'server', type: '1U Server', heightU: 1, depthMm: 823, weightKg: 19, powerW: 550, networkPorts: 4, connectors: '2× PSU C14, iDRAC, USB', mountType: 'rails', priceEur: 8000 }),
  seed('dell-r7625', { manufacturer: 'Dell', model: 'PowerEdge R7625', category: 'server', type: '2U Server', heightU: 2, depthMm: 772, weightKg: 28, powerW: 800, networkPorts: 4, connectors: '2× PSU C14, iDRAC, USB', mountType: 'rails', priceEur: 11000 }),
  seed('dell-r960', { manufacturer: 'Dell', model: 'PowerEdge R960', category: 'server', type: '4U Server', heightU: 4, depthMm: 870, weightKg: 45, powerW: 1600, networkPorts: 4, connectors: '4× PSU C20, iDRAC', mountType: 'rails', priceEur: 35000 }),
  seed('hpe-dl20-g11', { manufacturer: 'HPE', model: 'ProLiant DL20 Gen11', category: 'server', type: '1U Server', heightU: 1, depthMm: 400, weightKg: 7, powerW: 180, networkPorts: 2, connectors: '1× PSU C14, iLO', mountType: 'rails', priceEur: 2200 }),
  seed('hpe-dl385-g11', { manufacturer: 'HPE', model: 'ProLiant DL385 Gen11', category: 'server', type: '2U Server', heightU: 2, depthMm: 730, weightKg: 26, powerW: 750, networkPorts: 4, connectors: '2× PSU C14, iLO', mountType: 'rails', priceEur: 10500 }),
  seed('lenovo-sr630v3', { manufacturer: 'Lenovo', model: 'ThinkSystem SR630 V3', category: 'server', type: '1U Server', heightU: 1, depthMm: 790, weightKg: 18, powerW: 480, networkPorts: 4, connectors: '2× PSU C14, XClarity', mountType: 'rails', priceEur: 7000 }),
  seed('lenovo-sr250v3', { manufacturer: 'Lenovo', model: 'ThinkSystem SR250 V3', category: 'server', type: '1U Server', heightU: 1, depthMm: 470, weightKg: 9, powerW: 200, networkPorts: 2, connectors: '1× PSU C14, XClarity', mountType: 'rails', priceEur: 2400 }),
  seed('fujitsu-rx2530m7', { manufacturer: 'Fujitsu', model: 'PRIMERGY RX2530 M7', category: 'server', type: '1U Server', heightU: 1, depthMm: 770, weightKg: 17, powerW: 450, networkPorts: 4, connectors: '2× PSU C14, iRMC', mountType: 'rails', priceEur: 6800 }),
  seed('supermicro-1u', { manufacturer: 'Supermicro', model: 'SuperServer 1U Mainstream', category: 'server', type: '1U Server', heightU: 1, depthMm: 650, weightKg: 14, powerW: 400, networkPorts: 2, connectors: '2× PSU C14, IPMI', mountType: 'rails', priceEur: 4500 }),
  // Netzwerk
  seed('cisco-c9300-48p', { manufacturer: 'Cisco', model: 'Catalyst 9300-48P', category: 'network', type: 'Switch', heightU: 1, depthMm: 445, weightKg: 8, powerW: 350, networkPorts: 52, connectors: '48× RJ45 PoE+, 4× SFP+, Konsole', mountType: 'ears', priceEur: 7500, color: '#3a3f47' }),
  seed('ubnt-usw-pro-48-poe', { manufacturer: 'Ubiquiti', model: 'USW-Pro-48-PoE', category: 'network', type: 'Switch', heightU: 1, depthMm: 400, weightKg: 6.5, powerW: 200, networkPorts: 52, connectors: '48× RJ45 PoE+, 4× SFP+', mountType: 'ears', priceEur: 1100, color: '#c9ccd1', material: 'Aluminium' }),
  seed('ubnt-udm-pro', { manufacturer: 'Ubiquiti', model: 'UniFi Dream Machine Pro', category: 'network', type: 'Firewall/Gateway', heightU: 1, depthMm: 285, weightKg: 4, powerW: 33, networkPorts: 10, connectors: '8× RJ45, 2× SFP+', mountType: 'ears', priceEur: 450, color: '#c9ccd1', material: 'Aluminium' }),
  seed('mikrotik-ccr2116', { manufacturer: 'MikroTik', model: 'CCR2116-12G-4S+', category: 'network', type: 'Router', heightU: 1, depthMm: 300, weightKg: 3.5, powerW: 60, networkPorts: 17, connectors: '13× RJ45, 4× SFP+', mountType: 'ears', priceEur: 1000 }),
  seed('tplink-tl-sg3428', { manufacturer: 'TP-Link', model: 'TL-SG3428', category: 'network', type: 'Switch', heightU: 1, depthMm: 220, weightKg: 3, powerW: 25, networkPorts: 28, connectors: '24× RJ45, 4× SFP', mountType: 'ears', priceEur: 250 }),
  seed('cisco-c9200l-24p', { manufacturer: 'Cisco', model: 'Catalyst 9200L-24P-4G', category: 'network', type: 'Switch', heightU: 1, depthMm: 290, weightKg: 4.5, powerW: 125, networkPorts: 28, connectors: '24× RJ45 PoE+, 4× SFP', mountType: 'ears', priceEur: 2400 }),
  seed('cisco-fpr1140', { manufacturer: 'Cisco', model: 'Firepower 1140', category: 'network', type: 'Firewall', heightU: 1, depthMm: 400, weightKg: 4, powerW: 60, networkPorts: 12, connectors: '8× RJ45, 4× SFP', mountType: 'ears', priceEur: 4500 }),
  seed('cisco-isr4331', { manufacturer: 'Cisco', model: 'ISR 4331', category: 'network', type: 'Router', heightU: 1, depthMm: 440, weightKg: 7, powerW: 100, networkPorts: 3, connectors: '3× GE, 2× NIM', mountType: 'ears', priceEur: 3000 }),
  seed('ubnt-usw-pro-24', { manufacturer: 'Ubiquiti', model: 'USW-Pro-24', category: 'network', type: 'Switch', heightU: 1, depthMm: 285, weightKg: 4, powerW: 30, networkPorts: 26, connectors: '24× RJ45, 2× SFP+', mountType: 'ears', priceEur: 450, color: '#c9ccd1', material: 'Aluminium' }),
  seed('ubnt-usw-aggregation', { manufacturer: 'Ubiquiti', model: 'USW-Aggregation', category: 'network', type: 'Switch', heightU: 1, depthMm: 200, weightKg: 2.5, powerW: 20, networkPorts: 8, connectors: '8× SFP+', mountType: 'ears', priceEur: 280, color: '#c9ccd1', material: 'Aluminium' }),
  seed('mikrotik-crs326', { manufacturer: 'MikroTik', model: 'CRS326-24G-2S+RM', category: 'network', type: 'Switch', heightU: 1, depthMm: 160, weightKg: 2, powerW: 20, networkPorts: 26, connectors: '24× RJ45, 2× SFP+', mountType: 'ears', priceEur: 200 }),
  seed('tplink-tl-sg3452', { manufacturer: 'TP-Link', model: 'TL-SG3452', category: 'network', type: 'Switch', heightU: 1, depthMm: 220, weightKg: 3.5, powerW: 35, networkPorts: 52, connectors: '48× RJ45, 4× SFP', mountType: 'ears', priceEur: 350 }),
  seed('netgear-m4250-26g4f', { manufacturer: 'Netgear', model: 'M4250-26G4F-PoE+', category: 'network', type: 'Switch', heightU: 1, depthMm: 330, weightKg: 5, powerW: 60, networkPorts: 30, connectors: '24× RJ45 PoE+, 2× RJ45, 4× SFP', mountType: 'ears', priceEur: 1300 }),
  seed('netgear-m4300-24x', { manufacturer: 'Netgear', model: 'M4300-24X', category: 'network', type: 'Switch', heightU: 1, depthMm: 300, weightKg: 4.5, powerW: 80, networkPorts: 24, connectors: '24× 10GBASE-T/SFP+', mountType: 'ears', priceEur: 3000 }),
  // Patchmanagement
  seed('patch-24-cat6a', { manufacturer: 'Generisch', model: 'Patchpanel 24× Cat6A', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 120, weightKg: 1.2, powerW: 0, networkPorts: 24, connectors: '24× RJ45 Keystone', mountType: 'ears', priceEur: 90 }),
  seed('patch-48-cat6a', { manufacturer: 'Generisch', model: 'Patchpanel 48× Cat6A', category: 'patch', type: 'Patchpanel', heightU: 2, depthMm: 120, weightKg: 2.2, powerW: 0, networkPorts: 48, connectors: '48× RJ45 Keystone', mountType: 'ears', priceEur: 160 }),
  seed('cable-mgr-1u', { manufacturer: 'Generisch', model: 'Kabelführung 1U mit Bürste', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 80, weightKg: 0.8, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 25 }),
  seed('patch-24-lc', { manufacturer: 'Generisch', model: 'LWL-Patchpanel 24× LC Duplex', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 250, weightKg: 1.8, powerW: 0, networkPorts: 24, connectors: '24× LC Duplex', mountType: 'ears', priceEur: 120 }),
  seed('patch-24-cat6-keystone', { manufacturer: 'Generisch', model: 'Keystone-Patchpanel 24× Cat6', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 60, weightKg: 0.9, powerW: 0, networkPorts: 24, connectors: '24× Keystone', mountType: 'ears', priceEur: 45 }),
  seed('cable-mgr-2u', { manufacturer: 'Generisch', model: 'Kabelführung 2U mit Ösen', category: 'patch', type: 'Kabelmanager', heightU: 2, depthMm: 80, weightKg: 1.2, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 35 }),
  // Strom
  seed('apc-srt3000', { manufacturer: 'APC', model: 'Smart-UPS SRT 3000 RM', category: 'power', type: 'USV', heightU: 2, depthMm: 620, weightKg: 37, powerW: 120, networkPorts: 1, connectors: '8× C13, 2× C19, Netzwerkkarte', mountType: 'rails', priceEur: 2600 }),
  seed('eaton-5px3000', { manufacturer: 'Eaton', model: '5PX 3000 G2 Rack', category: 'power', type: 'USV', heightU: 2, depthMm: 640, weightKg: 32, powerW: 110, networkPorts: 1, connectors: '8× C13, 1× C19', mountType: 'rails', priceEur: 2200 }),
  seed('apc-pdu-1u', { manufacturer: 'APC', model: 'Basic Rack PDU 1U 16A', category: 'power', type: 'PDU', heightU: 1, depthMm: 120, weightKg: 1.5, powerW: 0, networkPorts: 0, connectors: '12× C13, Zuleitung C20', mountType: 'ears', priceEur: 180 }),
  seed('apc-smt1500rm', { manufacturer: 'APC', model: 'Smart-UPS 1500 RM 2U', category: 'power', type: 'USV', heightU: 2, depthMm: 480, weightKg: 28, powerW: 60, networkPorts: 1, connectors: '4× C13, SmartSlot', mountType: 'rails', priceEur: 900 }),
  seed('eaton-9px3000', { manufacturer: 'Eaton', model: '9PX 3000 RT 2U', category: 'power', type: 'USV', heightU: 2, depthMm: 600, weightKg: 32, powerW: 110, networkPorts: 1, connectors: '8× C13, 1× C19, Netzwerkkarte', mountType: 'rails', priceEur: 2400 }),
  seed('apc-pdu-switched-0u', { manufacturer: 'APC', model: 'Switched Rack PDU 0U 16A', category: 'power', type: 'PDU', heightU: 0, depthMm: 60, weightKg: 4.5, powerW: 0, networkPorts: 1, connectors: '21× C13, 3× C19, Netzwerk', mountType: 'zeroU', priceEur: 1100 }),
  seed('eaton-epdu-0u', { manufacturer: 'Eaton', model: 'ePDU G3 Metered 0U 16A', category: 'power', type: 'PDU', heightU: 0, depthMm: 55, weightKg: 4, powerW: 0, networkPorts: 1, connectors: '20× C13, 4× C19', mountType: 'zeroU', priceEur: 700 }),
  seed('power-strip-1u', { manufacturer: 'Generisch', model: 'Stromverteiler 19" 8× Schuko', category: 'power', type: 'Stromverteiler', heightU: 1, depthMm: 50, weightKg: 1, powerW: 0, networkPorts: 0, connectors: '8× Schuko, Schalter', mountType: 'ears', priceEur: 40 }),
  seed('eaton-epdu-metered', { manufacturer: 'Eaton', model: 'ePDU Metered 1U', category: 'power', type: 'PDU', heightU: 1, depthMm: 160, weightKg: 2, powerW: 10, networkPorts: 1, connectors: '8× C13, 2× C19', mountType: 'ears', priceEur: 650 }),
  // Speicher
  seed('synology-rs3621xs', { manufacturer: 'Synology', model: 'RackStation RS3621xs+', category: 'storage', type: 'NAS', heightU: 2, depthMm: 724, weightKg: 15, powerW: 230, networkPorts: 4, connectors: '4× RJ45, 2× PCIe', mountType: 'rails', priceEur: 5000 }),
  seed('qnap-ts-h1887xu', { manufacturer: 'QNAP', model: 'TS-h1887XU-RP', category: 'storage', type: 'NAS', heightU: 2, depthMm: 555, weightKg: 16, powerW: 210, networkPorts: 4, connectors: '2× 10GbE, 2× 2.5GbE', mountType: 'rails', priceEur: 4000 }),
  seed('dell-me5024', { manufacturer: 'Dell', model: 'PowerVault ME5024', category: 'storage', type: 'SAN', heightU: 2, depthMm: 630, weightKg: 30, powerW: 450, networkPorts: 8, connectors: 'FC/iSCSI/SAS Controller', mountType: 'rails', priceEur: 14000 }),
  seed('synology-rs822', { manufacturer: 'Synology', model: 'RackStation RS822+', category: 'storage', type: 'NAS', heightU: 1, depthMm: 480, weightKg: 6, powerW: 70, networkPorts: 4, connectors: '4× RJ45, PCIe', mountType: 'rails', priceEur: 1300 }),
  seed('qnap-ts-873au', { manufacturer: 'QNAP', model: 'TS-873AU-RP', category: 'storage', type: 'NAS', heightU: 2, depthMm: 500, weightKg: 12, powerW: 110, networkPorts: 4, connectors: '2× 2,5GbE, 2× 1GbE, 2× PSU', mountType: 'rails', priceEur: 1900 }),
  seed('hpe-msa2060', { manufacturer: 'HPE', model: 'MSA 2060 SFF', category: 'storage', type: 'SAN', heightU: 2, depthMm: 600, weightKg: 26, powerW: 400, networkPorts: 8, connectors: '8× FC/iSCSI, 2× PSU', mountType: 'rails', priceEur: 14000 }),
  seed('dell-me5012', { manufacturer: 'Dell', model: 'PowerVault ME5012', category: 'storage', type: 'SAN', heightU: 2, depthMm: 630, weightKg: 28, powerW: 450, networkPorts: 8, connectors: '8× iSCSI/FC, 2× PSU', mountType: 'rails', priceEur: 13000 }),
  // Kühlung
  seed('fan-tray-1u', { manufacturer: 'Generisch', model: 'Lüftereinschub 1U, 4 Lüfter', category: 'cooling', type: 'Lüftermodul', heightU: 1, depthMm: 300, weightKg: 3, powerW: 40, networkPorts: 0, connectors: 'C14, Thermostat', mountType: 'ears', priceEur: 160 }),
  // Sicherheit
  seed('kvm-console-1u', { manufacturer: 'Generisch', model: 'KVM-Konsole 17" 8-Port', category: 'security', type: 'KVM-Konsole', heightU: 1, depthMm: 600, weightKg: 14, powerW: 30, networkPorts: 0, connectors: '8× KVM, VGA, USB', mountType: 'rails', priceEur: 1100 }),
  seed('fan-tray-1u-6', { manufacturer: 'Generisch', model: 'Lüftereinschub 1U, 6 Lüfter, temperaturgesteuert', category: 'cooling', type: 'Lüftermodul', heightU: 1, depthMm: 300, weightKg: 3.5, powerW: 60, networkPorts: 0, connectors: 'C14, Thermostat, Alarmkontakt', mountType: 'ears', priceEur: 260 }),
  seed('fan-roof-module', { manufacturer: 'Generisch', model: 'Dachlüftermodul 4 Lüfter', category: 'cooling', type: 'Lüftermodul', heightU: 0, depthMm: 400, weightKg: 4, powerW: 50, networkPorts: 0, connectors: 'C14, Thermostat', mountType: 'zeroU', priceEur: 220 }),
  seed('apc-netbotz', { manufacturer: 'APC', model: 'NetBotz Rack Monitor 250', category: 'security', type: 'Sensor/Überwachung', heightU: 1, depthMm: 200, weightKg: 1.5, powerW: 15, networkPorts: 1, connectors: 'Sensorports, RJ45', mountType: 'ears', priceEur: 1400 }),
  // Zubehör
  seed('shelf-1u', { manufacturer: 'Generisch', model: 'Fachboden 1U, 550 mm', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 550, weightKg: 3, powerW: 0, networkPorts: 0, mountType: 'shelf', priceEur: 45 }),
  seed('kvm-switch-16', { manufacturer: 'Generisch', model: 'KVM-Switch 1U 16-Port IP', category: 'security', type: 'KVM', heightU: 1, depthMm: 250, weightKg: 3, powerW: 20, networkPorts: 1, connectors: '16× KVM, RJ45, USB', mountType: 'ears', priceEur: 1500 }),
  seed('apc-netbotz-750', { manufacturer: 'APC', model: 'NetBotz Rack Monitor 750', category: 'security', type: 'Sensor/Überwachung', heightU: 1, depthMm: 220, weightKg: 2, powerW: 20, networkPorts: 1, connectors: 'Sensorports, RJ45, USB', mountType: 'ears', priceEur: 2200 }),
  seed('sensor-temp-hum', { manufacturer: 'Generisch', model: 'Temperatur-/Feuchtesensor', category: 'security', type: 'Sensor', heightU: 0, depthMm: 40, weightKg: 0.2, powerW: 1, networkPorts: 0, connectors: 'RJ45-Sensorkabel', mountType: 'zeroU', priceEur: 90 }),
  seed('blank-1u', { manufacturer: 'Generisch', model: 'Blindblende 1U', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 20, weightKg: 0.4, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 8 }),
  seed('shelf-2u-sliding', { manufacturer: 'Generisch', model: 'Fachboden 2U, ausziehbar', category: 'accessory', type: 'Fachboden', heightU: 2, depthMm: 600, weightKg: 6, powerW: 0, networkPorts: 0, mountType: 'shelf', priceEur: 110 }),
  seed('rails-1u', { manufacturer: 'Generisch', model: 'Auflageschienen 1U (Paar)', category: 'accessory', type: 'Schienen', heightU: 1, depthMm: 700, weightKg: 2, powerW: 0, networkPorts: 0, mountType: 'rails', priceEur: 40 }),
  seed('blank-2u', { manufacturer: 'Generisch', model: 'Blindblende 2U', category: 'accessory', type: 'Blende', heightU: 2, depthMm: 20, weightKg: 0.7, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 12 }),
  seed('blank-4u', { manufacturer: 'Generisch', model: 'Blindblende 4U', category: 'accessory', type: 'Blende', heightU: 4, depthMm: 20, weightKg: 1.4, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 22 }),
  // --- Erweiterung Dezember 2026 (30 Geräte, Planungs-Richtwerte) ---
  // Server
  seed('dell-r360', { manufacturer: 'Dell', model: 'PowerEdge R360', category: 'server', type: '1U Server', heightU: 1, depthMm: 600, weightKg: 13, powerW: 300, networkPorts: 2, connectors: '2× PSU C14, iDRAC, USB', mountType: 'rails', priceEur: 3200, face: { bays: 4, bayFormat: 'lff' } }),
  seed('dell-r760xs', { manufacturer: 'Dell', model: 'PowerEdge R760xs', category: 'server', type: '2U Server', heightU: 2, depthMm: 720, weightKg: 25, powerW: 600, networkPorts: 4, connectors: '2× PSU C14, iDRAC, USB', mountType: 'rails', priceEur: 8200, face: { bays: 12, bayFormat: 'lff' } }),
  seed('hpe-dl325-g11', { manufacturer: 'HPE', model: 'ProLiant DL325 Gen11', category: 'server', type: '1U Server', heightU: 1, depthMm: 750, weightKg: 15, powerW: 450, networkPorts: 4, connectors: '2× PSU C14, iLO, USB', mountType: 'rails', priceEur: 6900 }),
  seed('hpe-dl560-g11', { manufacturer: 'HPE', model: 'ProLiant DL560 Gen11', category: 'server', type: '2U Server', heightU: 2, depthMm: 750, weightKg: 32, powerW: 1400, networkPorts: 4, connectors: '2× PSU C14, iLO, USB', mountType: 'rails', priceEur: 24000 }),
  seed('lenovo-sr665v3', { manufacturer: 'Lenovo', model: 'ThinkSystem SR665 V3', category: 'server', type: '2U Server', heightU: 2, depthMm: 765, weightKg: 28, powerW: 850, networkPorts: 4, connectors: '2× PSU C14, XClarity, USB', mountType: 'rails', priceEur: 11500 }),
  seed('supermicro-2u-storage', { manufacturer: 'Supermicro', model: 'SuperServer 2U Storage 12× LFF', category: 'server', type: '2U Server', heightU: 2, depthMm: 650, weightKg: 24, powerW: 500, networkPorts: 2, connectors: '2× PSU C14, IPMI', mountType: 'rails', priceEur: 6400, face: { bays: 12, bayFormat: 'lff' } }),
  // Netzwerk
  seed('cisco-c9300-24t', { manufacturer: 'Cisco', model: 'Catalyst 9300-24T', category: 'network', type: 'Switch', heightU: 1, depthMm: 445, weightKg: 7.5, powerW: 140, networkPorts: 28, connectors: '24× RJ45, 4× SFP+, Konsole', mountType: 'ears', priceEur: 5200, color: '#3a3f47' }),
  seed('cisco-n93180yc-fx3', { manufacturer: 'Cisco', model: 'Nexus 93180YC-FX3', category: 'network', type: 'Switch', heightU: 1, depthMm: 560, weightKg: 9, powerW: 260, networkPorts: 54, connectors: '48× SFP28, 6× QSFP28, Konsole', mountType: 'rails', priceEur: 18000, color: '#3a3f47', face: { sfp: 54 } }),
  seed('ubnt-usw-pro-max-48-poe', { manufacturer: 'Ubiquiti', model: 'USW-Pro-Max-48-PoE', category: 'network', type: 'Switch', heightU: 1, depthMm: 400, weightKg: 7, powerW: 720, networkPorts: 52, connectors: '48× RJ45 PoE++, 4× SFP+', mountType: 'ears', priceEur: 1600, color: '#c9ccd1', material: 'Aluminium', face: { display: true } }),
  seed('ubnt-udm-se', { manufacturer: 'Ubiquiti', model: 'UniFi Dream Machine SE', category: 'network', type: 'Firewall/Gateway', heightU: 1, depthMm: 285, weightKg: 4.5, powerW: 50, networkPorts: 11, connectors: '9× RJ45 (8× PoE), 2× SFP+', mountType: 'ears', priceEur: 550, color: '#c9ccd1', material: 'Aluminium', face: { display: true } }),
  seed('mikrotik-ccr2004', { manufacturer: 'MikroTik', model: 'CCR2004-1G-12S+2XS', category: 'network', type: 'Router', heightU: 1, depthMm: 280, weightKg: 3, powerW: 50, networkPorts: 15, connectors: '1× RJ45, 12× SFP+, 2× SFP28', mountType: 'ears', priceEur: 550 }),
  seed('tplink-tl-sx3016f', { manufacturer: 'TP-Link', model: 'TL-SX3016F', category: 'network', type: 'Switch', heightU: 1, depthMm: 230, weightKg: 3, powerW: 40, networkPorts: 16, connectors: '16× SFP+, Konsole', mountType: 'ears', priceEur: 450, face: { sfp: 16 } }),
  seed('fortinet-fg-100f', { manufacturer: 'Fortinet', model: 'FortiGate 100F', category: 'network', type: 'Firewall', heightU: 1, depthMm: 250, weightKg: 3.5, powerW: 50, networkPorts: 22, connectors: '18× RJ45, 4× SFP, Konsole', mountType: 'ears', priceEur: 3200, color: '#d4d7dc' }),
  // Patchmanagement
  seed('patch-48-cat6a-1u', { manufacturer: 'Generisch', model: 'Patchpanel 48× Cat6A 1U, hohe Dichte', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 120, weightKg: 1.5, powerW: 0, networkPorts: 48, connectors: '48× RJ45 Keystone', mountType: 'ears', priceEur: 190 }),
  seed('fiber-splice-12', { manufacturer: 'Generisch', model: 'LWL-Spleißbox 12× LC Duplex', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 280, weightKg: 2.2, powerW: 0, networkPorts: 12, connectors: '12× LC Duplex, Spleißkassette', mountType: 'ears', priceEur: 160 }),
  seed('cable-mgr-1u-rings', { manufacturer: 'Generisch', model: 'Kabelführung 1U mit 5 Bügeln', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 90, weightKg: 0.9, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 28 }),
  // Strom
  seed('apc-srt6000', { manufacturer: 'APC', model: 'Smart-UPS SRT 6000 RM', category: 'power', type: 'USV', heightU: 4, depthMm: 700, weightKg: 60, powerW: 300, networkPorts: 1, connectors: '6× C13, 4× C19, Netzwerkkarte', mountType: 'rails', priceEur: 5800 }),
  seed('eaton-9px6000', { manufacturer: 'Eaton', model: '9PX 6000 RT 3U', category: 'power', type: 'USV', heightU: 3, depthMm: 700, weightKg: 52, powerW: 260, networkPorts: 1, connectors: '2× C19, Klemmleiste, Netzwerkkarte', mountType: 'rails', priceEur: 5200 }),
  seed('apc-rack-ats', { manufacturer: 'APC', model: 'Rack ATS 1U 16A', category: 'power', type: 'ATS-PDU', heightU: 1, depthMm: 330, weightKg: 4, powerW: 10, networkPorts: 1, connectors: '8× C13, 2× Zuleitung C20, Netzwerk', mountType: 'ears', priceEur: 1100 }),
  seed('eaton-epdu-g3-switched', { manufacturer: 'Eaton', model: 'ePDU G3 Switched 1U', category: 'power', type: 'PDU', heightU: 1, depthMm: 180, weightKg: 2.5, powerW: 10, networkPorts: 1, connectors: '10× C13, Netzwerk', mountType: 'ears', priceEur: 1200 }),
  seed('power-strip-c13-9', { manufacturer: 'Generisch', model: 'Stromverteiler 19" 9× C13', category: 'power', type: 'Stromverteiler', heightU: 1, depthMm: 50, weightKg: 1, powerW: 0, networkPorts: 0, connectors: '9× C13, Zuleitung C14', mountType: 'ears', priceEur: 45 }),
  // Speicher
  seed('synology-rs2423rp', { manufacturer: 'Synology', model: 'RackStation RS2423RP+', category: 'storage', type: 'NAS', heightU: 2, depthMm: 620, weightKg: 14, powerW: 180, networkPorts: 4, connectors: '4× RJ45, 1× 10GbE, 2× PSU', mountType: 'rails', priceEur: 2900, face: { bays: 12, bayFormat: 'lff' } }),
  seed('qnap-ts-h1677axu', { manufacturer: 'QNAP', model: 'TS-h1677AXU-RP', category: 'storage', type: 'NAS', heightU: 3, depthMm: 550, weightKg: 20, powerW: 260, networkPorts: 4, connectors: '2× 10GbE, 2× 2,5GbE, 2× PSU', mountType: 'rails', priceEur: 4300, face: { bays: 16, bayFormat: 'lff' } }),
  seed('dell-me5084', { manufacturer: 'Dell', model: 'PowerVault ME5084', category: 'storage', type: 'SAN', heightU: 5, depthMm: 980, weightKg: 130, powerW: 1200, networkPorts: 8, connectors: '8× FC/iSCSI, 2× PSU', mountType: 'rails', priceEur: 38000, face: { bays: 0 } }),
  seed('hpe-msa2060-lff', { manufacturer: 'HPE', model: 'MSA 2060 LFF', category: 'storage', type: 'SAN', heightU: 2, depthMm: 600, weightKg: 30, powerW: 420, networkPorts: 8, connectors: '8× FC/iSCSI, 2× PSU', mountType: 'rails', priceEur: 13500, face: { bays: 12, bayFormat: 'lff' } }),
  // Kühlung
  seed('fan-tray-1u-2', { manufacturer: 'Generisch', model: 'Lüftereinschub 1U, 2 Lüfter, flach', category: 'cooling', type: 'Lüftermodul', heightU: 1, depthMm: 180, weightKg: 1.8, powerW: 20, networkPorts: 0, connectors: 'C14', mountType: 'ears', priceEur: 120 }),
  seed('airflow-baffle-1u', { manufacturer: 'Generisch', model: 'Luftleitblech 1U (passiv)', category: 'cooling', type: 'Luftführung', heightU: 1, depthMm: 400, weightKg: 1.2, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 35 }),
  // Sicherheit
  seed('rack-access-1u', { manufacturer: 'Generisch', model: 'Rack-Zugangskontrolle 1U mit Kartenleser', category: 'security', type: 'Zugangskontrolle', heightU: 1, depthMm: 200, weightKg: 1.8, powerW: 12, networkPorts: 1, connectors: 'RJ45, 2× Türgriff-Anschluss, Sensorports', mountType: 'ears', priceEur: 950 }),
  seed('kvm-console-19-16', { manufacturer: 'Generisch', model: 'KVM-Konsole 19" 16-Port', category: 'security', type: 'KVM-Konsole', heightU: 1, depthMm: 650, weightKg: 16, powerW: 35, networkPorts: 1, connectors: '16× KVM, RJ45, USB', mountType: 'rails', priceEur: 1600 }),
  // Zubehör
  seed('blank-1u-toolless', { manufacturer: 'Generisch', model: 'Blindblende 1U werkzeuglos', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 20, weightKg: 0.3, powerW: 0, networkPorts: 0, mountType: 'ears', priceEur: 6 }),
  // Herstellerkatalog (GeeekPi/DeskPi, Tecmojo, INFITRONIC, rackmount.it, Schroff, the t.amp …)
  ...VENDOR_CATALOG,
  ...PI_CATALOG,
  // Homeserver und Homelab: Desktop-NAS, Mini-PCs, Heimnetz, Tisch-USVs, gebrauchte Server, Leergehäuse
  ...HOME_CATALOG,
  // Laufwerke und Einbaukomponenten für Server- und Speichergehäuse
  ...DRIVE_CATALOG,
  ...PART_CATALOG,
]
