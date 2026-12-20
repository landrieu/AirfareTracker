import { Airfare, Tracker, type Role, type TrackerDocument, type TrackerRecord } from '../database/models.ts'
import { addDays, daysBetween, fromDay, isDay, toDay, type Day } from './dates.ts'
import type { PricePoint } from './routes.ts'

export const TRACKER_LIMITS = { member: 6, visitor: 3 }
/** Each extra day multiplies the searches of every scan. */
/** A date give or take 3 days. */
export const MAX_DAYS_PER_RANGE = 7

export interface Member {
  id: string
  email: string
  role: Role
}

export interface TrackerInput {
  from: string
  to: string
  departFrom: Day
  departTo: Day
  returnFrom: Day
  returnTo: Day
  alertPrice?: number | null
  email?: string | null
}

export interface FieldError {
  field: string
  message: string
}

export interface FareOption {
  startDate: Day
  endDate: Day
  price: number
  checkedAt: Date
}

export function validateTracker(input: TrackerInput, airportCodes: Set<string>, today: Day): FieldError[] {
  const errors: FieldError[] = []
  const add = (field: string, message: string) => errors.push({ field, message })

  if (!airportCodes.has(input.from)) add('from', 'Choose an airport from the list.')
  if (!airportCodes.has(input.to)) add('to', 'Choose an airport from the list.')
  else if (input.from === input.to) add('to', 'Choose a different airport from the departure.')

  const checkRange = (field: string, first: Day, last: Day): boolean => {
    if (!isDay(first) || !isDay(last)) add(field, 'Choose both dates.')
    else if (first <= today) add(field, 'Choose dates after today.')
    else if (last < first) add(field, 'The last date is before the first one.')
    else if (last > addDays(first, MAX_DAYS_PER_RANGE - 1)) add(field, `Choose at most ${MAX_DAYS_PER_RANGE} days.`)
    else return true
    return false
  }
  const departOk = checkRange('depart', input.departFrom, input.departTo)
  const returnOk = checkRange('return', input.returnFrom, input.returnTo)
  if (departOk && returnOk && input.returnFrom < input.departTo) add('return', 'The return is before the last departure date.')

  if (input.alertPrice != null && !(input.alertPrice > 0)) add('alertPrice', 'Enter a price above 0.')
  return errors
}

export function trackerFromInput(input: TrackerInput, userEmail: string, userId?: string): Partial<TrackerRecord> {
  return {
    from: input.from,
    to: input.to,
    startDates: daysBetween(input.departFrom, input.departTo).map(fromDay),
    endDates: daysBetween(input.returnFrom, input.returnTo).map(fromDay),
    type: 'N',
    isActive: true,
    isAlertActive: input.alertPrice != null,
    triggerPrice: input.alertPrice ?? undefined,
    userEmail,
    userId,
    sources: [],
  }
}

const ownedBy = ({ id, email }: { id?: string; email: string }) => ({
  type: 'N' as const,
  $or: [{ userEmail: email }, ...(id ? [{ userId: id }] : [])],
})

export const trackersOf = (member: Member): Promise<TrackerDocument[]> =>
  Tracker.find(ownedBy(member)).sort({ _id: -1 }).exec()

export const canEdit = (tracker: TrackerDocument, member: Member | null): boolean =>
  member !== null && (member.role === 'ADMIN' || tracker.userId === member.id || tracker.userEmail === member.email)

export async function trackersLeft(owner: Member | string): Promise<number> {
  if (typeof owner !== 'string' && owner.role === 'ADMIN') return Infinity
  const filter = typeof owner === 'string' ? ownedBy({ email: owner }) : ownedBy(owner)
  const active = await Tracker.countDocuments({ ...filter, isActive: true })
  return (typeof owner === 'string' ? TRACKER_LIMITS.visitor : TRACKER_LIMITS.member) - active
}

export const upcomingStartDates = (tracker: Pick<TrackerRecord, 'startDates'>, today: Day): Day[] =>
  tracker.startDates.map(toDay).filter((day) => day > today)

export async function trackerPrices(trackerId: string): Promise<{ options: FareOption[]; history: PricePoint[] }> {
  const fares = await Airfare.find({ trackerId, minPrice: { $gt: 0 } }, { startDate: 1, endDate: 1, minPrice: 1, createdAt: 1 })
    .sort({ createdAt: 1 })
    .lean()
  const options = new Map<string, FareOption>()
  const daily = new Map<Day, number>()
  for (const fare of fares) {
    const [startDate, endDate, day] = [fare.startDate, fare.endDate, fare.createdAt].map(toDay)
    options.set(`${startDate}/${endDate}`, { startDate, endDate, price: fare.minPrice, checkedAt: fare.createdAt })
    daily.set(day, Math.min(daily.get(day) ?? Infinity, fare.minPrice))
  }
  return {
    options: [...options.values()].sort((a, b) => a.price - b.price),
    history: [...daily].map(([date, price]) => ({ date, price })),
  }
}
