// What the API returns, as JSON. The website imports these types, so both sides stay in step.
// Keep them in line with schema.ts.

export interface AirportInfo {
  iataCode: string
  name: string
  city: string
  country: string
  latitude: number
  longitude: number
  isSingleAirport: boolean
}

export interface PricePointInfo {
  date: string
  price: number
}

export interface TravelWindowInfo {
  interval: string
  length: string
  startDate: string
  endDate: string
  price: number
  history: PricePointInfo[]
}

export interface RouteInfo {
  id: string
  from: AirportInfo
  to: AirportInfo
  checkedAt: string | null
  bestPrice: number | null
  usualPrice: number | null
  lowestPrice: number | null
  highestPrice: number | null
  windows: TravelWindowInfo[]
  history: PricePointInfo[]
}

export interface FareOptionInfo {
  startDate: string
  endDate: string
  price: number
  checkedAt: string
}

export interface TrackerInfo {
  id: string
  from: AirportInfo
  to: AirportInfo
  startDates: string[]
  endDates: string[]
  isActive: boolean
  isAlertActive: boolean
  alertPrice: number | null
  canEdit: boolean
  options: FareOptionInfo[]
  history: PricePointInfo[]
}

export interface SessionInfo {
  token: string
  email: string
  role: 'ADMIN' | 'USER'
}

export interface AdminInfo {
  visits: number
  users: number
  routes: number
  trackers: number
  latestVisits: { address: string; city: string | null; country: string | null; createdAt: string }[]
  latestTrackers: { id: string; from: string; to: string; userEmail: string | null; isActive: boolean; createdAt: string }[]
}
