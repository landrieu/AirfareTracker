import mongoose from 'mongoose'
import { Airfare, Tracker, User, Visit, type AirportRecord, type TrackerDocument } from '../database/models.ts'
import { airportByCode, allAirports, nearestAirport, searchAirports } from '../domain/airports.ts'
import { toDay } from '../domain/dates.ts'
import { allRoutes, type Route } from '../domain/routes.ts'
import {
  canEdit,
  trackerFromInput,
  trackerPrices,
  trackersLeft,
  trackersOf,
  upcomingStartDates,
  validateTracker,
  type Member,
  type TrackerInput,
} from '../domain/trackers.ts'
import { locateVisitor } from '../domain/visitors.ts'
import { send, trackerEmail } from '../mail/index.ts'
import { activateAccount, isEmail, logIn, register } from './accounts.ts'
import { inputError, notAllowed, notFound } from './errors.ts'
import { checkLimit } from './limits.ts'
import type { AdminInfo, AirportInfo, RouteInfo, SessionInfo, TrackerInfo } from './types.ts'

export interface Context {
  member: Member | null
  address: string
}

const LIMIT_REACHED = 'You have reached the limit of active trackers. Pause or delete one first.'

const airportInfo = (airport: AirportRecord | null, iataCode: string): AirportInfo => ({
  iataCode,
  name: airport?.name ?? iataCode,
  city: airport?.city || airport?.name || iataCode,
  country: airport?.country ?? '',
  latitude: airport?.latitude ?? 0,
  longitude: airport?.longitude ?? 0,
  isSingleAirport: airport?.isSingleAirport ?? true,
})

const airport = async (iataCode: string): Promise<AirportInfo> => airportInfo(await airportByCode(iataCode), iataCode)

async function routeInfo(route: Route): Promise<RouteInfo> {
  const [from, to] = await Promise.all([airport(route.from), airport(route.to)])
  return { ...route, from, to, checkedAt: route.checkedAt?.toISOString() ?? null }
}

async function trackerInfo(tracker: TrackerDocument, member: Member | null): Promise<TrackerInfo> {
  const [from, to, prices] = await Promise.all([airport(tracker.from), airport(tracker.to), trackerPrices(tracker.id)])
  return {
    id: tracker.id,
    from,
    to,
    startDates: tracker.startDates.map(toDay),
    endDates: tracker.endDates.map(toDay),
    isActive: tracker.isActive,
    isAlertActive: tracker.isAlertActive ?? false,
    alertPrice: tracker.triggerPrice ?? null,
    canEdit: canEdit(tracker, member),
    history: prices.history,
    options: prices.options.map((option) => ({ ...option, checkedAt: option.checkedAt.toISOString() })),
  }
}

const personalTracker = (id: string): Promise<TrackerDocument | null> =>
  mongoose.isObjectIdOrHexString(id) ? Tracker.findOne({ _id: id, type: 'N' }).exec() : Promise.resolve(null)

async function editableTracker(id: string, member: Member | null): Promise<TrackerDocument> {
  if (!member) throw notAllowed()
  const tracker = await personalTracker(id)
  if (!tracker || !canEdit(tracker, member)) throw notFound('This tracker is not one of yours.')
  return tracker
}

async function createTracker(input: TrackerInput, member: Member | null): Promise<{ id: string; emailSent: boolean }> {
  const email = member?.email ?? input.email?.trim() ?? ''
  const airports = await allAirports()
  const errors = validateTracker(input, new Set(airports.map(({ iataCode }) => iataCode)), toDay(new Date()))
  if (!isEmail(email)) errors.push({ field: 'email', message: 'Enter a full email address.' })
  if (errors.length > 0) throw inputError(...errors)
  if ((await trackersLeft(member ?? email)) <= 0) throw inputError({ field: 'form', message: LIMIT_REACHED })

  const tracker = await Tracker.create(trackerFromInput(input, email, member?.id))
  const [from, to] = await Promise.all([airport(tracker.from), airport(tracker.to)])
  const emailSent = await send(
    email,
    trackerEmail({
      id: tracker.id,
      from: from.city,
      to: to.city,
      startDates: tracker.startDates.map(toDay),
      endDates: tracker.endDates.map(toDay),
    }),
  )
  return { id: tracker.id, emailSent }
}

interface TrackerChanges {
  id: string
  isActive?: boolean | null
  isAlertActive?: boolean | null
  alertPrice?: number | null
}

