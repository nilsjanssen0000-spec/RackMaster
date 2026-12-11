import type { DriveSpec, HardwareModel, PartKind } from '../domain/types'

/**
 * Laufwerke (HDD/SSD) und Einbaukomponenten (CPU, RAM, GPU, Netzwerkkarten, HBA) für bearbeitbare
 * Server- und Speichergehäuse. Kapazitäten, Bauformen, Schnittstellen und Kerne/TDP folgen den
 * Modellbezeichnungen der Hersteller. Leistung (typischer Betrieb), Gewicht und Preise sind gerundete
 * Planungs-Richtwerte und daher als geschätzt markiert (`estimated: true`).
 */

type DriveSeed = { manufacturer: string; model: string; powerW: number; priceEur: number; specs?: string }

const drive = (id: string, spec: DriveSpec, s: DriveSeed): HardwareModel => ({
  id,
  category: 'storage',
  type: spec.kind === 'HDD' ? 'Festplatte (HDD)' : spec.iface === 'NVMe' ? 'NVMe-SSD' : 'SSD',
  heightU: 0,
  widthMm: spec.form === '3.5' ? 102 : spec.form === '2.5' ? 70 : 22,
  depthMm: spec.form === '3.5' ? 147 : spec.form === '2.5' ? 100 : 80,
  weightKg: spec.form === '3.5' ? 0.67 : spec.form === '2.5' ? (spec.kind === 'HDD' ? 0.2 : 0.09) : 0.01,
  networkPorts: 0,
  connectors: spec.iface === 'NVMe' ? (spec.form === 'm2' ? 'M.2 M-Key, PCIe' : 'U.2/U.3, PCIe') : spec.iface,
  color: spec.kind === 'HDD' ? '#3a3d42' : '#1c1d21',
  material: spec.kind === 'HDD' ? 'Aluminium' : 'Kunststoff/Aluminium',
  mountType: 'module',
  drive: spec,
  estimated: true,
  ...s,
})

const H35 = (tb: number, iface: 'SATA' | 'SAS' = 'SATA'): DriveSpec => ({ form: '3.5', capacityTB: tb, kind: 'HDD', iface })
const S25 = (tb: number, iface: 'SATA' | 'SAS' | 'NVMe' = 'SATA', kind: 'SSD' | 'HDD' = 'SSD'): DriveSpec => ({ form: '2.5', capacityTB: tb, kind, iface })
const M2 = (tb: number): DriveSpec => ({ form: 'm2', capacityTB: tb, kind: 'SSD', iface: 'NVMe' })

