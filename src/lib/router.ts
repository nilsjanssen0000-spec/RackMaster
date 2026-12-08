import { useSyncExternalStore } from 'react'

export type ViewId =
  | 'dashboard'
  | 'designer'
  | 'rack-library'
  | 'hardware'
  | 'network'
  | 'power'
  | 'cooling'
  | 'cables'
  | 'inventory'
  | 'monitoring'
  | 'docs'
  | 'reports'
  | 'settings'

export const VIEW_IDS: ViewId[] = [
  'dashboard', 'designer', 'rack-library', 'hardware', 'network', 'power', 'cooling',
  'cables', 'inventory', 'monitoring', 'docs', 'reports', 'settings',
]

function read(): ViewId {
  const h = window.location.hash.replace(/^#\/?/, '') as ViewId
  return VIEW_IDS.includes(h) ? h : 'dashboard'
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useView(): ViewId {
  return useSyncExternalStore(subscribe, read, () => 'dashboard')
}

export function navigate(view: ViewId) {
  window.location.hash = `/${view}`
}
