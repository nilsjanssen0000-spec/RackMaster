import type { HardwareLookup } from './rackLogic'
import { deviceHw } from './modules'
import { deviceStorage, isChassis } from './drives'
import { CATEGORY_LABELS, INVENTORY_STATUS_LABELS } from './types'
import type { PlacedDevice } from './types'
import { fmt1, fmtEur, fmtInt } from '../lib/format'

/** Inhalt des Info-Pop-ups beim Verweilen mit der Maus auf einem Gerät (Nils' Wunsch 2026-12-12) */
export interface DeviceInfo {
  title: string
  subtitle: string
  rows: [string, string][]
  note?: string
}

export function deviceInfo(d: PlacedDevice, lookup: HardwareLookup): DeviceInfo | null {
  const base = lookup(d.hardwareId)
  const hw = deviceHw(d, lookup)
  if (!base || !hw) return null
  const name = `${base.manufacturer} ${base.model}`
  const rows: [string, string][] = []
  rows.push(['Typ', `${CATEGORY_LABELS[base.category] ?? base.category} · ${base.type}`])
  rows.push(['Position', base.heightU > 0 ? `U${d.positionU}${base.heightU > 1 ? `–U${d.positionU + base.heightU - 1}` : ''} (${base.heightU} HE)` : '0 HE (seitlich)'])
  rows.push(['Leistung', `${fmtInt(hw.powerW)} W`])
  rows.push(['Gewicht', `${fmt1(hw.weightKg)} kg`])
  rows.push(['Tiefe', `${fmtInt(hw.depthMm)} mm`])
  if (hw.networkPorts) rows.push(['Netzwerk-Ports', `${hw.networkPorts}`])
  if (isChassis(base)) {
    const st = deviceStorage(d, lookup)
    if (st.bays > 0 || st.rawTB > 0) {
      rows.push(['Laufwerke', st.hdd + st.ssd ? `${st.hdd} HDD, ${st.ssd} SSD · ${st.usedBays}/${st.bays} Schächte` : `keine · ${st.bays} Schächte frei`])
      if (st.rawTB > 0) rows.push(['Kapazität', `${fmt1(st.usableTB)} TB nutzbar, ${fmt1(st.rawTB)} TB roh${st.utilization !== null ? `, ${Math.round(st.utilization * 100)} % belegt` : ''}`])
    }
  }
  if (d.network?.ipAddress) rows.push(['IP-Adresse', d.network.ipAddress])
  if (d.network?.vlans?.length) rows.push(['VLAN', d.network.vlans.join(', ')])
  if (d.inventory?.status) rows.push(['Status', INVENTORY_STATUS_LABELS[d.inventory.status]])
  if (d.inventory?.serialNumber) rows.push(['Seriennummer', d.inventory.serialNumber])
  const price = d.inventory?.priceEur ?? hw.priceEur
  if (price) rows.push(['Preis', fmtEur(price)])
  if (base.connectors) rows.push(['Anschlüsse', base.connectors])
  return {
    title: d.label && d.label !== name ? d.label : name,
    subtitle: d.label && d.label !== name ? name : base.specs ?? '',
    rows,
    note: base.estimated ? 'Werte geschätzt' : undefined,
  }
}
