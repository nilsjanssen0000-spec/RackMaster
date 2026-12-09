import { useEffect, useMemo, useRef, useState } from 'react'
import { NAV } from '../lib/nav'
import { navigate } from '../lib/router'
import { useRackStore } from '../store/useRackStore'
import { Icon } from './Icon'

interface Entry { key: string; label: string; hint: string; icon: string; run: () => void }

/** Schnellsuche (Strg/⌘ + K): Module und Schränke direkt anspringen. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const racks = useRackStore((s) => s.racks)
  const setActive = useRackStore((s) => s.setActiveRack)
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const entries = useMemo<Entry[]>(() => [
    ...NAV.map((n) => ({ key: `v-${n.id}`, label: n.label, hint: n.hint, icon: n.id, run: () => navigate(n.id) })),
    ...racks.map((r) => ({ key: `r-${r.id}`, label: r.name, hint: `Schrank öffnen · ${r.location || 'ohne Standort'}`, icon: 'designer', run: () => { setActive(r.id); navigate('designer') } })),
  ], [racks, setActive])

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? entries.filter((e) => `${e.label} ${e.hint}`.toLowerCase().includes(t)) : entries
  }, [entries, q])

  useEffect(() => { input.current?.focus() }, [])

  const run = (e?: Entry) => { if (!e) return; e.run(); onClose() }

  return (
    <div className="modal-backdrop palette-backdrop" onMouseDown={onClose}>
      <div className="cmdk" role="dialog" aria-label="Schnellsuche" onMouseDown={(e) => e.stopPropagation()}>
        <div className="cmdk-input">
          <Icon name="search" />
          <input
            ref={input}
            value={q}
            placeholder="Modul oder Schrank suchen…"
            onChange={(e) => { setQ(e.target.value); setIdx(0) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(list.length - 1, i + 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)) }
              if (e.key === 'Enter') run(list[idx])
              if (e.key === 'Escape') onClose()
            }}
            aria-label="Suchbegriff"
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="cmdk-list" role="listbox">
          {list.length === 0 && <li className="cmdk-empty">Keine Treffer.</li>}
          {list.map((e, i) => (
            <li key={e.key} role="option" aria-selected={i === idx}>
              <button type="button" className={i === idx ? 'active' : ''} onMouseEnter={() => setIdx(i)} onClick={() => run(e)}>
                <Icon name={e.icon} />
                <span className="cmdk-label">{e.label}</span>
                <span className="cmdk-hint">{e.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
