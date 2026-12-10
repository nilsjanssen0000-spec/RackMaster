import type { HardwareModel } from '../domain/types'

/**
 * Herstellerkatalog (Erweiterung Dezember 2026): GeeekPi/DeskPi, Tecmojo, INFITRONIC, rackmount.it,
 * nVent Schroff, the t.amp, Fun Generation und the t.racks.
 *
 * Quellen: Herstellerseiten und Händlerangaben (Stand Dezember 2026). Maße, Gewichte, Leistung und
 * Preise sind gerundete Planungs-Richtwerte. Einträge mit `estimated: true` enthalten geschätzte Werte,
 * weil der Hersteller keine vollständigen Angaben veröffentlicht oder die Seite nicht lesbar war.
 * Bauteile mit 0,5 HE werden als 1 HE geplant (im Modellnamen vermerkt).
 */
type Seed = Omit<HardwareModel, 'id' | 'widthMm' | 'color' | 'material' | 'connectors' | 'networkPorts' | 'powerW'> &
  Partial<Pick<HardwareModel, 'widthMm' | 'color' | 'material' | 'connectors' | 'networkPorts' | 'powerW'>>

const seed = (id: string, s: Seed): HardwareModel => ({
  id,
  widthMm: 482,
  color: '#2b2f36',
  material: 'Stahl',
  connectors: '',
  networkPorts: 0,
  powerW: 0,
  ...s,
})

/** 10"-Gerät: Frontbreite 254 mm */
const ten = (id: string, s: Seed): HardwareModel => seed(id, { widthMm: 254, mountInch: 10, material: 'Aluminium', ...s })

const GP = 'GeeekPi'
const DP = 'DeskPi'
const TM = 'Tecmojo'
const IN = 'INFITRONIC'
const RM = 'rackmount.it'
const SC = 'nVent Schroff'
const TA = 'the t.amp'

