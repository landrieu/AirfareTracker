import type { AirportInfo } from '../../Server/src/api/types.ts'
import type { RouteSummary } from './api.ts'

export type SortOrder = 'nearest' | 'cheapest' | 'deal'

const simplify = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Good enough to sort by: treats the map as flat, corrected for latitude. */
function distance(a: AirportInfo, b: AirportInfo): number {
  const longitudes = Math.abs(a.longitude - b.longitude)
  const x = Math.min(longitudes, 360 - longitudes) * Math.cos((((a.latitude + b.latitude) / 2) * Math.PI) / 180)
  return Math.hypot(x, a.latitude - b.latitude)
}

export function listRoutes(routes: RouteSummary[], search: string, order: SortOrder, home: AirportInfo | null) {
  const words = simplify(search).split(/\s+/).filter(Boolean)
  const matching = routes.filter(({ from, to }) => {
    const text = simplify([from.city, from.iataCode, to.city, to.iataCode].join(' '))
    return words.every((word) => text.includes(word))
  })

  const key = (route: RouteSummary): number => {
    if (order === 'cheapest') return route.bestPrice ?? Infinity
    if (order === 'deal') return (route.bestPrice ?? Infinity) / (route.usualPrice ?? 1)
    return home ? Math.min(distance(home, route.from), distance(home, route.to)) : 0
  }
  const current = matching.filter(({ bestPrice }) => bestPrice !== null).sort((a, b) => key(a) - key(b))
  return { current, waiting: matching.filter(({ bestPrice }) => bestPrice === null) }
}
