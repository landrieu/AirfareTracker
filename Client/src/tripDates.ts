import type { TrackerInfo } from '../../Server/src/api/types.ts'
import { addDays } from './format.ts'

export interface Flexible {
  date: string
  /** Days either side of the date */
  days: number
}

/** The first and last day to search. Never before `earliest`. */
export function spread({ date, days }: Flexible, earliest: string): { first: string; last: string } {
  if (!date) return { first: '', last: '' }
  const first = addDays(date, -days)
  return { first: first < earliest ? earliest : first, last: addDays(date, days) }
}

/** One bar per pair of dates, or per day out once there are too many pairs to read. */
export function barsFor(options: TrackerInfo['options']): TrackerInfo['options'] {
  const sorted = options.toSorted((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate))
  if (sorted.length <= 9) return sorted
  const cheapest = new Map<string, TrackerInfo['options'][number]>()
  for (const option of sorted) {
    const best = cheapest.get(option.startDate)
    if (!best || option.price < best.price) cheapest.set(option.startDate, option)
  }
  return [...cheapest.values()]
}
