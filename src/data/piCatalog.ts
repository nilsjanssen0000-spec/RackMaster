import type { HardwareModel, PiFamily } from '../domain/types'

/**
 * Raspberry Pi: Platinen, Zubehör und Rackmounts (Stand Dezember 2026).
 *
 * Quellen: raspberrypi.com (Produktdaten, Zubehör), raspberry.tips (Leistungsmessungen 2026: Leerlauf/Volllast),
 * Händlerseiten (The Pi Hut, Newegg, Waveshare, Partco) und cnx-software.com für die Rackmounts.
 * Leistung = Planungswert unter Last. Preise sind gerundete Euro-Richtwerte (teils aus GBP/USD umgerechnet),
 * Pi-Preise schwanken seit 2025 wegen der RAM-Preise. `estimated: true` = Werte geschätzt.
 *
 * Pis und Zubehör sind Steckmodule (mountType 'module'): Sie werden nicht direkt in den Schrank gebaut,
 * sondern im Rack Designer in einen Steckplatz eines Pi-Einschubs gesteckt.
 */

const B: PiFamily[] = ['pi3', 'pi3p', 'pi4', 'pi5']
const ZERO: PiFamily[] = ['zero', 'zero2']

type Board = Pick<HardwareModel, 'model' | 'specs' | 'connectors' | 'powerW' | 'weightKg' | 'networkPorts' | 'priceEur'> & Partial<HardwareModel>

const board = (id: string, family: PiFamily, b: Board): HardwareModel => {
  const zero = family === 'zero' || family === 'zero2'
  return {
    id,
    manufacturer: 'Raspberry Pi',
    category: 'server',
    type: 'Einplatinencomputer',
    heightU: 0,
    widthMm: zero ? 65 : 85,
    depthMm: zero ? 30 : 56,
    color: '#2f8f4e',
    material: 'Leiterplatte',
    mountType: 'module',
    module: { form: zero ? 'pi-zero' : 'pi-b', family },
    ...b,
  }
}

type Part = Pick<HardwareModel, 'model' | 'type' | 'addonFor'> & Partial<HardwareModel>
const part = (id: string, p: Part): HardwareModel => ({
  id,
  manufacturer: 'Raspberry Pi',
  category: 'accessory',
  heightU: 0,
  widthMm: 85,
  depthMm: 56,
  weightKg: 0.02,
  powerW: 0,
  networkPorts: 0,
  connectors: '',
  color: '#c51a4a',
  material: 'Kunststoff',
  mountType: 'module',
  ...p,
})

type Mount = Pick<HardwareModel, 'manufacturer' | 'model' | 'heightU' | 'depthMm' | 'weightKg'> & Partial<HardwareModel> & { bay: NonNullable<HardwareModel['bay']> }
const mount = (id: string, inch: 10 | 19, m: Mount): HardwareModel => ({
  id,
  category: 'server',
  type: 'Pi-Einschub',
  widthMm: inch === 10 ? 254 : 482,
  mountInch: inch === 10 ? 10 : undefined,
  powerW: 0,
  networkPorts: 0,
  connectors: `${m.bay.slots}× Steckplatz Raspberry Pi (${m.bay.form === 'pi-zero' ? 'Zero-Format' : 'Model-B-Format'})`,
  color: '#1d1f24',
  material: 'Stahl, pulverbeschichtet',
  mountType: 'ears',
  face: { kit: { slots: m.bay.slots, color: '#2f8f4e' } },
  ...m,
})

const B4: PiFamily[] = ['pi4']
const P5: PiFamily[] = ['pi5']

