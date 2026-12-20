import { useEffect, useMemo, useState } from 'react'
import type { AirportInfo } from '../../../Server/src/api/types.ts'
import { api, type RouteSummary } from '../api.ts'
import { Load } from '../components/Load.tsx'
import { NearestAirport } from '../components/NearestAirport.tsx'
import { Sparkline } from '../components/Sparkline.tsx'
import { Tiles } from '../components/Tiles.tsx'
import { compare, day, euros, moment } from '../format.ts'
import { listRoutes, type SortOrder } from '../routeList.ts'
import { useLoad } from '../useLoad.ts'

export function BoardPage() {
  const state = useLoad(api.routes)
  return (
    <>
      <h1>Best return fares today</h1>
      <Load state={state} waiting="Loading routes">
        {(routes) => <Board routes={routes} />}
      </Load>
    </>
  )
}

function Board({ routes }: { routes: RouteSummary[] }) {
  const [search, setSearch] = useState('')
  const [chosenOrder, setOrder] = useState<SortOrder | null>(null)
  // Undefined while it is looked up.
  const [nearest, setNearest] = useState<AirportInfo | null>()
  const home = nearest ?? null

  useEffect(() => {
    // The board works without it, so a failure only means another order.
    api.nearestAirport().then(setNearest, () => setNearest(null))
  }, [])

  const order = chosenOrder ?? (home ? 'nearest' : 'deal')
  const { current, waiting } = useMemo(() => listRoutes(routes, search, order, home), [routes, search, order, home])
  const checkedAt = routes.reduce((last, route) => (route.checkedAt && route.checkedAt > last ? route.checkedAt : last), '')

  return (
    <>
      <NearestAirport airport={nearest} />
      <div className="filters">
        <p>{checkedAt && `Checked ${moment(checkedAt)}.`}</p>
        <label>
          Find a route
          <input type="search" placeholder="City or code" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label>
          Sort by
          <select value={order} onChange={(event) => setOrder(event.target.value as SortOrder)}>
            {home && <option value="nearest">Nearest to you</option>}
            <option value="deal">Best deal</option>
            <option value="cheapest">Lowest price</option>
          </select>
        </label>
      </div>
      {current.length > 0 && (
        <div className="board">
          <div className="heads" aria-hidden="true">
            <span>Route</span>
            <span>Best price</span>
            <span>Leave</span>
            <span>Against usual</span>
            <span>Last 90 days</span>
          </div>
          <ul>
            {current.map((route) => (
              <BoardRow key={route.id} route={route} />
            ))}
          </ul>
        </div>
      )}
      {waiting.length > 0 && (
        <section>
          <h2>No recent prices</h2>
          <p className="hint">{waiting.map(({ from, to }) => `${from.city} to ${to.city}`).join(', ')}.</p>
        </section>
      )}
      {current.length + waiting.length === 0 && (
        <p>
          No route matches “{search}”. You can <a href="#/new">track that trip yourself</a>.
        </p>
      )}
    </>
  )
}

function BoardRow({ route }: { route: RouteSummary }) {
  const { from, to, windows, history } = route
  const best = windows.reduce((a, b) => (b.price < a.price ? b : a))
  const { tone, short } = compare(best.price, route.usualPrice ?? best.price)
  return (
    <li>
      <a href={`#/route/${route.id}`}>
        <span className="cities">
          <Tiles text={from.city} />
          <span className="sr-only"> to </span>
          <Tiles text={to.city} />
        </span>
        <strong>{euros(best.price)}</strong>
        <span className="leave">
          <span className="sr-only">leaving </span>
          {day(best.startDate)}
        </span>
        <span className={tone}>{short}</span>
        <Sparkline points={history} />
      </a>
    </li>
  )
}
