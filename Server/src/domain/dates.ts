import type { Occurrence } from '../database/models.ts'

/** A day as YYYY-MM-DD. Travel dates are days, never moments in time. */
export type Day = string

export const DAY_MS = 24 * 60 * 60 * 1000

// Months and years use the same average length as the first version, so price history stays comparable.
const UNIT_DAYS: Record<string, number> = { d: 1, w: 7, m: (52 / 12) * 7, y: 52 * 7 }

export const toDay = (date: Date): Day => date.toISOString().slice(0, 10)
export const fromDay = (day: Day): Date => new Date(`${day}T00:00:00Z`)
export const addDays = (day: Day, days: number): Day => toDay(new Date(fromDay(day).getTime() + days * DAY_MS))

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = fromDay(value)
  return !Number.isNaN(date.getTime()) && toDay(date) === value
}

/** "2w" is 14 days, "1m" about 30. */
export function durationInDays(duration: string): number {
  const match = /^(\d+)([dwmy])$/.exec(duration)
  if (!match) throw new Error(`Unknown duration: ${duration}`)
  return Number(match[1]) * UNIT_DAYS[match[2]]
}

export function travelDates({ interval, length }: Occurrence, now: Date): { startDate: Day; endDate: Day } {
  const startDate = toDay(new Date(now.getTime() + durationInDays(interval) * DAY_MS))
  return { startDate, endDate: addDays(startDate, durationInDays(length)) }
}

export function daysBetween(first: Day, last: Day): Day[] {
  const days: Day[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day)
  return days
}
