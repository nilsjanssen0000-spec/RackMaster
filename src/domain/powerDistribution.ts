import { deviceHw } from './modules'
import { cableKind, nextCableNumber, portUsage, portsFor } from './cabling'
import type { HardwareLookup } from './rackLogic'
import { deviceName } from './rackLogic'
import type { Cable, HardwareModel, PlacedDevice, Rack } from './types'
import { FEED_NAMES } from './types'

export function isPowerSource(hw: HardwareModel | undefined): boolean {
  return !!hw && hw.category === 'power' && /pdu|usv|verteiler/i.test(hw.type)
}

export interface SourceLoad {
  device: PlacedDevice
  name: string
  feed: number
  outlets: { port: string; consumer?: PlacedDevice; consumerName?: string; cable?: Cable }[]
  usedOutlets: number
  /** Last im Normalbetrieb (Verbraucher auf alle angeschlossenen Netzteile verteilt) */
  loadW: number
}

export interface FeedLoad {
  feed: number
  name: string
  capacityW: number
  /** Last im Normalbetrieb */
  normalW: number
  /** Last, wenn alle anderen Einspeisungen ausfallen (nur Verbraucher, die an dieser Einspeisung hängen) */
  failoverW: number
}

export interface Distribution {
  sources: SourceLoad[]
  feeds: FeedLoad[]
  /** Verbraucher ohne Stromkabel */
  unconnected: PlacedDevice[]
  /** Verbraucher, die bei Redundanz nur an einer Einspeisung hängen */
  singleFeed: PlacedDevice[]
  /** Last, die über Kabel einer Quelle zugeordnet ist */
  connectedW: number
  warnings: string[]
}

const fmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })

/** PDU-/USV-Verteilung aus den Stromkabeln des Schranks */
export function computeDistribution(rack: Rack, lookup: HardwareLookup): Distribution {
  const p = rack.power
  const feedCount = Math.max(1, Math.min(FEED_NAMES.length, Math.floor(p.feeds)))
  const byId = new Map(rack.devices.map((d) => [d.id, d]))
  const sourceDevices = rack.devices.filter((d) => isPowerSource(lookup(d.hardwareId)))
  const sourceIds = new Set(sourceDevices.map((d) => d.id))
  const powerCables = (rack.cables ?? []).filter((c) => cableKind(c) === 'power')

  // Verbraucher → Quellen, an denen er hängt
  const links = new Map<string, { source: PlacedDevice; cable: Cable; port: string }[]>()
  for (const c of powerCables) {
    const [src, dst] = sourceIds.has(c.from.deviceId) && !sourceIds.has(c.to.deviceId) ? [c.from, c.to]
      : sourceIds.has(c.to.deviceId) && !sourceIds.has(c.from.deviceId) ? [c.to, c.from] : [null, null]
    if (!src || !dst) continue
    const source = byId.get(src.deviceId)
    if (!source) continue
    links.set(dst.deviceId, [...(links.get(dst.deviceId) ?? []), { source, cable: c, port: src.port }])
  }

  const feedOf = (d: PlacedDevice) => Math.min(feedCount - 1, Math.max(0, d.powerFeed ?? 0))
  const sourceLoad = new Map<string, number>()
  const feedNormal = Array.from({ length: feedCount }, () => 0)
  const feedFailover = Array.from({ length: feedCount }, () => 0)
  const unconnected: PlacedDevice[] = []
  const singleFeed: PlacedDevice[] = []
  let connectedW = 0

  for (const d of rack.devices) {
    const hw = deviceHw(d, lookup)
    if (!hw || hw.powerW <= 0 || sourceIds.has(d.id)) continue
    const l = links.get(d.id) ?? []
    if (!l.length) { unconnected.push(d); continue }
    connectedW += hw.powerW
    const share = hw.powerW / l.length
    for (const x of l) {
      sourceLoad.set(x.source.id, (sourceLoad.get(x.source.id) ?? 0) + share)
      feedNormal[feedOf(x.source)] += share
    }
    const feeds = new Set(l.map((x) => feedOf(x.source)))
    for (const f of feeds) feedFailover[f] += hw.powerW
    if (p.redundant && feedCount >= 2 && feeds.size < 2) singleFeed.push(d)
  }

  const used = portUsage(powerCables)
  const sources: SourceLoad[] = sourceDevices.map((d) => {
    const hw = deviceHw(d, lookup)
    const outlets = portsFor(hw, 'power').filter((port) => port.startsWith('OUT')).map((port) => {
      const cable = used.get(`${d.id}#${port}`)
      const otherEnd = cable ? (cable.from.deviceId === d.id ? cable.to : cable.from) : undefined
      const consumer = otherEnd ? byId.get(otherEnd.deviceId) : undefined
      return { port, cable, consumer, consumerName: consumer ? `${deviceName(consumer, lookup(consumer.hardwareId))} · ${otherEnd!.port}` : undefined }
    })
    return { device: d, name: deviceName(d, hw), feed: feedOf(d), outlets, usedOutlets: outlets.filter((o) => o.cable).length, loadW: sourceLoad.get(d.id) ?? 0 }
  })

  const capacityW = Math.max(0, p.voltage * p.ampsPerFeed)
  const feeds: FeedLoad[] = feedNormal.map((normalW, i) => ({ feed: i, name: FEED_NAMES[i], capacityW, normalW, failoverW: feedFailover[i] }))

  const warnings: string[] = []
  if (!sourceDevices.length) warnings.push('Keine PDU oder USV im Schrank. Für die Verteilung eine PDU aus der Hardware Library einbauen.')
  for (const f of feeds) {
    if (f.normalW > f.capacityW) warnings.push(`Einspeisung ${f.name}: ${fmt.format(f.normalW)} W im Normalbetrieb überschreiten ${fmt.format(f.capacityW)} W.`)
    else if (p.redundant && feedCount >= 2 && f.failoverW > f.capacityW) {
      warnings.push(`Einspeisung ${f.name}: Fällt die andere Seite aus, müsste sie ${fmt.format(f.failoverW)} W tragen, abgesichert sind ${fmt.format(f.capacityW)} W.`)
    }
  }
  if (p.redundant && feedCount >= 2 && sourceDevices.length && new Set(sourceDevices.map(feedOf)).size < 2) {
    warnings.push('A/B-Redundanz geplant, aber alle PDUs/USVs hängen an derselben Einspeisung.')
  }
  if (singleFeed.length) warnings.push(`${singleFeed.length} Gerät(e) hängen nur an einer Einspeisung: ${singleFeed.map((d) => deviceName(d, lookup(d.hardwareId))).slice(0, 4).join(', ')}${singleFeed.length > 4 ? ' …' : ''}`)
  if (unconnected.length) warnings.push(`${unconnected.length} Verbraucher ohne Stromkabel.`)
  return { sources, feeds, unconnected, singleFeed, connectedW, warnings }
}

