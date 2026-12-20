const toDate = (day: string): Date => new Date(`${day}T00:00:00Z`)

export const euros = (price: number): string => `€${Math.round(price).toLocaleString('en-GB')}`

export const day = (date: string): string => toDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export const fullDay = (date: string): string =>
  toDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export function dayRange(days: string[]): string {
  const [first, last] = [days[0], days[days.length - 1]]
  return first === last ? fullDay(first) : `${day(first)} to ${fullDay(last)}`
}

export const moment = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** Today plus some days, as the calendar of this device shows it. */
export function dayFromNow(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

export function addDays(date: string, days: number): string {
  const result = toDate(date)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

export interface Comparison {
  tone: 'good' | 'bad' | 'same'
  /** "€40 less" */
  short: string
  /** "costs less than usual" */
  sentence: string
}

/** Compares a price with the usual one. Less than 5% apart counts as the same. */
export function compare(price: number, usual: number): Comparison {
  const difference = price - usual
  if (Math.abs(difference) < usual * 0.05) return { tone: 'same', short: 'As usual', sentence: 'costs about what it usually does' }
  return difference < 0
    ? { tone: 'good', short: `${euros(-difference)} less`, sentence: 'costs less than usual' }
    : { tone: 'bad', short: `${euros(difference)} more`, sentence: 'costs more than usual' }
}
