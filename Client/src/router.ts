import { useSyncExternalStore } from 'react'

// Pages live after the # so that links work without any server rule.
export interface Location {
  page: string
  id: string
  params: URLSearchParams
}

// Links in emails sent by the first version.
const OLD_NAMES: Record<string, string> = {
  'set-tracker': 'new',
  'find-tracker': 'tracker',
  'my-trackers': 'trackers',
  register: 'sign-up',
  activation: 'activate',
}

export function parseHash(hash: string): Location {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [page = '', id = ''] = path.split('/')
  return { page: OLD_NAMES[page] ?? page, id: decodeURIComponent(id), params: new URLSearchParams(query) }
}

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export const useLocation = (): Location => parseHash(useSyncExternalStore(subscribe, () => window.location.hash))

export const goTo = (path: string): void => {
  window.location.hash = path
}
