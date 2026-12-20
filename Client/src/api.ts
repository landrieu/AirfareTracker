import type { AdminInfo, AirportInfo, RouteInfo, SessionInfo, TrackerInfo } from '../../Server/src/api/types.ts'
import { getSession, setSession } from './session.ts'

/** An answer the person can act on. `fields` says which inputs to point at. */
export class ApiError extends Error {
  code: string
  fields: Record<string, string>

  constructor(message: string, code: string, fields: Record<string, string> = {}) {
    super(message)
    this.code = code
    this.fields = fields
  }
}

interface Reply<T> {
  data?: T
  errors?: { message: string; extensions?: { code?: string; fields?: { field: string; message: string }[] } }[]
}

async function request<T>(query: string, variables: object = {}): Promise<T> {
  const session = getSession()
  let reply: Reply<T>
  try {
    const response = await fetch('api/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(session && { authorization: `Bearer ${session.token}` }) },
      body: JSON.stringify({ query, variables }),
    })
    reply = (await response.json()) as Reply<T>
  } catch {
    throw new ApiError('The server can’t be reached. Check your connection and try again.', 'NETWORK')
  }
  const error = reply.errors?.[0]
  if (error) {
    const code = error.extensions?.code ?? 'UNKNOWN'
    if (code === 'UNAUTHENTICATED' && session) setSession(null)
    const fields = Object.fromEntries((error.extensions?.fields ?? []).map(({ field, message }) => [field, message]))
    throw new ApiError(error.message, code, fields)
  }
  return reply.data as T
}

const AIRPORT = '{ iataCode name city country latitude longitude isSingleAirport }'
const ROUTE = `id from ${AIRPORT} to ${AIRPORT} checkedAt bestPrice usualPrice lowestPrice highestPrice history { date price }`
const WINDOW = 'interval length startDate endDate price'
const TRACKER = `id from ${AIRPORT} to ${AIRPORT} startDates endDates isActive isAlertActive alertPrice canEdit
  options { startDate endDate price checkedAt } history { date price }`

/** The list leaves out each window's own history, which only the route page shows. */
export type RouteSummary = Omit<RouteInfo, 'windows'> & { windows: Omit<RouteInfo['windows'][number], 'history'>[] }

export interface TrackerForm {
  from: string
  to: string
  departFrom: string
  departTo: string
  returnFrom: string
  returnTo: string
  alertPrice: number | null
  email: string | null
}

export interface TrackerChanges {
  isActive?: boolean
  isAlertActive?: boolean
  alertPrice?: number
}

export const api = {
  routes: () => request<{ routes: RouteSummary[] }>(`{ routes { ${ROUTE} windows { ${WINDOW} } } }`).then(({ routes }) => routes),
  route: (id: string) =>
    request<{ route: RouteInfo | null }>(`query ($id: ID!) { route(id: $id) { ${ROUTE} windows { ${WINDOW} history { date price } } } }`, { id }).then(
      ({ route }) => route,
    ),
  nearestAirport: () =>
    request<{ nearestAirport: AirportInfo | null }>(`{ nearestAirport ${AIRPORT} }`).then(({ nearestAirport }) => nearestAirport),
  airports: (search: string) =>
    request<{ airports: AirportInfo[] }>(`query ($search: String!) { airports(search: $search) ${AIRPORT} }`, { search }).then(
      ({ airports }) => airports,
    ),
  tracker: (id: string) =>
    request<{ tracker: TrackerInfo | null }>(`query ($id: ID!) { tracker(id: $id) { ${TRACKER} } }`, { id }).then(({ tracker }) => tracker),
  myTrackers: () => request<{ myTrackers: TrackerInfo[] }>(`{ myTrackers { ${TRACKER} } }`).then(({ myTrackers }) => myTrackers),
  createTracker: (input: TrackerForm) =>
    request<{ createTracker: { id: string; emailSent: boolean } }>(
      'mutation ($input: TrackerInput!) { createTracker(input: $input) { id emailSent } }',
      { input },
    ).then(({ createTracker }) => createTracker),
  updateTracker: (id: string, changes: TrackerChanges) =>
    request<{ updateTracker: TrackerInfo }>(
      `mutation ($id: ID!, $isActive: Boolean, $isAlertActive: Boolean, $alertPrice: Float) {
        updateTracker(id: $id, isActive: $isActive, isAlertActive: $isAlertActive, alertPrice: $alertPrice) { ${TRACKER} }
      }`,
      { id, ...changes },
    ).then(({ updateTracker }) => updateTracker),
  deleteTracker: (id: string) => request<{ deleteTracker: boolean }>('mutation ($id: ID!) { deleteTracker(id: $id) }', { id }),
  register: (email: string, password: string) =>
    request<{ register: boolean }>('mutation ($email: String!, $password: String!) { register(email: $email, password: $password) }', {
      email,
      password,
    }).then(({ register }) => register),
  activateAccount: (token: string) =>
    request<{ activateAccount: boolean }>('mutation ($token: String!) { activateAccount(token: $token) }', { token }),
  logIn: (email: string, password: string) =>
    request<{ logIn: SessionInfo }>(
      'mutation ($email: String!, $password: String!) { logIn(email: $email, password: $password) { token email role } }',
      { email, password },
    ).then(({ logIn }) => logIn),
  admin: () =>
    request<{ admin: AdminInfo }>(
      `{ admin { visits users routes trackers latestVisits { address city country createdAt }
        latestTrackers { id from to userEmail isActive createdAt } } }`,
    ).then(({ admin }) => admin),
}