export const DRIVE_CATALOG: HardwareModel[] = [
  // 3,5"-Festplatten
  drive('hdd-seagate-exos-m-30', H35(30), { manufacturer: 'Seagate', model: 'Exos M 30 TB', powerW: 9.5, priceEur: 640, specs: 'HAMR (Mozaic 3+), 7.200 U/min, 6 Gbit/s' }),
  drive('hdd-seagate-exos-x24-24', H35(24), { manufacturer: 'Seagate', model: 'Exos X24 24 TB', powerW: 9.4, priceEur: 470, specs: '7.200 U/min, 512 MB Cache, 6 Gbit/s' }),
  drive('hdd-seagate-exos-x24-24-sas', H35(24, 'SAS'), { manufacturer: 'Seagate', model: 'Exos X24 24 TB SAS', powerW: 9.8, priceEur: 490, specs: '7.200 U/min, 12 Gbit/s SAS' }),
  drive('hdd-seagate-exos-x20-20', H35(20), { manufacturer: 'Seagate', model: 'Exos X20 20 TB', powerW: 9.4, priceEur: 380, specs: '7.200 U/min, 256 MB Cache' }),
  drive('hdd-seagate-ironwolf-pro-24', H35(24), { manufacturer: 'Seagate', model: 'IronWolf Pro 24 TB', powerW: 7.8, priceEur: 520, specs: 'NAS, 7.200 U/min, 512 MB Cache' }),
  drive('hdd-seagate-ironwolf-12', H35(12), { manufacturer: 'Seagate', model: 'IronWolf 12 TB', powerW: 7.0, priceEur: 260, specs: 'NAS, 7.200 U/min' }),
  drive('hdd-wd-hc580-24', H35(24), { manufacturer: 'Western Digital', model: 'Ultrastar DC HC580 24 TB', powerW: 7.2, priceEur: 480, specs: 'CMR, 7.200 U/min, Helium' }),
  drive('hdd-wd-hc570-22', H35(22), { manufacturer: 'Western Digital', model: 'Ultrastar DC HC570 22 TB', powerW: 7.0, priceEur: 430, specs: 'CMR, 7.200 U/min, Helium' }),
  drive('hdd-wd-red-pro-24', H35(24), { manufacturer: 'Western Digital', model: 'WD Red Pro 24 TB', powerW: 8.8, priceEur: 540, specs: 'NAS, 7.200 U/min' }),
  drive('hdd-wd-red-plus-12', H35(12), { manufacturer: 'Western Digital', model: 'WD Red Plus 12 TB', powerW: 6.5, priceEur: 270, specs: 'NAS, CMR, 7.200 U/min' }),
  drive('hdd-toshiba-mg11-24', H35(24), { manufacturer: 'Toshiba', model: 'MG11 24 TB', powerW: 8.7, priceEur: 450, specs: 'Enterprise, 7.200 U/min, Helium' }),
  drive('hdd-toshiba-mg10-22', H35(22), { manufacturer: 'Toshiba', model: 'MG10 22 TB', powerW: 8.5, priceEur: 410, specs: 'Enterprise, 7.200 U/min, Helium' }),
  drive('hdd-toshiba-n300-18', H35(18), { manufacturer: 'Toshiba', model: 'N300 18 TB', powerW: 8.0, priceEur: 340, specs: 'NAS, 7.200 U/min' }),
  // 2,5"-Festplatte (SAS, 10.000 U/min)
  drive('hdd-seagate-exos-10e2400-24', S25(2.4, 'SAS', 'HDD'), { manufacturer: 'Seagate', model: 'Exos 10E2400 2,4 TB SAS', powerW: 6.0, priceEur: 260, specs: '10.000 U/min, 12 Gbit/s SAS' }),
  // 2,5"-SSD SATA/SAS
  drive('ssd-samsung-pm893-384', S25(3.84), { manufacturer: 'Samsung', model: 'PM893 3,84 TB', powerW: 3.0, priceEur: 330, specs: 'Datacenter-SSD, SATA 6 Gbit/s' }),
  drive('ssd-samsung-pm893-768', S25(7.68), { manufacturer: 'Samsung', model: 'PM893 7,68 TB', powerW: 3.3, priceEur: 640, specs: 'Datacenter-SSD, SATA 6 Gbit/s' }),
  drive('ssd-samsung-870evo-4', S25(4), { manufacturer: 'Samsung', model: '870 EVO 4 TB', powerW: 3.0, priceEur: 300, specs: 'SATA 6 Gbit/s' }),
  drive('ssd-micron-5400pro-768', S25(7.68), { manufacturer: 'Micron', model: '5400 PRO 7,68 TB', powerW: 3.5, priceEur: 680, specs: 'Datacenter-SSD, SATA 6 Gbit/s' }),
  drive('ssd-kingston-dc600m-768', S25(7.68), { manufacturer: 'Kingston', model: 'DC600M 7,68 TB', powerW: 3.5, priceEur: 620, specs: 'Datacenter-SSD, SATA 6 Gbit/s' }),
  drive('ssd-crucial-mx500-4', S25(4), { manufacturer: 'Crucial', model: 'MX500 4 TB', powerW: 2.5, priceEur: 260, specs: 'SATA 6 Gbit/s' }),
  drive('ssd-kioxia-pm7r-768', S25(7.68, 'SAS'), { manufacturer: 'Kioxia', model: 'PM7-R 7,68 TB SAS', powerW: 9.0, priceEur: 1500, specs: 'SAS 24 Gbit/s' }),
  // 2,5"-NVMe (U.2/U.3)
  drive('ssd-samsung-pm9a3-768', S25(7.68, 'NVMe'), { manufacturer: 'Samsung', model: 'PM9A3 7,68 TB U.2', powerW: 13, priceEur: 900, specs: 'PCIe 4.0 x4' }),
  drive('ssd-micron-7450pro-768', S25(7.68, 'NVMe'), { manufacturer: 'Micron', model: '7450 PRO 7,68 TB U.3', powerW: 14, priceEur: 880, specs: 'PCIe 4.0 x4' }),
  drive('ssd-kioxia-cd8pr-1536', S25(15.36, 'NVMe'), { manufacturer: 'Kioxia', model: 'CD8P-R 15,36 TB U.2', powerW: 18, priceEur: 1900, specs: 'PCIe 5.0 x4' }),
  drive('ssd-solidigm-p5336-6144', S25(61.44, 'NVMe'), { manufacturer: 'Solidigm', model: 'D5-P5336 61,44 TB U.2', powerW: 24, priceEur: 6800, specs: 'QLC, PCIe 4.0 x4' }),
  // M.2-NVMe
  drive('m2-samsung-990pro-4', M2(4), { manufacturer: 'Samsung', model: '990 PRO 4 TB', powerW: 6.5, priceEur: 330, specs: 'M.2 2280, PCIe 4.0 x4' }),
  drive('m2-samsung-9100pro-4', M2(4), { manufacturer: 'Samsung', model: '9100 PRO 4 TB', powerW: 8.0, priceEur: 450, specs: 'M.2 2280, PCIe 5.0 x4' }),
  drive('m2-wd-sn850x-4', M2(4), { manufacturer: 'Western Digital', model: 'WD_BLACK SN850X 4 TB', powerW: 6.5, priceEur: 290, specs: 'M.2 2280, PCIe 4.0 x4' }),
  drive('m2-wd-red-sn700-4', M2(4), { manufacturer: 'Western Digital', model: 'WD Red SN700 4 TB', powerW: 5.5, priceEur: 330, specs: 'NAS-Cache, M.2 2280, PCIe 3.0 x4' }),
  drive('m2-crucial-t705-4', M2(4), { manufacturer: 'Crucial', model: 'T705 4 TB', powerW: 9.0, priceEur: 480, specs: 'M.2 2280, PCIe 5.0 x4' }),
  drive('m2-kingston-kc3000-4', M2(4), { manufacturer: 'Kingston', model: 'KC3000 4 TB', powerW: 7.0, priceEur: 300, specs: 'M.2 2280, PCIe 4.0 x4' }),
  drive('m2-seagate-ironwolf525-2', M2(2), { manufacturer: 'Seagate', model: 'IronWolf 525 2 TB', powerW: 5.0, priceEur: 200, specs: 'NAS-Cache, M.2 2280, PCIe 4.0 x4' }),
  drive('m2-micron-7450pro-096', M2(0.96), { manufacturer: 'Micron', model: '7450 PRO 960 GB M.2', powerW: 7.0, priceEur: 180, specs: 'Boot-SSD, M.2 22110, PCIe 4.0' }),
]

