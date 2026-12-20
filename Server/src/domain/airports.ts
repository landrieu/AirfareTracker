import { Airport, type AirportRecord } from '../database/models.ts'
import { DAY_MS } from './dates.ts'

const EARTH_RADIUS_KM = 6371
// Least to most important: a whole city ("Paris, all airports") comes first in search results.
const AIRPORT_TYPES = ['medium_airport', 'large_airport', 'multi_airport']

export interface Coordinates {
  latitude: number
  longitude: number
}

export function distanceInKm(a: Coordinates, b: Coordinates): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = rad(b.latitude - a.latitude)
  const dLon = rad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

const simplify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

function matchScore(airport: AirportRecord, term: string): number {
  if (airport.iataCode.toLowerCase() === term) return 4
  const city = simplify(airport.city ?? '')
  if (city === term) return 3
  if (city.startsWith(term)) return 2
  const words = simplify(`${airport.city ?? ''} ${airport.name}`).split(/[\s-]+/)
  return term.split(/[\s-]+/).every((part) => words.some((word) => word.startsWith(part))) ? 1 : 0
}

export function searchAirports(airports: AirportRecord[], search: string, limit = 6): AirportRecord[] {
  const term = simplify(search)
  if (term.length < 2) return []
  return airports
    .map((airport) => ({ airport, score: matchScore(airport, term) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        AIRPORT_TYPES.indexOf(b.airport.type) - AIRPORT_TYPES.indexOf(a.airport.type) ||
        a.airport.name.localeCompare(b.airport.name),
    )
    .slice(0, limit)
    .map(({ airport }) => airport)
}

export function nearestAirport(airports: AirportRecord[], place: Coordinates): AirportRecord | null {
  let nearest: AirportRecord | null = null
  let shortest = Infinity
  for (const airport of airports) {
    const distance = distanceInKm(place, airport)
    if (distance < shortest) [nearest, shortest] = [airport, distance]
  }
  return nearest
}

let loaded: { at: number; airports: Promise<AirportRecord[]> } | null = null

/** Every airport people can pick, kept in memory for a day. */
export function allAirports(): Promise<AirportRecord[]> {
  if (!loaded || Date.now() - loaded.at > DAY_MS) {
    const airports = Airport.find({ type: { $in: AIRPORT_TYPES }, iataCode: { $nin: ['', null] } })
      .lean<AirportRecord[]>()
      .exec()
    const entry = { at: Date.now(), airports }
    loaded = entry
    airports.catch(() => {
      if (loaded === entry) loaded = null
    })
  }
  return loaded.airports
}

export async function airportByCode(iataCode: string): Promise<AirportRecord | null> {
  return (await allAirports()).find((airport) => airport.iataCode === iataCode) ?? null
}
