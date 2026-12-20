import { Airfare, Tracker, type Occurrence } from '../database/models.ts'
import { DAY_MS, durationInDays, toDay, type Day } from './dates.ts'
import { median } from './prices.ts'

const HISTORY_DAYS = 90
const CURRENT_FOR_MS = 3 * DAY_MS
const CACHE_MS = 5 * 60 * 1000

export interface PricePoint {
  date: Day
  price: number
}

/** The cheapest fare one travel window had on one day. */
export interface DailyPrice extends Occurrence {
  day: Day
  lowest: number
  latest: { price: number; startDate: Date; endDate: Date; at: Date }
}

export interface TravelWindow extends Occurrence {
  startDate: Day
  endDate: Day
  price: number
  history: PricePoint[]
}

export interface RoutePrices {
  checkedAt: Date | null
  windows: TravelWindow[]
  bestPrice: number | null
  usualPrice: number | null
  lowestPrice: number | null
  highestPrice: number | null
  history: PricePoint[]
}

export interface Route extends RoutePrices {
  id: string
  from: string
  to: string
}

export function buildRoutePrices(rows: DailyPrice[], now: Date): RoutePrices {
  const checkedAt = rows.reduce<Date | null>((last, { latest }) => (!last || latest.at > last ? latest.at : last), null)
  const isCurrent = checkedAt !== null && now.getTime() - checkedAt.getTime() < CURRENT_FOR_MS
  const daily = new Map<Day, number>()
  const byWindow = new Map<string, DailyPrice[]>()

  for (const row of [...rows].sort((a, b) => a.day.localeCompare(b.day))) {
    daily.set(row.day, Math.min(daily.get(row.day) ?? Infinity, row.lowest))
    const key = `${row.interval}/${row.length}`
    byWindow.set(key, [...(byWindow.get(key) ?? []), row])
  }

  const windows: TravelWindow[] = []
  for (const windowRows of byWindow.values()) {
    const { latest, interval, length } = windowRows[windowRows.length - 1]
    // A window the last scans found nothing for has no price to offer today.
    if (!isCurrent || checkedAt.getTime() - latest.at.getTime() > DAY_MS) continue
    windows.push({
      interval,
      length,
      startDate: toDay(latest.startDate),
      endDate: toDay(latest.endDate),
      price: latest.price,
      history: windowRows.map(({ day, lowest }) => ({ date: day, price: lowest })),
    })
  }
  windows.sort((a, b) => durationInDays(a.interval) - durationInDays(b.interval))

  const prices = [...daily.values()]
  return {
    checkedAt,
    windows,
    bestPrice: windows.length > 0 ? Math.min(...windows.map(({ price }) => price)) : null,
    usualPrice: prices.length > 0 ? median(prices) : null,
    lowestPrice: prices.length > 0 ? Math.min(...prices) : null,
    highestPrice: prices.length > 0 ? Math.max(...prices) : null,
    history: [...daily].map(([date, price]) => ({ date, price })),
  }
}

async function loadRoutes(now: Date): Promise<Route[]> {
  const trackers = await Tracker.find({ type: 'F', isActive: true }).lean()
  const rows = await Airfare.aggregate<DailyPrice & { trackerId: string }>([
    {
      $match: {
        trackerId: { $in: trackers.map(({ _id }) => _id) },
        createdAt: { $gt: new Date(now.getTime() - HISTORY_DAYS * DAY_MS) },
        'occurrence.interval': { $type: 'string' },
        minPrice: { $gt: 0 },
      },
    },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: {
          trackerId: '$trackerId',
          interval: '$occurrence.interval',
          length: '$occurrence.length',
          day: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d' } },
        },
        lowest: { $min: '$minPrice' },
        latest: { $last: { price: '$minPrice', startDate: '$startDate', endDate: '$endDate', at: '$createdAt' } },
      },
    },
    {
      $project: {
        _id: 0,
        trackerId: { $toString: '$_id.trackerId' },
        interval: '$_id.interval',
        length: '$_id.length',
        day: '$_id.day',
        lowest: 1,
        latest: 1,
      },
    },
  ])
  const byTracker = Map.groupBy(rows, ({ trackerId }) => trackerId)
  return trackers.map(({ _id, from, to }) => {
    const id = _id.toString()
    return { id, from, to, ...buildRoutePrices(byTracker.get(id) ?? [], now) }
  })
}

let cached: { at: number; routes: Promise<Route[]> } | null = null

export function allRoutes(): Promise<Route[]> {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    const entry = { at: Date.now(), routes: loadRoutes(new Date()) }
    cached = entry
    entry.routes.catch(() => {
      if (cached === entry) cached = null
    })
  }
  return cached.routes
}