async function updateTracker({ id, isActive, isAlertActive, alertPrice }: TrackerChanges, member: Member | null): Promise<TrackerInfo> {
  const tracker = await editableTracker(id, member)
  if (isActive && !tracker.isActive) {
    if (upcomingStartDates(tracker, toDay(new Date())).length === 0) {
      throw inputError({ field: 'isActive', message: 'The departure dates have passed, so there is nothing left to follow.' })
    }
    if ((await trackersLeft(member!)) <= 0) throw inputError({ field: 'isActive', message: LIMIT_REACHED })
  }
  if (alertPrice != null && !(alertPrice > 0)) throw inputError({ field: 'alertPrice', message: 'Enter a price above 0.' })

  if (isActive != null) tracker.isActive = isActive
  if (alertPrice != null) tracker.triggerPrice = alertPrice
  if (isAlertActive != null) tracker.isAlertActive = isAlertActive
  if (tracker.isAlertActive && !tracker.triggerPrice) {
    throw inputError({ field: 'alertPrice', message: 'Set a price first.' })
  }
  await tracker.save()
  return trackerInfo(tracker, member)
}

async function deleteTracker(id: string, member: Member | null): Promise<boolean> {
  const tracker = await editableTracker(id, member)
  await Airfare.deleteMany({ trackerId: tracker._id })
  await tracker.deleteOne()
  return true
}

async function admin(member: Member | null): Promise<AdminInfo> {
  if (member?.role !== 'ADMIN') throw notAllowed('Only an administrator can see this.')
  const [visits, users, routes, trackers, latestVisits, latestTrackers] = await Promise.all([
    Visit.estimatedDocumentCount(),
    User.estimatedDocumentCount(),
    Tracker.countDocuments({ type: 'F' }),
    Tracker.countDocuments({ type: 'N' }),
    Visit.find().sort({ _id: -1 }).limit(20),
    Tracker.find({ type: 'N' }).sort({ _id: -1 }).limit(20),
  ])
  return {
    visits,
    users,
    routes,
    trackers,
    latestVisits: latestVisits.map(({ address, city, country, createdAt }) => ({
      address,
      city: city ?? null,
      country: country ?? null,
      createdAt: createdAt.toISOString(),
    })),
    latestTrackers: latestTrackers.map(({ id, from, to, userEmail, isActive, createdAt }) => ({
      id,
      from,
      to,
      userEmail: userEmail ?? null,
      isActive,
      createdAt: createdAt.toISOString(),
    })),
  }
}

export const resolvers = {
  Query: {
    routes: async (): Promise<RouteInfo[]> => Promise.all((await allRoutes()).map(routeInfo)),
    route: async (_: unknown, { id }: { id: string }): Promise<RouteInfo | null> => {
      const route = (await allRoutes()).find((one) => one.id === id)
      return route ? routeInfo(route) : null
    },
    airports: async (_: unknown, { search }: { search: string }): Promise<AirportInfo[]> =>
      searchAirports(await allAirports(), search).map((found) => airportInfo(found, found.iataCode)),
    nearestAirport: async (_: unknown, __: unknown, { address }: Context): Promise<AirportInfo | null> => {
      const place = await locateVisitor(address)
      const found = place && nearestAirport(await allAirports(), place)
      return found ? airportInfo(found, found.iataCode) : null
    },
    tracker: async (_: unknown, { id }: { id: string }, { member }: Context): Promise<TrackerInfo | null> => {
      const tracker = await personalTracker(id)
      return tracker && trackerInfo(tracker, member)
    },
    myTrackers: async (_: unknown, __: unknown, { member }: Context): Promise<TrackerInfo[]> => {
      if (!member) throw notAllowed()
      return Promise.all((await trackersOf(member)).map((tracker) => trackerInfo(tracker, member)))
    },
    admin: (_: unknown, __: unknown, { member }: Context): Promise<AdminInfo> => admin(member),
  },
  Mutation: {
    createTracker: (_: unknown, { input }: { input: TrackerInput }, { member, address }: Context) => {
      checkLimit('createTracker', address)
      return createTracker(input, member)
    },
    updateTracker: (_: unknown, changes: TrackerChanges, { member }: Context) => updateTracker(changes, member),
    deleteTracker: (_: unknown, { id }: { id: string }, { member }: Context) => deleteTracker(id, member),
    register: (_: unknown, { email, password }: { email: string; password: string }, { address }: Context) => {
      checkLimit('register', address)
      return register(email.trim(), password)
    },
    activateAccount: (_: unknown, { token }: { token: string }) => activateAccount(token),
    logIn: (_: unknown, { email, password }: { email: string; password: string }, { address }: Context): Promise<SessionInfo> => {
      checkLimit('logIn', address)
      return logIn(email.trim(), password)
    },
  },
}