export const PI_CATALOG: HardwareModel[] = [
  // --- Platinen ----------------------------------------------------------------------
  board('rpi-3b', 'pi3', { model: 'Raspberry Pi 3 Model B (1 GB)', specs: '2016 · BCM2837 4× Cortex-A53 1,2 GHz · 1 GB RAM · WLAN 2,4 GHz, Bluetooth 4.1', connectors: '4× USB 2.0, 1× RJ45 100 Mbit/s, HDMI, 3,5-mm-Klinke, microSD, Micro-USB 5 V/2,5 A, 40-Pin-GPIO, CSI, DSI', powerW: 3.7, weightKg: 0.045, networkPorts: 1, priceEur: 39, estimated: true }),
  board('rpi-3bp', 'pi3p', { model: 'Raspberry Pi 3 Model B+ (1 GB)', specs: '2018 · BCM2837B0 4× Cortex-A53 1,4 GHz · 1 GB RAM · Dual-Band-WLAN, Bluetooth 4.2 · PoE über PoE-HAT', connectors: '4× USB 2.0, 1× RJ45 Gigabit (über USB 2.0, max. ca. 300 Mbit/s), HDMI, 3,5-mm-Klinke, microSD, Micro-USB 5 V/2,5 A, 40-Pin-GPIO, PoE-Stifte, CSI, DSI', powerW: 5.2, weightKg: 0.05, networkPorts: 1, priceEur: 42 }),
  ...([1, 2, 4, 8] as const).map((gb) => board(`rpi-4b-${gb}gb`, 'pi4', {
    model: `Raspberry Pi 4 Model B (${gb} GB)`,
    specs: `2019 · BCM2711 4× Cortex-A72 1,5 GHz (ab Rev. 1.4: 1,8 GHz) · ${gb} GB LPDDR4 · Dual-Band-WLAN, Bluetooth 5.0 · PoE über PoE+-HAT`,
    connectors: '2× USB 3.0, 2× USB 2.0, 1× RJ45 Gigabit, 2× Micro-HDMI (4K60), USB-C 5 V/3 A, microSD, 40-Pin-GPIO, PoE-Stifte, CSI, DSI',
    powerW: 6.4, weightKg: 0.046, networkPorts: 1, priceEur: { 1: 40, 2: 52, 4: 62, 8: 85 }[gb],
  })),
  ...([2, 4, 8, 16] as const).map((gb) => board(`rpi-5-${gb}gb`, 'pi5', {
    model: `Raspberry Pi 5 (${gb} GB)`,
    specs: `2023 · BCM2712 4× Cortex-A76 2,4 GHz · ${gb} GB LPDDR4X · Dual-Band-WLAN, Bluetooth 5.0 · PCIe 2.0 x1 · Echtzeituhr, Ein-Taster`,
    connectors: '2× USB 3.0, 2× USB 2.0, 1× RJ45 Gigabit (PoE+ über HAT), 2× Micro-HDMI (4Kp60), USB-C 5 V/5 A (27 W), PCIe-FFC, 2× MIPI (Kamera/Display), microSD, 40-Pin-GPIO, Lüfteranschluss, RTC-Batterie',
    powerW: 8.8, weightKg: 0.046, networkPorts: 1, priceEur: { 2: 55, 4: 70, 8: 95, 16: 140 }[gb],
  })),
  board('rpi-zero-w', 'zero', { model: 'Raspberry Pi Zero W', specs: '2017 · BCM2835 1× ARM11 1 GHz · 512 MB RAM · WLAN 2,4 GHz, Bluetooth 4.1 · GPIO-Leiste unbestückt', connectors: 'Mini-HDMI, 2× Micro-USB (1× OTG, 1× Strom 5 V), microSD, CSI, 40-Pin-GPIO (Lötpunkte)', powerW: 1.2, weightKg: 0.009, networkPorts: 0, priceEur: 16 }),
  board('rpi-zero-wh', 'zero', { model: 'Raspberry Pi Zero WH', specs: '2018 · wie Zero W, mit bestückter GPIO-Stiftleiste', connectors: 'Mini-HDMI, 2× Micro-USB (1× OTG, 1× Strom 5 V), microSD, CSI, 40-Pin-GPIO (bestückt)', powerW: 1.2, weightKg: 0.012, networkPorts: 0, priceEur: 18 }),
  board('rpi-zero2-w', 'zero2', { model: 'Raspberry Pi Zero 2 W', specs: '2021 · RP3A0 4× Cortex-A53 1 GHz · 512 MB RAM · WLAN 2,4 GHz, Bluetooth 4.2 · GPIO-Leiste unbestückt', connectors: 'Mini-HDMI, 2× Micro-USB (1× OTG, 1× Strom 5 V/2,5 A), microSD, CSI, 40-Pin-GPIO (Lötpunkte)', powerW: 1.4, weightKg: 0.01, networkPorts: 0, priceEur: 18 }),
  board('rpi-zero2-wh', 'zero2', { model: 'Raspberry Pi Zero 2 WH', specs: 'Zero-2-W-Plattform mit vorinstallierter GPIO-Stiftleiste', connectors: 'Mini-HDMI, 2× Micro-USB (1× OTG, 1× Strom 5 V/2,5 A), microSD, CSI, 40-Pin-GPIO (bestückt)', powerW: 1.4, weightKg: 0.013, networkPorts: 0, priceEur: 21 }),

  // --- Zubehör (wird am Pi im Steckplatz ausgewählt) ----------------------------------
  part('rpi-psu-27w', { model: '27 W USB-C-Netzteil (5,1 V / 5 A)', type: 'Netzteil', category: 'power', addonFor: P5, connectors: 'USB-C PD', weightKg: 0.1, priceEur: 13, specs: 'Offizielles Netzteil für den Pi 5; volle 1,6 A an den USB-Ports' }),
  part('rpi-psu-15w', { model: '15 W USB-C-Netzteil (5,1 V / 3 A)', type: 'Netzteil', category: 'power', addonFor: ['pi4', 'pi5'], connectors: 'USB-C', weightKg: 0.09, priceEur: 9, specs: 'Offizielles Netzteil für den Pi 4 (am Pi 5 USB-Strom begrenzt)' }),
  part('rpi-psu-12w5', { model: '12,5 W Micro-USB-Netzteil (5,1 V / 2,5 A)', type: 'Netzteil', category: 'power', addonFor: ['pi3', 'pi3p', ...ZERO], connectors: 'Micro-USB', weightKg: 0.09, priceEur: 9, specs: 'Offizielles Netzteil für Pi 3 und Zero' }),
  part('rpi-poe-plus-hat', { model: 'PoE+ HAT (IEEE 802.3at)', type: 'HAT', category: 'power', addonFor: ['pi3p', 'pi4'], powerW: 1, weightKg: 0.03, priceEur: 22, connectors: 'PoE-Stifte, Lüfter', specs: 'Versorgung über das Netzwerkkabel, mit Lüfter; für Pi 3 B+ und Pi 4 (passt nicht auf den Pi 5)', estimated: true }),
  part('ws-poe-hat-f', { manufacturer: 'Waveshare', model: 'PoE HAT (F) für Raspberry Pi 5', type: 'HAT', category: 'power', addonFor: P5, powerW: 1, weightKg: 0.04, priceEur: 25, connectors: 'PoE 802.3af/at, Lüfter, 5 V/12 V-Ausgänge', specs: 'PoE-Versorgung und Kühlung für den Pi 5', estimated: true }),
  part('rpi-poe-injector', { model: 'PoE+ Injector (30 W)', type: 'PoE-Injektor', category: 'power', addonFor: ['pi3p', 'pi4', 'pi5'], powerW: 1.5, weightKg: 0.15, widthMm: 70, depthMm: 100, priceEur: 25, connectors: '2× RJ45 (Daten ein, Daten+PoE aus), Kaltgerätebuchse C7', specs: '2025 · IEEE 802.3af/at, für alle PoE-HAT-Generationen', estimated: true }),
  part('rpi-active-cooler', { model: 'Active Cooler (Pi 5)', type: 'Kühler', category: 'cooling', addonFor: P5, powerW: 0.4, weightKg: 0.025, priceEur: 6, connectors: 'Lüfteranschluss (4-Pin JST)', specs: 'Kühlkörper mit temperaturgesteuertem Radiallüfter', estimated: true }),
  part('rpi-heatsink-set', { model: 'Kühlkörper-Set (Pi 4)', manufacturer: 'Generisch', type: 'Kühler', category: 'cooling', addonFor: ['pi3', 'pi3p', 'pi4'], weightKg: 0.01, priceEur: 4, specs: 'Passive Alu-Kühlkörper zum Aufkleben', estimated: true }),
  part('rpi-m2-hat-plus', { model: 'M.2 HAT+ (PCIe 2.0 x1, M-Key)', type: 'HAT', category: 'storage', addonFor: P5, weightKg: 0.02, priceEur: 13, connectors: 'M.2 M-Key 2230/2242, PCIe-FFC', specs: 'NVMe-SSD am PCIe-Anschluss des Pi 5' }),
  part('rpi-ssd-256', { model: 'SSD 256 GB (NVMe 2230)', type: 'SSD', category: 'storage', addonFor: P5, powerW: 2.5, weightKg: 0.01, priceEur: 35, specs: 'Offizielle NVMe-SSD, PCIe Gen 3', estimated: true }),
  part('rpi-ssd-512', { model: 'SSD 512 GB (NVMe 2230)', type: 'SSD', category: 'storage', addonFor: P5, powerW: 2.5, weightKg: 0.01, priceEur: 50, specs: 'Offizielle NVMe-SSD, PCIe Gen 3', estimated: true }),
  part('rpi-ai-hat-13', { model: 'AI HAT+ (13 TOPS, Hailo-8L)', type: 'HAT', category: 'accessory', addonFor: P5, powerW: 2, weightKg: 0.02, priceEur: 75, connectors: 'PCIe-FFC', specs: 'KI-Beschleuniger am PCIe-Anschluss', estimated: true }),
  part('rpi-ai-hat-26', { model: 'AI HAT+ (26 TOPS, Hailo-8)', type: 'HAT', category: 'accessory', addonFor: P5, powerW: 2.5, weightKg: 0.02, priceEur: 115, connectors: 'PCIe-FFC', specs: 'KI-Beschleuniger am PCIe-Anschluss', estimated: true }),
  part('rpi-rtc-battery', { model: 'RTC-Batterie (Pi 5)', type: 'Batterie', addonFor: P5, weightKg: 0.005, priceEur: 6, connectors: 'JST (J5)', specs: 'Lithium-Mangan-Akku für die Echtzeituhr' }),
  part('rpi-sd-64', { model: 'SD-Karte 64 GB (A2)', type: 'Speicherkarte', category: 'storage', addonFor: [...B, ...ZERO], weightKg: 0.002, priceEur: 10, specs: 'Offizielle microSD, Klasse A2' }),
  part('rpi-sd-128', { model: 'SD-Karte 128 GB (A2)', type: 'Speicherkarte', category: 'storage', addonFor: [...B, ...ZERO], weightKg: 0.002, priceEur: 15, specs: 'Offizielle microSD, Klasse A2' }),
  part('rpi-cam3', { model: 'Camera Module 3 (12 MP)', type: 'Kamera', addonFor: [...B, ...ZERO], powerW: 0.5, weightKg: 0.004, priceEur: 27, connectors: 'CSI (für Pi 5 und Zero mit Adapterkabel)', specs: 'Sony IMX708, Autofokus; auch als Wide und NoIR', estimated: true }),
  part('rpi-case-5', { model: 'Gehäuse für Pi 5 (mit Lüfter)', type: 'Gehäuse', addonFor: P5, powerW: 0.3, weightKg: 0.06, priceEur: 11, specs: 'Offizielles Gehäuse mit Lüfter', estimated: true }),
  part('rpi-bumper-5', { model: 'Bumper für Pi 5', type: 'Schutzhülle', addonFor: P5, weightKg: 0.015, priceEur: 4, specs: 'Silikon-Schutzrahmen für die Unterseite' }),
  part('rpi-case-4', { model: 'Gehäuse für Pi 4', type: 'Gehäuse', addonFor: B4, weightKg: 0.05, priceEur: 6, specs: 'Offizielles Gehäuse' }),
  part('rpi-case-zero', { model: 'Gehäuse für Pi Zero', type: 'Gehäuse', addonFor: ZERO, widthMm: 65, depthMm: 30, weightKg: 0.02, priceEur: 6, specs: 'Offizielles Gehäuse mit drei Deckeln (auch für Kamera)' }),
  part('rpi-micro-hdmi', { model: 'Micro-HDMI-auf-HDMI-Kabel 1 m', type: 'Kabel', addonFor: ['pi4', 'pi5'], weightKg: 0.04, priceEur: 6 }),
  part('rpi-mini-hdmi', { model: 'Mini-HDMI-auf-HDMI-Adapter', manufacturer: 'Generisch', type: 'Kabel', addonFor: ZERO, weightKg: 0.01, priceEur: 4 }),
  part('ct-cluster-hat', { manufacturer: '8086 Consultancy', model: 'Cluster HAT v2.6 (4× Pi Zero)', type: 'HAT', addonFor: ['pi3', 'pi3p', 'pi4'], powerW: 0.5, weightKg: 0.03, priceEur: 40, connectors: '4× Steckplatz Pi Zero (USB-Gadget), USB-Hub', specs: 'Hängt bis zu vier Pi Zero (2) an einen Pi als Cluster; die Zeros selbst zählen extra', estimated: true }),

  // --- Rackmounts 19" -----------------------------------------------------------------
  mount('uct-u6195', 19, { manufacturer: 'UCTRONICS', model: 'U6195 1U-Rackmount für 4× Raspberry Pi, frontseitig entnehmbar', heightU: 1, depthMm: 200, weightKg: 1.2, bay: { slots: 4, form: 'pi-b', families: B }, priceEur: 68, estimated: true }),
  mount('uct-u6264', 19, { manufacturer: 'UCTRONICS', model: 'U6264 1U-Rackmount für 5× Raspberry Pi mit 2,5"-SSD-Halterungen', heightU: 1, depthMm: 220, weightKg: 1.4, bay: { slots: 5, form: 'pi-b', families: ['pi3', 'pi3p', 'pi4', 'pi5'] }, priceEur: 68, connectors: '5× Steckplatz Raspberry Pi, 5× 2,5"-SSD (7 mm)', estimated: true }),
  mount('uct-rm0014', 19, { manufacturer: 'UCTRONICS', model: 'Rack Basic RM0014 1U für 4× Pi 5 mit M.2-NVMe-Basis', heightU: 1, depthMm: 200, weightKg: 1.3, bay: { slots: 4, form: 'pi-b', families: P5 }, priceEur: 103, connectors: '4× Steckplatz Pi 5, 4× M.2 NVMe (2230–2280, PCIe x1)', estimated: true }),
  mount('uct-rm0013', 19, { manufacturer: 'UCTRONICS', model: 'Rack Pro RM0013 1U für 4× Pi 5 mit M.2 und LCDs', heightU: 1, depthMm: 200, weightKg: 1.4, powerW: 1, bay: { slots: 4, form: 'pi-b', families: P5 }, priceEur: 305, connectors: '4× Steckplatz Pi 5, 4× M.2 NVMe, 4× 0,96"-Farb-LCD (CPU, Temperatur, IP)', face: { kit: { slots: 4, color: '#2f8f4e' }, display: true }, estimated: true }),
  mount('52pi-dr-0003', 19, { manufacturer: '52Pi', model: 'DR-0003 19" 1U-Rackmount für 5× Raspberry Pi', heightU: 1, depthMm: 180, weightKg: 1.2, bay: { slots: 5, form: 'pi-b', families: B }, priceEur: 46, estimated: true }),
  mount('ws-21439', 19, { manufacturer: 'Waveshare', model: '1U Rack Kit für 4× Raspberry Pi 4 (21439)', heightU: 1, depthMm: 120, weightKg: 0.584, bay: { slots: 4, form: 'pi-b', families: B4 }, priceEur: 49, estimated: true }),
  mount('kksb-19-1u', 19, { manufacturer: 'KKSB', model: '19" 1U Rack Panel für 5× Raspberry Pi', heightU: 1, depthMm: 150, weightKg: 1.1, bay: { slots: 5, form: 'pi-b', families: B }, priceEur: 40, connectors: '5× Pi-Schlitten, USB/RJ45 vorn, Platz für HATs und Active Cooler', estimated: true }),
  mount('kksb-19-2u', 19, { manufacturer: 'KKSB', model: '19" 2U Rack Panel für 10× Raspberry Pi', heightU: 2, depthMm: 150, weightKg: 2, bay: { slots: 10, form: 'pi-b', families: B }, priceEur: 65, connectors: '10× Pi-Schlitten, USB/RJ45 vorn, Platz für HATs und Active Cooler', estimated: true }),
  mount('rnx-um-sbc-204', 19, { manufacturer: 'Racknex', model: 'UM-SBC-204 1U für 4× Raspberry Pi', heightU: 1, depthMm: 210, weightKg: 1.3, bay: { slots: 4, form: 'pi-b', families: B }, priceEur: 171, estimated: true }),
  mount('mye-1u-4', 19, { manufacturer: 'MyElectronics', model: '19" 1U für 1–4 Raspberry Pi mit Einsätzen (HDMI, LAN, USB)', heightU: 1, depthMm: 180, weightKg: 1.2, bay: { slots: 4, form: 'pi-b', families: B }, estimated: true }),
  mount('mye-2u-16', 19, { manufacturer: 'MyElectronics', model: '19" 2U für 16× Raspberry Pi, frontseitig entnehmbar', heightU: 2, depthMm: 250, weightKg: 2.5, bay: { slots: 16, form: 'pi-b', families: B }, priceEur: 175, connectors: '16× Pi-Halter, Platz für PoE-HAT, I/O-Einsätze optional', estimated: true }),
  mount('mye-3u-12', 19, { manufacturer: 'MyElectronics', model: '19" 3U für 12× Raspberry Pi mit SSD-Plätzen', heightU: 3, depthMm: 250, weightKg: 3, bay: { slots: 12, form: 'pi-b', families: B }, priceEur: 175, connectors: '12× Pi-Halter (16 mit Erweiterung), je 2,5"-SSD, PoE-HAT, Taster und I/O-Einsätze optional', estimated: true }),

  // --- Rackmounts 10" -----------------------------------------------------------------
  mount('kksb-10-1u', 10, { manufacturer: 'KKSB', model: '10" 1U Rack Panel für 2× Raspberry Pi', heightU: 1, depthMm: 150, weightKg: 0.6, bay: { slots: 2, form: 'pi-b', families: B }, priceEur: 22, connectors: '2× Pi-Schlitten, USB/RJ45 vorn, Platz für HATs und Active Cooler', material: 'Stahl, pulverbeschichtet', estimated: true }),
  mount('52pi-dp-0063', 10, { manufacturer: '52Pi', model: 'DP-0063 10" 2U-Rackmount für Raspberry Pi 5/4B', heightU: 2, depthMm: 150, weightKg: 0.7, bay: { slots: 4, form: 'pi-b', families: B }, priceEur: 46, connectors: 'Pi-Halter einzeln entnehmbar (Anzahl laut Händler nicht angegeben, 4 angenommen)', estimated: true }),
]
