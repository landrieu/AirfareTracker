import bcrypt from 'bcryptjs'
import { Airfare, Airport, Tracker, User, type Occurrence } from '../database/models.ts'
import { DAY_MS, addDays, fromDay, toDay, travelDates } from '../domain/dates.ts'
import { airports, routes } from './places.ts'

export const DEMO = { email: 'demo@example.com', admin: 'admin@example.com', password: 'demo-password' }

const OCCURRENCES: Occurrence[] = [
  { interval: '2w', length: '1w' },
  { interval: '1m', length: '2w' },
  { interval: '2m', length: '1w' },
  { interval: '4m', length: '2w' },
  { interval: '9m', length: '2w' },
]
const WINDOW_FACTORS = [1.75, 1.15, 1, 1.12, 1.2]
const HISTORY_DAYS = 85

/** Always the same numbers, so screens and tests don't change from one run to the next. */
function randomFrom(seed: number): () => number {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

const prices = (minPrice: number) => {
  const price = Math.round(minPrice * 100) / 100
  return { minPrice: price, maxPrice: price * 1.4, medianPrice: price * 1.2, averagePrice: price * 1.2, range: price * 0.4, nbResults: 20 }
}

/** Fills an empty local database with made-up prices. */
export async function seed(now = new Date()): Promise<void> {
  await Airport.insertMany(airports)
  const password = await bcrypt.hash(DEMO.password, 4)
  await User.create(
    { email: DEMO.email, password, role: 'USER', isActive: true, trackers: [] },
    { email: DEMO.admin, password, role: 'ADMIN', isActive: true, trackers: [] },
  )

  const random = randomFrom(42)
  const fares: object[] = []
  for (const [index, [from, to]] of routes.entries()) {
    const tracker = await Tracker.create({ from, to, type: 'F', isActive: true, occurrences: OCCURRENCES, sources: [] })
    // The last routes have no recent prices, as happens when a source stops answering.
    if (index >= routes.length - 3) continue
    const base = 70 + random() * 900
    let drift = 1
    for (let day = HISTORY_DAYS; day >= 0; day--) {
      drift = Math.min(1.35, Math.max(0.75, drift + (random() - 0.5) * 0.08))
      const createdAt = new Date(now.getTime() - day * DAY_MS)
      for (const [position, occurrence] of OCCURRENCES.entries()) {
        const { startDate, endDate } = travelDates(occurrence, createdAt)
        fares.push({
          from,
          to,
          trackerId: tracker._id,
          occurrence,
          startDate: fromDay(startDate),
          endDate: fromDay(endDate),
          source: 'example',
          createdAt,
          ...prices(base * drift * WINDOW_FACTORS[position] * (0.96 + random() * 0.08)),
        })
      }
    }
  }

  const start = addDays(toDay(now), 60)
  const trip = { startDates: [0, 1, 2].map((n) => fromDay(addDays(start, n))), endDates: [14, 15].map((n) => fromDay(addDays(start, n))) }
  const trackers = await Tracker.create(
    { ...trip, from: 'SYD', to: 'PAR', type: 'N', isActive: true, isAlertActive: true, triggerPrice: 780, userEmail: DEMO.email, sources: [] },
    { ...trip, from: 'SYD', to: 'TYO', type: 'N', isActive: false, isAlertActive: false, userEmail: DEMO.email, sources: [] },
  )
  for (let day = 30; day >= 0; day--) {
    for (const startDate of trip.startDates) {
      for (const endDate of trip.endDates) {
        fares.push({
          from: 'SYD',
          to: 'PAR',
          trackerId: trackers[0]._id,
          startDate,
          endDate,
          source: 'example',
          createdAt: new Date(now.getTime() - day * DAY_MS),
          ...prices(840 + random() * 160 + (startDate.getUTCDate() % 3) * 25),
        })
      }
    }
  }
  await Airfare.insertMany(fares)
}