type PartSeed = { manufacturer: string; model: string; powerW: number; priceEur: number; specs: string; weightKg?: number; networkPorts?: number; sizeGB?: number }

const part = (id: string, kind: PartKind, s: PartSeed): HardwareModel => {
  const { sizeGB, weightKg, networkPorts, ...rest } = s
  return {
    id,
    category: kind === 'nic' ? 'network' : 'server',
    type: kind === 'cpu' ? 'Prozessor' : kind === 'ram' ? 'Arbeitsspeicher' : kind === 'gpu' ? 'Grafikkarte' : kind === 'nic' ? 'Netzwerkkarte' : 'HBA/RAID-Controller',
    heightU: 0,
    widthMm: kind === 'ram' ? 133 : kind === 'cpu' ? 77 : 168,
    depthMm: kind === 'ram' ? 31 : kind === 'cpu' ? 57 : 111,
    weightKg: weightKg ?? (kind === 'ram' ? 0.03 : kind === 'cpu' ? 0.1 : 0.3),
    networkPorts: networkPorts ?? 0,
    connectors: kind === 'ram' ? 'DIMM' : kind === 'cpu' ? 'Sockel' : 'PCIe',
    color: '#1f2a24',
    material: 'Leiterplatte',
    mountType: 'module',
    part: { kind, sizeGB },
    estimated: true,
    ...rest,
  }
}

