import type { MouseEvent } from 'react'
import { useRef, useState } from 'react'

export interface Point { t: number; v: number }
export interface Threshold { value: number; label: string; level: 'warn' | 'critical' }

const W = 560
const H = 190
const M = { l: 44, r: 12, t: 12, b: 24 }
const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1
  const raw = span / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 1000) / 1000)
  return out
}

/** Einfaches Liniendiagramm für eine Messgröße mit Grenzwertlinien und Hover-Tooltip */
export function LineChart({ points, unit, thresholds = [], from, to, label, formatX, xTickValues }: {
  points: Point[]; unit: string; thresholds?: Threshold[]; from: number; to: number; label: string
  /** Eigene Beschriftung der x-Achse (Standard: Datum/Uhrzeit) */
  formatX?: (t: number) => string
  xTickValues?: number[]
}) {
  const ref = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<Point | null>(null)
  if (!points.length) return <div className="chart-empty muted">Keine Werte im Zeitraum.</div>

  const vals = points.map((p) => p.v)
  const visibleTh = thresholds.filter((th) => {
    const lo = Math.min(...vals)
    const hi = Math.max(...vals)
    const pad = (hi - lo || Math.abs(hi) || 1) * 0.6
    return th.value >= lo - pad && th.value <= hi + pad
  })
  let lo = Math.min(...vals, ...visibleTh.map((t) => t.value))
  let hi = Math.max(...vals, ...visibleTh.map((t) => t.value))
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.1
  lo -= pad
  hi += pad
  const ticks = niceTicks(lo, hi)
  lo = Math.min(lo, ticks[0])
  hi = Math.max(hi, ticks[ticks.length - 1])
  const span = Math.max(1, to - from)
  const x = (t: number) => M.l + ((t - from) / span) * (W - M.l - M.r)
  const y = (v: number) => M.t + (1 - (v - lo) / (hi - lo || 1)) * (H - M.t - M.b)

  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const days = span > 2 * 86_400_000
  const xTicks: number[] = []
  const step = days ? Math.ceil(span / 86_400_000 / 7) * 86_400_000 : 6 * 3_600_000
  const first = new Date(from)
  if (days) first.setHours(24, 0, 0, 0)
  else first.setHours(Math.ceil(first.getHours() / 6) * 6, 0, 0, 0)
  if (xTickValues) xTicks.push(...xTickValues)
  else for (let t = first.getTime(); t <= to; t += step) xTicks.push(t)
  const fmtX = (t: number) => formatX ? formatX(t) : (days ? new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))

  const onMove = (e: MouseEvent) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const t = from + ((((e.clientX - box.left) / box.width) * W - M.l) / (W - M.l - M.r)) * span
    let best = points[0]
    for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p
    setHover(best)
  }

  return (
    <div className="chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={M.l - 6} y={y(v) + 3} className="chart-tick" textAnchor="end">{nf.format(v)}</text>
          </g>
        ))}
        {xTicks.map((t) => <text key={t} x={x(t)} y={H - 6} className="chart-tick" textAnchor="middle">{fmtX(t)}</text>)}
        {visibleTh.map((th) => (
          <g key={`${th.level}-${th.value}`} className={`chart-th ${th.level}`}>
            <line x1={M.l} x2={W - M.r} y1={y(th.value)} y2={y(th.value)} />
            <text x={W - M.r - 2} y={y(th.value) - 4} textAnchor="end">{th.label}</text>
          </g>
        ))}
        <path d={d} className="chart-line" />
        {hover && (
          <g>
            <line x1={x(hover.t)} x2={x(hover.t)} y1={M.t} y2={H - M.b} className="chart-cross" />
            <circle cx={x(hover.t)} cy={y(hover.v)} r={4} className="chart-dot" />
          </g>
        )}
      </svg>
      {hover && (
        <div className="chart-tip" style={{ left: `${(x(hover.t) / W) * 100}%` }}>
          <b>{nf.format(hover.v)} {unit}</b>
          <span>{formatX ? formatX(hover.t) : new Date(hover.t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      )}
    </div>
  )
}
