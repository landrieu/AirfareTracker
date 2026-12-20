import { useSyncExternalStore } from 'react'
import type { SessionInfo } from '../../Server/src/api/types.ts'

const KEY = 'airfare-session'
const listeners = new Set<() => void>()

function isCurrent({ token }: SessionInfo): boolean {
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number }
  return payload.exp * 1000 > Date.now()
}

function read(): SessionInfo | null {
  try {
    const session = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SessionInfo | null
    return session && isCurrent(session) ? session : null
  } catch {
    return null
  }
}

let current = read()

export const getSession = (): SessionInfo | null => current

export function setSession(session: SessionInfo | null): void {
  current = session
  if (session) localStorage.setItem(KEY, JSON.stringify(session))
  else localStorage.removeItem(KEY)
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSession = (): SessionInfo | null => useSyncExternalStore(subscribe, getSession)
