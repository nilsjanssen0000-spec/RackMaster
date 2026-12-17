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

/** Route, die es nicht gibt (z. B. alter Lesezeichen-Link) */
export type Route = ViewId | 'not-found'

/** Hash → Route. Leerer Hash = Dashboard, unbekannter Hash = 404-Seite. */
export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '').split('?')[0]
  if (h === '') return 'dashboard'
  return (VIEW_IDS as string[]).includes(h) ? (h as ViewId) : 'not-found'
}

function read(): Route {
  return parseHash(window.location.hash)
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useView(): Route {
  return useSyncExternalStore(subscribe, read, (): Route => 'dashboard')
}

export function navigate(view: ViewId) {
  window.location.hash = `/${view}`
}