export const PART_CATALOG: HardwareModel[] = [
  // Prozessoren (TDP als Leistung)
  part('cpu-intel-xeon-silver-4410y', 'cpu', { manufacturer: 'Intel', model: 'Xeon Silver 4410Y', powerW: 150, priceEur: 750, specs: '12 Kerne, 2,0 GHz, LGA4677' }),
  part('cpu-intel-xeon-gold-6430', 'cpu', { manufacturer: 'Intel', model: 'Xeon Gold 6430', powerW: 270, priceEur: 2100, specs: '32 Kerne, 2,1 GHz, LGA4677' }),
  part('cpu-intel-xeon-platinum-8480p', 'cpu', { manufacturer: 'Intel', model: 'Xeon Platinum 8480+', powerW: 350, priceEur: 9500, specs: '56 Kerne, 2,0 GHz, LGA4677' }),
  part('cpu-amd-epyc-4464p', 'cpu', { manufacturer: 'AMD', model: 'EPYC 4464P', powerW: 65, priceEur: 450, specs: '12 Kerne, 3,7 GHz, AM5' }),
  part('cpu-amd-epyc-9124', 'cpu', { manufacturer: 'AMD', model: 'EPYC 9124', powerW: 200, priceEur: 1100, specs: '16 Kerne, 3,0 GHz, SP5' }),
  part('cpu-amd-epyc-9354', 'cpu', { manufacturer: 'AMD', model: 'EPYC 9354', powerW: 280, priceEur: 3200, specs: '32 Kerne, 3,25 GHz, SP5' }),
  part('cpu-amd-epyc-9654', 'cpu', { manufacturer: 'AMD', model: 'EPYC 9654', powerW: 360, priceEur: 9000, specs: '96 Kerne, 2,4 GHz, SP5' }),
  // Arbeitsspeicher
  part('ram-kingston-ddr5-16', 'ram', { manufacturer: 'Kingston', model: 'Server Premier DDR5-4800 ECC RDIMM 16 GB', powerW: 4, priceEur: 90, specs: 'DDR5 RDIMM, ECC', sizeGB: 16 }),
  part('ram-samsung-ddr5-32', 'ram', { manufacturer: 'Samsung', model: 'DDR5-4800 ECC RDIMM 32 GB', powerW: 5, priceEur: 160, specs: 'DDR5 RDIMM, ECC', sizeGB: 32 }),
  part('ram-micron-ddr5-64', 'ram', { manufacturer: 'Micron', model: 'DDR5-5600 ECC RDIMM 64 GB', powerW: 7, priceEur: 320, specs: 'DDR5 RDIMM, ECC', sizeGB: 64 }),
  part('ram-skhynix-ddr5-128', 'ram', { manufacturer: 'SK hynix', model: 'DDR5-4800 ECC RDIMM 128 GB', powerW: 10, priceEur: 750, specs: 'DDR5 RDIMM, ECC', sizeGB: 128 }),
  // Grafik- und Beschleunigerkarten
  part('gpu-nvidia-l4', 'gpu', { manufacturer: 'NVIDIA', model: 'L4 24 GB', powerW: 72, priceEur: 2600, specs: 'PCIe 4.0 x16, einfache Bauhöhe, passiv', weightKg: 0.5 }),
  part('gpu-nvidia-l40s', 'gpu', { manufacturer: 'NVIDIA', model: 'L40S 48 GB', powerW: 350, priceEur: 8500, specs: 'PCIe 4.0 x16, doppelte Breite, passiv', weightKg: 1.3 }),
  part('gpu-nvidia-h100-pcie', 'gpu', { manufacturer: 'NVIDIA', model: 'H100 PCIe 80 GB', powerW: 350, priceEur: 28000, specs: 'PCIe 5.0 x16, doppelte Breite, passiv', weightKg: 1.7 }),
  part('gpu-nvidia-rtx6000-ada', 'gpu', { manufacturer: 'NVIDIA', model: 'RTX 6000 Ada 48 GB', powerW: 300, priceEur: 7500, specs: 'PCIe 4.0 x16, doppelte Breite, Lüfter', weightKg: 1.2 }),
  part('gpu-amd-mi210', 'gpu', { manufacturer: 'AMD', model: 'Instinct MI210 64 GB', powerW: 300, priceEur: 9000, specs: 'PCIe 4.0 x16, doppelte Breite, passiv', weightKg: 1.3 }),
  // Netzwerkkarten
  part('nic-intel-x710-da4', 'nic', { manufacturer: 'Intel', model: 'X710-DA4 4× 10GbE SFP+', powerW: 7, priceEur: 420, specs: 'PCIe 3.0 x8', networkPorts: 4 }),
  part('nic-intel-e810-xxvda2', 'nic', { manufacturer: 'Intel', model: 'E810-XXVDA2 2× 25GbE SFP28', powerW: 15, priceEur: 450, specs: 'PCIe 4.0 x8', networkPorts: 2 }),
  part('nic-broadcom-57414', 'nic', { manufacturer: 'Broadcom', model: 'BCM57414 2× 25GbE SFP28', powerW: 10, priceEur: 380, specs: 'PCIe 3.0 x8', networkPorts: 2 }),
  part('nic-nvidia-cx6dx-100', 'nic', { manufacturer: 'NVIDIA', model: 'ConnectX-6 Dx 2× 100GbE QSFP56', powerW: 25, priceEur: 1400, specs: 'PCIe 4.0 x16', networkPorts: 2 }),
  // HBA / RAID-Controller
  part('hba-broadcom-9500-16i', 'hba', { manufacturer: 'Broadcom', model: 'HBA 9500-16i', powerW: 10, priceEur: 600, specs: '16 interne Ports SAS/SATA/NVMe, PCIe 4.0' }),
  part('raid-broadcom-9560-16i', 'hba', { manufacturer: 'Broadcom', model: 'MegaRAID 9560-16i', powerW: 16, priceEur: 1200, specs: 'RAID 0/1/5/6/10, 8 GB Cache, PCIe 4.0' }),
]
