import { isIP } from 'node:net'
import { Visit } from '../database/models.ts'
import type { Coordinates } from './airports.ts'

const CACHE_MS = 60 * 60 * 1000
const places = new Map<string, { at: number; place: Promise<Coordinates | null> }>()

const isPrivate = (address: string): boolean =>
  /^(::1$|::ffff:|f[cd]|fe80:|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(address)

async function lookUp(address: string): Promise<Coordinates | null> {
  try {
    const response = await fetch(`http://ip-api.com/json/${address}`, { signal: AbortSignal.timeout(4000) })
    const { status, lat, lon, ...details } = (await response.json()) as Record<string, string> & { lat: number; lon: number }
    if (status !== 'success') return null
    await Visit.create({ ...details, address, latitude: String(lat), longitude: String(lon) })
    return { latitude: lat, longitude: lon }
  } catch (error) {
    console.error('Could not locate a visitor:', (error as Error).message)
    return null
  }
}

/** Visits from this computer, such as `npm run dev`, have no public address to look up. LOCAL_PLACE="lat,lon" stands in. */
function localPlace(): Coordinates | null {
  const [latitude, longitude] = (process.env.LOCAL_PLACE ?? '').split(',').map(Number)
  return Number.isFinite(latitude) && Number.isFinite(longitude) && process.env.LOCAL_PLACE ? { latitude, longitude } : null
}

/** Roughly where a visitor is, from their IP address. */
export async function locateVisitor(address: string): Promise<Coordinates | null> {
  if (!isIP(address)) return null
  if (isPrivate(address)) return localPlace()
  for (const [key, { at }] of places) if (Date.now() - at > CACHE_MS) places.delete(key)
  let entry = places.get(address)
  if (!entry) {
    entry = { at: Date.now(), place: lookUp(address) }
    places.set(address, entry)
  }
  return entry.place
}