export const VENDOR_CATALOG: HardwareModel[] = [
  // --- GeeekPi / DeskPi (10"-Mini-Racks) -------------------------------------------------
  ten('dp-0034-patch12', { manufacturer: DP, model: 'Patchpanel 12× Cat6 (0,5U)', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 40, weightKg: 0.3, networkPorts: 12, connectors: '12× RJ45 Cat6 (Durchgangskupplung)', mountType: 'ears', priceEur: 22, estimated: true }),
  ten('dp-0060-keystone12', { manufacturer: DP, model: 'Keystone-Patchpanel 12-fach (0,5U)', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 30, weightKg: 0.2, networkPorts: 12, connectors: '12× Keystone-Aufnahme', mountType: 'ears', priceEur: 15, estimated: true }),
  ten('dp-d-patch-1u', { manufacturer: DP, model: 'Patchpanel D-Serie 1U', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 30, weightKg: 0.3, networkPorts: 8, connectors: '8× D-Ausbruch (XLR, BNC, Keystone)', mountType: 'ears', priceEur: 20, estimated: true }),
  ten('dp-0055-brush', { manufacturer: DP, model: 'Bürstenleiste 1U', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 20, weightKg: 0.2, mountType: 'ears', priceEur: 12, estimated: true }),
  ten('dp-0044-dring', { manufacturer: DP, model: 'Kabelführung mit Bügeln (0,5U)', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 60, weightKg: 0.2, mountType: 'ears', priceEur: 10, estimated: true }),
  ten('dp-0045-blank-vent', { manufacturer: DP, model: 'Blindblende 1U belüftet', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 5, weightKg: 0.1, mountType: 'ears', priceEur: 8, estimated: true }),
  ten('dp-blank-2u', { manufacturer: DP, model: 'Blindblende 2U', category: 'accessory', type: 'Blende', heightU: 2, depthMm: 5, weightKg: 0.2, mountType: 'ears', priceEur: 10, estimated: true }),
  ten('dr-0006-fan-2u', { manufacturer: DP, model: 'Lüftereinschub 2U, 2 Lüfter', category: 'cooling', type: 'Lüftermodul', heightU: 2, depthMm: 40, weightKg: 0.4, powerW: 5, connectors: 'USB-C 5 V, Drehzahlregler', mountType: 'ears', priceEur: 28, estimated: true }),
  ten('dp-0031-shelf-1u', { manufacturer: DP, model: 'Fachboden 1U', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 180, weightKg: 0.3, mountType: 'shelf', priceEur: 15, estimated: true }),
  ten('dp-0041-shelf-05u', { manufacturer: DP, model: 'Fachboden (0,5U)', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 160, weightKg: 0.2, mountType: 'shelf', priceEur: 12, estimated: true }),
  ten('dp-0073-minipc-shelf', { manufacturer: DP, model: 'Mini-PC-Fachboden 1U', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 190, weightKg: 0.3, mountType: 'shelf', priceEur: 20, estimated: true }),
  ten('dp-sbc-shelf-1u', { manufacturer: DP, model: 'SBC-Fachboden 1U', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 150, weightKg: 0.2, mountType: 'shelf', priceEur: 15, estimated: true }),
  ten('dp-itx-shelf-1u', { manufacturer: DP, model: 'Mini-ITX-Fachboden 1U', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 200, weightKg: 0.4, mountType: 'shelf', priceEur: 22, estimated: true }),
  ten('dp-0039-pi5-nvme-1u', { manufacturer: DP, model: 'DP-0039 Rackmount 1U für 2× Raspberry Pi 5 mit NVMe-Platinen', category: 'server', type: 'Pi-Einschub', heightU: 1, depthMm: 120, weightKg: 0.3, powerW: 0, connectors: '2× Steckplatz Pi 5, 2× M.2 NVMe (2230–2280), I2C über PogoPins', mountType: 'ears', priceEur: 37, face: { kit: { slots: 2, color: '#2f8f4e' } }, bay: { slots: 2, form: 'pi-b', families: ['pi5'] }, estimated: true }),
  ten('dp-pi5-mount-2u', { manufacturer: DP, model: 'Rackmount 2U für 4× Raspberry Pi 5 mit NVMe-Platinen', category: 'server', type: 'Pi-Einschub', heightU: 2, depthMm: 120, weightKg: 0.5, powerW: 0, connectors: '4× Steckplatz Pi 5, 4× M.2 NVMe', mountType: 'ears', priceEur: 46, face: { kit: { slots: 4, color: '#2f8f4e' } }, bay: { slots: 4, form: 'pi-b', families: ['pi5'] }, estimated: true }),
  ten('dp-nvme4-2u', { manufacturer: DP, model: '4× NVMe-Einbausatz 2U', category: 'storage', type: 'Einbausatz', heightU: 2, depthMm: 120, weightKg: 0.4, powerW: 20, networkPorts: 0, connectors: '4× M.2 NVMe, USB-C', mountType: 'ears', priceEur: 40, face: { kit: { slots: 4, color: '#1d1f24' } }, estimated: true }),
  ten('dp-0042-dc-pdu', { manufacturer: DP, model: 'DC-PDU Lite (0,5U)', category: 'power', type: 'PDU', heightU: 1, depthMm: 60, weightKg: 0.2, powerW: 2, connectors: '6× USB-C PD, 1× DC 12 V, Zuleitung DC', mountType: 'ears', priceEur: 30, estimated: true }),
  ten('gp-switch-8-10in', { manufacturer: GP, model: '8-Port Gigabit Switch 10" (0,5U)', category: 'network', type: 'Switch', heightU: 1, depthMm: 100, weightKg: 0.4, powerW: 6, networkPorts: 8, connectors: '8× RJ45, DC 12 V', mountType: 'ears', priceEur: 35, estimated: true }),
  ten('gp-shelf-2u-sliding', { manufacturer: GP, model: 'Fachboden 2U, ausziehbar', category: 'accessory', type: 'Fachboden', heightU: 2, depthMm: 180, weightKg: 0.6, mountType: 'shelf', priceEur: 28, extendable: 'shelf', estimated: true }),

  // --- Tecmojo -------------------------------------------------------------------------
  seed('tm-shelf-1u-adj', { manufacturer: TM, model: 'Fachboden 1U belüftet, 4-Punkt verstellbar (343–800 mm)', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 550, weightKg: 4, mountType: 'shelf', priceEur: 45, estimated: true }),
  seed('tm-shelf-1u-12in', { manufacturer: TM, model: 'Fachboden 1U belüftet, 305 mm (12")', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 305, weightKg: 2, mountType: 'shelf', priceEur: 25, estimated: true }),
  seed('tm-shelf-1u-8in', { manufacturer: TM, model: 'Fachboden 1U belüftet, 203 mm (8")', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 203, weightKg: 1.4, mountType: 'shelf', priceEur: 20, estimated: true }),
  seed('tm-rails-1u', { manufacturer: TM, model: '4-Punkt-Auflageschienen 1U (Paar)', category: 'accessory', type: 'Schienen', heightU: 1, depthMm: 600, weightKg: 1.6, mountType: 'rails', priceEur: 35, estimated: true }),
  seed('tm-brush-1u', { manufacturer: TM, model: 'Bürstenleiste 1U', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 20, weightKg: 0.4, mountType: 'ears', priceEur: 14, estimated: true }),
  seed('tm-blank-1u-vent', { manufacturer: TM, model: 'Blindblende 1U belüftet', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 10, weightKg: 0.3, mountType: 'ears', priceEur: 9, estimated: true }),
  seed('tm-patch-24-cat6a', { manufacturer: TM, model: 'Patchpanel 24× Cat6A 1U', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 100, weightKg: 1, networkPorts: 24, connectors: '24× RJ45 Cat6A, geschirmt', mountType: 'ears', priceEur: 45, estimated: true }),
  seed('tm-pdu-6', { manufacturer: TM, model: 'Stromverteiler 1U, 6× Schuko, schaltbar', category: 'power', type: 'Stromverteiler', heightU: 1, depthMm: 50, weightKg: 1, connectors: '6× Schuko, Schalter, Überspannungsschutz', mountType: 'ears', priceEur: 30, estimated: true }),
  seed('tm-pdu-12', { manufacturer: TM, model: 'Stromverteiler 1U, 12× Schuko, Einzelschalter', category: 'power', type: 'Stromverteiler', heightU: 1, depthMm: 60, weightKg: 1.6, connectors: '12× Schuko, 12 Einzelschalter', mountType: 'ears', priceEur: 55, estimated: true }),
  ten('tm-shelf-10in-1u', { manufacturer: TM, model: 'Fachboden 10" 1U', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 200, weightKg: 0.5, material: 'Stahl', mountType: 'shelf', priceEur: 18, estimated: true }),
  ten('tm-drawer-10in-2u', { manufacturer: TM, model: 'Schublade 10" 2U, abschließbar', category: 'accessory', type: 'Schublade', heightU: 2, depthMm: 220, weightKg: 1.8, material: 'Stahl', mountType: 'shelf', priceEur: 45, extendable: 'drawer', estimated: true }),
  ten('tm-blank-10in-1u', { manufacturer: TM, model: 'Blindblende 10" 1U', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 5, weightKg: 0.1, material: 'Stahl', mountType: 'ears', priceEur: 7, estimated: true }),
  ten('tm-brush-10in-1u', { manufacturer: TM, model: 'Bürstenleiste 10" 1U', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 20, weightKg: 0.1, material: 'Stahl', mountType: 'ears', priceEur: 10, estimated: true }),
  ten('tm-patch-10in-12', { manufacturer: TM, model: 'Patchpanel 10" 12× Cat6 1U', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 90, weightKg: 0.4, networkPorts: 12, connectors: '12× RJ45 Cat6', material: 'Stahl', mountType: 'ears', priceEur: 25, estimated: true }),
  ten('tm-pdu-10in-4', { manufacturer: TM, model: 'Stromverteiler 10" 1U, 4× Schuko', category: 'power', type: 'Stromverteiler', heightU: 1, depthMm: 50, weightKg: 0.6, connectors: '4× Schuko, Schalter', material: 'Stahl', mountType: 'ears', priceEur: 25, estimated: true }),

  // --- INFITRONIC ----------------------------------------------------------------------
  seed('in-rs211', { manufacturer: IN, model: 'INRS211 Schublade 1U, Vollauszug', category: 'accessory', type: 'Schublade', heightU: 1, depthMm: 360, weightKg: 3.5, mountType: 'shelf', priceEur: 35, extendable: 'drawer', connectors: 'Traglast 15 kg' }),
  seed('in-rs212', { manufacturer: IN, model: 'INRS212 Schublade 2U, Vollauszug', category: 'accessory', type: 'Schublade', heightU: 2, depthMm: 385, weightKg: 5, mountType: 'shelf', priceEur: 45, extendable: 'drawer', connectors: 'Traglast 20 kg' }),
  seed('in-rs212a', { manufacturer: IN, model: 'INRS212A Schublade 2U, abschließbar', category: 'accessory', type: 'Schublade', heightU: 2, depthMm: 385, weightKg: 5.2, mountType: 'shelf', priceEur: 49, extendable: 'drawer', connectors: 'Schloss, Traglast 20 kg', estimated: true }),
  seed('in-rs213', { manufacturer: IN, model: 'INRS213 Schublade 3U, Vollauszug', category: 'accessory', type: 'Schublade', heightU: 3, depthMm: 390, weightKg: 6.5, mountType: 'shelf', priceEur: 55, extendable: 'drawer', connectors: 'Traglast 25 kg' }),
  seed('in-rs213a', { manufacturer: IN, model: 'INRS213A Schublade 3U, abschließbar', category: 'accessory', type: 'Schublade', heightU: 3, depthMm: 390, weightKg: 6.7, mountType: 'shelf', priceEur: 58, extendable: 'drawer', connectors: 'Schloss, Traglast 25 kg', estimated: true }),
  seed('in-rs214', { manufacturer: IN, model: 'INRS214 Schublade 4U, Vollauszug', category: 'accessory', type: 'Schublade', heightU: 4, depthMm: 390, weightKg: 8, mountType: 'shelf', priceEur: 60, extendable: 'drawer', connectors: 'Traglast 25 kg', estimated: true }),
  seed('in-rs214a', { manufacturer: IN, model: 'INRS214A Schublade 4U, abschließbar', category: 'accessory', type: 'Schublade', heightU: 4, depthMm: 390, weightKg: 8.2, mountType: 'shelf', priceEur: 63, extendable: 'drawer', connectors: 'Schloss, Traglast 25 kg', estimated: true }),
  seed('in-rwl01', { manufacturer: IN, model: 'INRWL01STL Fachboden 1U, 375 mm', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 375, weightKg: 2.5, mountType: 'shelf', priceEur: 12.9, connectors: 'Traglast 25 kg' }),
  seed('in-brush-1u', { manufacturer: IN, model: 'INSIRB111BRUSH Bürstenleiste 1U', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 20, weightKg: 0.4, mountType: 'ears', priceEur: 9.99 }),
  seed('in-rl002m-light', { manufacturer: IN, model: 'INRL002M LED-Rackleuchte 1U', category: 'audio', type: 'Rack-Leuchte', heightU: 1, depthMm: 60, weightKg: 0.6, powerW: 5, connectors: 'Schwanenhals-LED, Netzteil', mountType: 'ears', priceEur: 39, estimated: true }),
  seed('in-xlr12-1u', { manufacturer: IN, model: 'INRB111XLR12 Blende 1U, 12× XLR-Ausbruch', category: 'patch', type: 'Patchpanel', heightU: 1, depthMm: 20, weightKg: 0.4, networkPorts: 12, connectors: '12× D-Ausbruch (XLR)', mountType: 'ears', priceEur: 12, estimated: true }),
  seed('in-xlr24-2u', { manufacturer: IN, model: 'INRB112XLR24 Blende 2U, 24× XLR-Ausbruch', category: 'patch', type: 'Patchpanel', heightU: 2, depthMm: 20, weightKg: 0.7, networkPorts: 24, connectors: '24× D-Ausbruch (XLR)', mountType: 'ears', priceEur: 17, estimated: true }),
  seed('in-sv1002', { manufacturer: IN, model: 'INSV1002 Steckdosenleiste 1U, 8× Schuko, 2× USB', category: 'power', type: 'Stromverteiler', heightU: 1, depthMm: 60, weightKg: 1.1, connectors: '8× Schuko, 2× USB, Schalter', mountType: 'ears', priceEur: 29, estimated: true }),
  seed('in-blank-1u', { manufacturer: IN, model: 'Blindblende 1U', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 10, weightKg: 0.3, mountType: 'ears', priceEur: 6, estimated: true }),

  // --- rackmount.it (Einbausätze für Desktop-Geräte, Gerät separat) ----------------------
  seed('rmit-sr-t16', { manufacturer: RM, model: 'RM-SR-T16 Einbausatz für Sophos XGS 2U', category: 'network', type: 'Einbausatz', heightU: 2, depthMm: 300, weightKg: 2.8, powerW: 40, networkPorts: 10, connectors: 'Gerät: Sophos XGS (Desktop), Kaltgerätebuchse', mountType: 'ears', priceEur: 212.56, face: { kit: { slots: 1, color: '#1b2c4a' } }, estimated: true }),
  seed('rmit-fb-t5', { manufacturer: RM, model: 'RM-FB-T5 Einbausatz für FRITZ!Box 7590', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 250, weightKg: 1.4, powerW: 15, networkPorts: 4, connectors: 'Gerät: FRITZ!Box 7590/7590 AX', mountType: 'ears', priceEur: 99, face: { kit: { slots: 1, color: '#e8e9eb' } }, estimated: true }),
  seed('rmit-fb-t3', { manufacturer: RM, model: 'RM-FB-T3 Einbausatz für FRITZ!Box 7530', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 220, weightKg: 1.2, powerW: 10, networkPorts: 4, connectors: 'Gerät: FRITZ!Box 7530/7530 AX', mountType: 'ears', priceEur: 89, face: { kit: { slots: 1, color: '#e8e9eb' } }, estimated: true }),
  seed('rmit-fb-t2', { manufacturer: RM, model: 'RM-FB-T2 Einbausatz für FRITZ!Box 6591', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 250, weightKg: 1.3, powerW: 15, networkPorts: 4, connectors: 'Gerät: FRITZ!Box 6591 Cable', mountType: 'ears', priceEur: 95, face: { kit: { slots: 1, color: '#e8e9eb' } }, estimated: true }),
  seed('rmit-fb-t8', { manufacturer: RM, model: 'RM-FB-T8 Einbausatz 2U für FRITZ!Box 5690 Pro', category: 'network', type: 'Einbausatz', heightU: 2, depthMm: 260, weightKg: 1.8, powerW: 20, networkPorts: 4, connectors: 'Gerät: FRITZ!Box 5690 Pro', mountType: 'ears', priceEur: 119, face: { kit: { slots: 1, color: '#e8e9eb' } }, estimated: true }),
  seed('rmit-ci-t24', { manufacturer: RM, model: 'RM-CI-T24 Einbausatz für Cisco Meraki MX/Z 1U', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 260, weightKg: 1.5, powerW: 25, networkPorts: 10, connectors: 'Gerät: Meraki MX67/MX68', mountType: 'ears', priceEur: 129, face: { kit: { slots: 1, color: '#ecedef' } }, estimated: true }),
  seed('rmit-ci-t31', { manufacturer: RM, model: 'RM-CI-T31 Einbausatz für Cisco C8111', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 260, weightKg: 1.5, powerW: 30, networkPorts: 6, connectors: 'Gerät: Cisco Catalyst 8111 Edge', mountType: 'ears', priceEur: 139, face: { kit: { slots: 1, color: '#22262b' } }, estimated: true }),
  seed('rmit-ub-t8', { manufacturer: RM, model: 'RM-UB-T8 Einbausatz für UniFi Cloud Gateway', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 220, weightKg: 1.2, powerW: 15, networkPorts: 5, connectors: 'Gerät: UniFi Cloud Gateway Ultra/Max', mountType: 'ears', priceEur: 89, face: { kit: { slots: 2, color: '#e8e9eb' } }, estimated: true }),
  seed('rmit-ub-t5', { manufacturer: RM, model: 'RM-UB-T5 Einbausatz für UniFi Flex/Lite-Switches', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 220, weightKg: 1.2, powerW: 20, networkPorts: 8, connectors: 'Gerät: UniFi USW Lite/Flex', mountType: 'ears', priceEur: 85, face: { kit: { slots: 2, color: '#e8e9eb' } }, estimated: true }),
  seed('rmit-fg-50g', { manufacturer: RM, model: 'Einbausatz für FortiGate 50G', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 220, weightKg: 1.2, powerW: 15, networkPorts: 7, connectors: 'Gerät: Fortinet FortiGate 50G', mountType: 'ears', priceEur: 119, face: { kit: { slots: 1, color: '#2a2d33' } }, estimated: true }),
  seed('rmit-fr-t10i', { manufacturer: RM, model: 'RM-FR-T10i Einbausatz für FortiGate 40F/60F', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 230, weightKg: 1.3, powerW: 20, networkPorts: 10, connectors: 'Gerät: FortiGate 40F/60F', mountType: 'ears', priceEur: 125, face: { kit: { slots: 1, color: '#2a2d33' } }, estimated: true }),
  seed('rmit-fr-t11', { manufacturer: RM, model: 'RM-FR-T11 Einbausatz für 2× FortiGate 40F/60F', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 230, weightKg: 1.6, powerW: 40, networkPorts: 20, connectors: 'Gerät: 2× FortiGate 40F/60F (HA)', mountType: 'ears', priceEur: 149, face: { kit: { slots: 2, color: '#2a2d33' } }, estimated: true }),
  seed('rmit-fr-t14', { manufacturer: RM, model: 'RM-FR-T14 Einbausatz für FortiGate 70F/80F', category: 'network', type: 'Einbausatz', heightU: 1, depthMm: 250, weightKg: 1.4, powerW: 25, networkPorts: 10, connectors: 'Gerät: FortiGate 70F/80F', mountType: 'ears', priceEur: 135, face: { kit: { slots: 1, color: '#2a2d33' } }, estimated: true }),
  seed('rmit-de-t2', { manufacturer: RM, model: 'RM-DE-T2 Einbausatz 1U für Dell OptiPlex Micro', category: 'server', type: 'Einbausatz', heightU: 1, depthMm: 240, weightKg: 1.6, powerW: 35, networkPorts: 1, connectors: 'Gerät: Dell OptiPlex Micro', mountType: 'ears', priceEur: 129, face: { kit: { slots: 1, color: '#1d1f24' } }, estimated: true }),
  seed('rmit-ap-t1', { manufacturer: RM, model: 'RM-AP-T1 Einbausatz 1U für Mac mini', category: 'server', type: 'Einbausatz', heightU: 1, depthMm: 217, weightKg: 1.4, powerW: 30, networkPorts: 1, connectors: 'Gerät: Apple Mac mini (M4)', mountType: 'ears', priceEur: 119, face: { kit: { slots: 1, color: '#d6d8db' } } }),

  // --- nVent Schroff --------------------------------------------------------------------
  seed('sc-varistar-fan-1u', { manufacturer: SC, model: 'Varistar Lüftereinschub 1U, 3 Lüfter', category: 'cooling', type: 'Lüftermodul', heightU: 1, depthMm: 300, weightKg: 3, powerW: 45, connectors: 'C14, Thermostat', mountType: 'ears', priceEur: 260, color: '#3b3f45', estimated: true }),
  seed('sc-shelf-1u-fixed', { manufacturer: SC, model: 'Geräteboden 1U, fest, 600 mm', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 600, weightKg: 4, mountType: 'shelf', priceEur: 75, color: '#3b3f45', estimated: true }),
  seed('sc-shelf-1u-tele', { manufacturer: SC, model: 'Geräteboden 1U, ausziehbar (Teleskop)', category: 'accessory', type: 'Fachboden', heightU: 1, depthMm: 600, weightKg: 6, mountType: 'shelf', priceEur: 190, color: '#3b3f45', extendable: 'shelf', connectors: 'Traglast 50 kg', estimated: true }),
  seed('sc-cable-1u', { manufacturer: SC, model: 'Kabelführungsblende 1U mit Bügeln', category: 'patch', type: 'Kabelmanager', heightU: 1, depthMm: 80, weightKg: 0.9, mountType: 'ears', priceEur: 55, color: '#3b3f45', estimated: true }),
  seed('sc-blank-1u', { manufacturer: SC, model: 'Frontplatte 1U', category: 'accessory', type: 'Blende', heightU: 1, depthMm: 3, weightKg: 0.3, mountType: 'ears', priceEur: 14, color: '#3b3f45', estimated: true }),
  seed('sc-dcdu-48v', { manufacturer: SC, model: 'Smart DCDU −48 V, 1U', category: 'power', type: 'PDU', heightU: 1, depthMm: 250, weightKg: 3, powerW: 10, networkPorts: 1, connectors: '10 Abgänge −48 V DC, Netzwerk', mountType: 'ears', priceEur: 1400, color: '#3b3f45', face: { display: true }, estimated: true }),
  seed('sc-lhx-4u', { manufacturer: SC, model: 'LHX Luft/Wasser-Wärmetauscher 4U, 7,5 kW', category: 'cooling', type: 'Lüftermodul', heightU: 4, depthMm: 700, weightKg: 40, powerW: 300, connectors: 'Kaltwasser Vor-/Rücklauf, C14, Thermostat', mountType: 'rails', priceEur: 6900, color: '#3b3f45', estimated: true }),
  seed('sc-europacpro-3u', { manufacturer: SC, model: 'EuropacPRO Baugruppenträger 3U, 84 TE', category: 'accessory', type: 'Baugruppenträger', heightU: 3, depthMm: 235, weightKg: 2.5, mountType: 'ears', priceEur: 180, color: '#b9bec5', material: 'Aluminium', estimated: true }),
  seed('sc-europacpro-6u', { manufacturer: SC, model: 'EuropacPRO Baugruppenträger 6U, 84 TE', category: 'accessory', type: 'Baugruppenträger', heightU: 6, depthMm: 235, weightKg: 4, mountType: 'ears', priceEur: 260, color: '#b9bec5', material: 'Aluminium', estimated: true }),

  // --- the t.amp (Thomann) -------------------------------------------------------------
  seed('tamp-tsa-4-700', { manufacturer: TA, model: 'TSA 4-700', category: 'audio', type: 'Endstufe', heightU: 2, widthMm: 482, depthMm: 370, weightKg: 10.4, powerW: 350, connectors: '4× XLR in, 4× Speakon out, Kaltgeräte', mountType: 'ears', priceEur: 398, color: '#1d1f22' }),
  seed('tamp-tsa-4-300', { manufacturer: TA, model: 'TSA 4-300', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 360, weightKg: 9, powerW: 200, connectors: '4× XLR in, 4× Speakon out', mountType: 'ears', priceEur: 299, color: '#1d1f22', estimated: true }),
  seed('tamp-e-400', { manufacturer: TA, model: 'E-400', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 308, weightKg: 7.5, powerW: 150, connectors: '2× XLR/Klinke in, 2× Speakon, Polklemmen', mountType: 'ears', priceEur: 169, color: '#1d1f22', estimated: true }),
  seed('tamp-e-800', { manufacturer: TA, model: 'E-800', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 375, weightKg: 11.3, powerW: 250, connectors: '2× XLR/Klinke in, 2× Speakon, Polklemmen', mountType: 'ears', priceEur: 219, color: '#1d1f22' }),
  seed('tamp-e-1200', { manufacturer: TA, model: 'E-1200', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 400, weightKg: 14, powerW: 350, connectors: '2× XLR/Klinke in, 2× Speakon, Polklemmen', mountType: 'ears', priceEur: 279, color: '#1d1f22', estimated: true }),
  seed('tamp-e-1500', { manufacturer: TA, model: 'E-1500', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 420, weightKg: 16, powerW: 450, connectors: '2× XLR/Klinke in, 2× Speakon, Polklemmen', mountType: 'ears', priceEur: 329, color: '#1d1f22', estimated: true }),
  seed('tamp-e4-130', { manufacturer: TA, model: 'E4-130', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 330, weightKg: 9, powerW: 150, connectors: '4× XLR in, 4× Speakon/Klemmen', mountType: 'ears', priceEur: 229, color: '#1d1f22', estimated: true }),
  seed('tamp-e4-250', { manufacturer: TA, model: 'E4-250', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 380, weightKg: 12, powerW: 260, connectors: '4× XLR in, 4× Speakon/Klemmen', mountType: 'ears', priceEur: 299, color: '#1d1f22', estimated: true }),
  seed('tamp-d4-500', { manufacturer: TA, model: 'D4-500', category: 'audio', type: 'Endstufe', heightU: 1, depthMm: 330, weightKg: 5, powerW: 280, connectors: '4× XLR in, 4× Speakon (Class D)', mountType: 'ears', priceEur: 349, color: '#1d1f22', estimated: true }),
  seed('tamp-quadro-500-dsp', { manufacturer: TA, model: 'Quadro 500 DSP', category: 'audio', type: 'Endstufe', heightU: 1, depthMm: 340, weightKg: 5.5, powerW: 300, networkPorts: 1, connectors: '4× XLR in, 4× Speakon, USB (DSP)', mountType: 'ears', priceEur: 479, color: '#1d1f22', face: { display: true }, estimated: true }),
  seed('tamp-s-75-mk2', { manufacturer: TA, model: 'S-75 MK II', category: 'audio', type: 'Endstufe', heightU: 1, depthMm: 290, weightKg: 5, powerW: 70, connectors: '2× XLR/Klinke in, 2× Speakon, Klemmen', mountType: 'ears', priceEur: 119, color: '#1d1f22', estimated: true }),
  seed('tamp-s-100-mk2', { manufacturer: TA, model: 'S-100 MK II', category: 'audio', type: 'Endstufe', heightU: 1, depthMm: 290, weightKg: 5.5, powerW: 90, connectors: '2× XLR/Klinke in, 2× Speakon, Klemmen', mountType: 'ears', priceEur: 139, color: '#1d1f22', estimated: true }),
  seed('tamp-s-150-mk2', { manufacturer: TA, model: 'S-150 MK II', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 310, weightKg: 7, powerW: 120, connectors: '2× XLR/Klinke in, 2× Speakon, Klemmen', mountType: 'ears', priceEur: 159, color: '#1d1f22', estimated: true }),
  seed('tamp-tsa-1400', { manufacturer: TA, model: 'TSA 1400', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 430, weightKg: 17, powerW: 400, connectors: '2× XLR in, 2× Speakon, Klemmen', mountType: 'ears', priceEur: 389, color: '#1d1f22', estimated: true }),
  seed('tamp-tsa-2200', { manufacturer: TA, model: 'TSA 2200', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 450, weightKg: 19, powerW: 600, connectors: '2× XLR in, 2× Speakon, Klemmen', mountType: 'ears', priceEur: 479, color: '#1d1f22', estimated: true }),
  seed('tamp-tsa-4000', { manufacturer: TA, model: 'TSA 4000', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 470, weightKg: 23, powerW: 1000, connectors: '2× XLR in, 2× Speakon, Klemmen, Starkstrom', mountType: 'ears', priceEur: 699, color: '#1d1f22', estimated: true }),
  seed('tamp-ta-1050-mkx', { manufacturer: TA, model: 'TA 1050 MK-X', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 400, weightKg: 13, powerW: 300, connectors: '2× XLR in, 2× Speakon', mountType: 'ears', priceEur: 299, color: '#1d1f22', estimated: true }),
  seed('tamp-ta-1400-mkx', { manufacturer: TA, model: 'TA 1400 MK-X', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 420, weightKg: 15, powerW: 400, connectors: '2× XLR in, 2× Speakon', mountType: 'ears', priceEur: 349, color: '#1d1f22', estimated: true }),
  seed('tamp-ta-2400-mkx', { manufacturer: TA, model: 'TA 2400 MK-X', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 450, weightKg: 18, powerW: 650, connectors: '2× XLR in, 2× Speakon', mountType: 'ears', priceEur: 449, color: '#1d1f22', estimated: true }),
  seed('tamp-proline-3000', { manufacturer: TA, model: 'Proline 3000', category: 'audio', type: 'Endstufe', heightU: 2, depthMm: 460, weightKg: 20, powerW: 800, connectors: '2× XLR in, 2× Speakon', mountType: 'ears', priceEur: 599, color: '#1d1f22', estimated: true }),

  // --- Einzelprodukte -------------------------------------------------------------------
  seed('fungen-rta-31', { manufacturer: 'Fun Generation', model: 'RTA-31 Echtzeit-Analyzer', category: 'audio', type: 'Analyzer', heightU: 1, depthMm: 130, weightKg: 1.5, powerW: 10, connectors: 'XLR/Cinch in, Messmikrofon, Netzteil', mountType: 'ears', priceEur: 119, color: '#1d1f22' }),
  seed('tracks-srl-4', { manufacturer: 'the t.racks', model: 'SRL-4 Solid Rack Light RGBW', category: 'audio', type: 'Rack-Leuchte', heightU: 1, widthMm: 485, depthMm: 60, weightKg: 0.9, powerW: 12, connectors: 'DC 12 V / 1 A, Dimmer', mountType: 'ears', priceEur: 39, color: '#1d1f22' }),
]