/**
 * Schlägt Stromkabel für alle noch nicht angeschlossenen Verbraucher vor:
 * Netzteil 1 an eine Quelle der Einspeisung A, Netzteil 2 an eine Quelle der Einspeisung B (falls vorhanden),
 * jeweils an die freie Steckdose der am wenigsten belasteten Quelle.
 */
export function autoDistribute(rack: Rack, lookup: HardwareLookup): Cable[] {
  const dist = computeDistribution(rack, lookup)
  if (!dist.sources.length) return []
  const all = [...(rack.cables ?? [])]
  const used = portUsage(all)
  const load = new Map(dist.sources.map((s) => [s.device.id, s.loadW]))
  const out: Cable[] = []
  for (const d of [...dist.unconnected].sort((a, b) => b.positionU - a.positionU)) {
    const hw = deviceHw(d, lookup)
    const psus = portsFor(hw, 'power').filter((p) => !used.has(`${d.id}#${p}`))
    const usedFeeds = new Set<number>()
    for (const psu of psus) {
      const candidates = dist.sources
        .filter((s) => s.outlets.some((o) => !used.has(`${s.device.id}#${o.port}`)))
        .sort((a, b) => Number(usedFeeds.has(a.feed)) - Number(usedFeeds.has(b.feed)) || a.feed - b.feed || (load.get(a.device.id) ?? 0) - (load.get(b.device.id) ?? 0))
      const src = candidates[0]
      if (!src) break
      const outlet = src.outlets.find((o) => !used.has(`${src.device.id}#${o.port}`))!
      const cable: Cable = {
        id: crypto.randomUUID(), number: nextCableNumber([...all, ...out]), type: 'power', color: '#3a3a3a',
        from: { deviceId: src.device.id, port: outlet.port }, to: { deviceId: d.id, port: psu },
        route: 'hinten, automatisch zugeordnet',
      }
      out.push(cable)
      used.set(`${src.device.id}#${outlet.port}`, cable)
      used.set(`${d.id}#${psu}`, cable)
      usedFeeds.add(src.feed)
      load.set(src.device.id, (load.get(src.device.id) ?? 0) + (hw?.powerW ?? 0) / psus.length)
    }
  }
  return out
}
