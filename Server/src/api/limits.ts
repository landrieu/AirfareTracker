import { GraphQLError } from 'graphql'

/** How many times one address may try something, and over how long. */
const RULES = {
  logIn: { times: 10, minutes: 15 },
  register: { times: 5, minutes: 60 },
  createTracker: { times: 10, minutes: 60 },
} as const

export type LimitedAction = keyof typeof RULES

const attempts = new Map<string, number[]>()

/**
 * Slows down password guessing and stops the forms from being used to send lots of email.
 * Kept in memory: a restart forgets it, which is fine for this purpose.
 */
export function checkLimit(action: LimitedAction, address: string, now = Date.now()): void {
  const { times, minutes } = RULES[action]
  const key = `${action} ${address}`
  const recent = (attempts.get(key) ?? []).filter((at) => now - at < minutes * 60_000)
  if (recent.length >= times) {
    throw new GraphQLError(`Too many tries from your connection. Try again in ${minutes} minutes.`, { extensions: { code: 'TOO_MANY_REQUESTS' } })
  }
  recent.push(now)
  attempts.set(key, recent)
  if (attempts.size > 10_000) for (const [other, times] of attempts) if (times.every((at) => now - at > 3_600_000)) attempts.delete(other)
}

export const resetLimits = (): void => attempts.clear()
