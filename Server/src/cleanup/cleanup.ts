import type { QueryFilter } from 'mongoose'
import { Airfare, Tracker, User, Visit, type AirfareRecord, type TrackerRecord, type UserRecord } from '../database/models.ts'

export interface CleanupResult {
  airfares: number
  visits: number
  trackers: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Deletes what is older than `days`: prices, visit records, and saved trips whose return dates are all that far past.
 * Routes (type F trackers), airports and accounts are kept. With `dryRun` it only counts.
 */
export async function cleanup({ days = 365, dryRun = false, now = new Date() } = {}): Promise<CleanupResult> {
  const before = new Date(now.getTime() - days * DAY_MS)
  const oldFares: QueryFilter<AirfareRecord> = { createdAt: { $lt: before } }
  const oldVisits = { createdAt: { $lt: before } }
  // A trip is over when none of its return dates is recent. Paused or not, nobody will look at it again.
  const finishedTrips: QueryFilter<TrackerRecord> = { type: 'N', 'endDates.0': { $exists: true }, endDates: { $not: { $elemMatch: { $gte: before } } } }

  if (dryRun) {
    return {
      airfares: await Airfare.countDocuments(oldFares),
      visits: await Visit.countDocuments(oldVisits),
      trackers: await Tracker.countDocuments(finishedTrips),
    }
  }

  const trips = (await Tracker.find(finishedTrips, { _id: 1 })).map(({ _id }) => _id)
  const airfares = (await Airfare.deleteMany({ $or: [oldFares, { trackerId: { $in: trips } }] } as QueryFilter<AirfareRecord>)).deletedCount
  const visits = (await Visit.deleteMany(oldVisits)).deletedCount
  const trackers = (await Tracker.deleteMany({ _id: { $in: trips } })).deletedCount
  await User.updateMany({ trackers: { $in: trips } } as QueryFilter<UserRecord>, { $pull: { trackers: { $in: trips } } })
  return { airfares, visits, trackers }
}
