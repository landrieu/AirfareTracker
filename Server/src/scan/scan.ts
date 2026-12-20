import { Airfare, Tracker, User, type AirfareRecord, type Occurrence, type TrackerDocument, type TrackerType } from '../database/models.ts'
import { airportByCode } from '../domain/airports.ts'
import { fromDay, toDay, travelDates, type Day } from '../domain/dates.ts'
import { summarisePrices } from '../domain/prices.ts'
import { upcomingStartDates } from '../domain/trackers.ts'
import { alertEmail, send } from '../mail/index.ts'
import { sourcesFor, type FareSource } from './source.ts'

type NewFare = Omit<AirfareRecord, 'createdAt'>

interface Trip {
  startDate: Day
  endDate: Day
  occurrence?: Occurrence
}

export interface ScanOptions {
  type?: TrackerType
  sources: FareSource[]
  /** Search and print, but save nothing and send nothing. */
  dryRun?: boolean
  now?: Date
}

export interface ScanResult {
  trackers: number
  searches: number
  failures: number
  fares: number
}

export function tripsFor(tracker: TrackerDocument, now: Date): Trip[] {
  if (tracker.type === 'F') {
    return tracker.occurrences.map(({ interval, length }) => ({
      ...travelDates({ interval, length }, now),
      occurrence: { interval, length },
    }))
  }
  return upcomingStartDates(tracker, toDay(now)).flatMap((startDate) =>
    tracker.endDates
      .map(toDay)
      .filter((endDate) => endDate >= startDate)
      .map((endDate) => ({ startDate, endDate })),
  )
}

async function sendAlert(tracker: TrackerDocument, fares: NewFare[]): Promise<void> {
  const limit = tracker.triggerPrice
  if (tracker.type !== 'N' || !tracker.isAlertActive || !limit) return
  const cheap = fares.filter(({ minPrice }) => minPrice < limit).sort((a, b) => a.minPrice - b.minPrice)
  if (cheap.length === 0) return

  const recipient = tracker.userEmail ?? (tracker.userId && (await User.findById(tracker.userId))?.email)
  if (!recipient) throw new Error(`Tracker ${tracker.id} has no email address`)
  const [from, to] = await Promise.all([airportByCode(tracker.from), airportByCode(tracker.to)])
  const sent = await send(
    recipient,
    alertEmail({
      id: tracker.id,
      from: from?.city ?? tracker.from,
      to: to?.city ?? tracker.to,
      alertPrice: limit,
      fares: cheap.map(({ startDate, endDate, minPrice }) => ({ startDate: toDay(startDate), endDate: toDay(endDate), price: minPrice })),
    }),
  )
  // Left on when the email failed, so the next scan tries again.
  if (sent) await Tracker.updateOne({ _id: tracker._id }, { $set: { isActive: false } })
}

/** A trip with flexible dates needs up to 49 searches, so a few run at a time to spare the fare sources. */
const AT_ONCE = 4

async function settleFew<T>(tasks: (() => Promise<T>)[]): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = []
  for (let start = 0; start < tasks.length; start += AT_ONCE) {
    results.push(...(await Promise.allSettled(tasks.slice(start, start + AT_ONCE).map((task) => task()))))
  }
  return results
}

export async function scan({ type, sources, dryRun = false, now = new Date() }: ScanOptions): Promise<ScanResult> {
  const trackers = await Tracker.find({ isActive: true, ...(type && { type }) })
  const result: ScanResult = { trackers: trackers.length, searches: 0, failures: 0, fares: 0 }

  for (const tracker of trackers) {
    const trips = tripsFor(tracker, now)
    if (trips.length === 0) {
      if (tracker.type === 'N' && !dryRun) await Tracker.updateOne({ _id: tracker._id }, { $set: { isActive: false } })
      continue
    }

    const searches = trips.flatMap((trip) =>
      sourcesFor(tracker.sources, sources).map((source) => async (): Promise<NewFare | null> => {
        const { from, to } = tracker
        const summary = summarisePrices(await source.search({ from, to, startDate: trip.startDate, endDate: trip.endDate }))
        if (!summary) return null
        console.log(`${from}-${to} ${trip.startDate} to ${trip.endDate}: €${summary.minPrice} (${source.name})`)
        return {
          from,
          to,
          startDate: fromDay(trip.startDate),
          endDate: fromDay(trip.endDate),
          ...summary,
          source: source.id,
          trackerId: tracker._id,
          ...(trip.occurrence && { occurrence: trip.occurrence }),
        }
      }),
    )

    const fares: NewFare[] = []
    for (const outcome of await settleFew(searches)) {
      result.searches += 1
      if (outcome.status === 'fulfilled') {
        if (outcome.value) fares.push(outcome.value)
      } else {
        result.failures += 1
        console.error(`${tracker.from}-${tracker.to}: ${(outcome.reason as Error).message}`)
      }
    }
    result.fares += fares.length
    if (dryRun || fares.length === 0) continue

    await Airfare.insertMany(fares)
    try {
      await sendAlert(tracker, fares)
    } catch (error) {
      console.error('Alert failed:', (error as Error).message)
    }
  }
  return result
}
