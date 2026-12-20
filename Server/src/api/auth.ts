import jwt from 'jsonwebtoken'
import { config } from '../config.ts'
import type { Member } from '../domain/trackers.ts'

export const sessionToken = ({ id, email, role }: Member): string =>
  jwt.sign({ id, email, role }, config.authSecret, { expiresIn: '1d' })

export function memberFrom(authorization: string | undefined): Member | null {
  const token = authorization?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return null
  try {
    const { id, email, role } = jwt.verify(token, config.authSecret) as Partial<Member>
    return id && email ? { id, email, role: role ?? 'USER' } : null
  } catch {
    return null
  }
}

export const activationToken = (userId: string): string =>
  jwt.sign({ activate: userId }, config.authSecret, { expiresIn: '7d' })

export function userToActivate(token: string): string | null {
  try {
    return (jwt.verify(token, config.authSecret) as { activate?: string }).activate ?? null
  } catch {
    return null
  }
}
