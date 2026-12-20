import { useCallback, useState } from 'react'
import type { RouteInfo } from '../../../Server/src/api/types.ts'
import { api } from '../api.ts'
import { DateBars } from '../components/DateBars.tsx'
import { Load } from '../components/Load.tsx'
import { PriceChart } from '../components/PriceChart.tsx'
import { compare, day, euros, fullDay, moment } from '../format.ts'
import { useLoad } from '../useLoad.ts'

export function RoutePage({ id }: { id: string }) {
  const state = useLoad(useCallback(() => api.route(id), [id]))
  return (
    <Load state={state} waiting="Loading prices">
      {(route) =>
        route ? (
          <Route route={route} />
        ) : (
          <>
            <h1>This route isn’t on the board</h1>
            <p>
              <a href="#/">See all routes</a>
            </p>
          </>
        )
      }
    </Load>
  )
}

function Route({ route }: { route: RouteInfo }) {
  const { from, to, windows, usualPrice, lowestPrice, highestPrice } = route
  const cheapest = windows.reduce((best, { price }, index) => (price < windows[best].price ? index : best), 0)
  const [selected, setSelected] = useState(cheapest)
  const name = `${from.city} to ${to.city}`
  const trip = windows[selected]

  if (!trip || usualPrice === null || lowestPrice === null || highestPrice === null) {
    return (
      <>
        <h1>{name} has no recent prices</h1>
        <p>The last checks found no fares. You can still <a href={`#/new?from=${from.iataCode}&to=${to.iataCode}`}>track your own dates</a>.</p>
      </>
    )
  }

  const follow = new URLSearchParams({ from: from.iataCode, to: to.iataCode, depart: trip.startDate, return: trip.endDate })
  return (
    <>
      <p>
        <a href="#/">All routes</a>
      </p>
      <h1>
        {name} {compare(windows[cheapest].price, usualPrice).sentence}
      </h1>
      <p>
        Today’s best price is {euros(windows[cheapest].price)}. In the last 90 days the best price was usually {euros(usualPrice)}, and went from{' '}
        {euros(lowestPrice)} to {euros(highestPrice)}.
      </p>
      <section>
        <h2>Choose when to go</h2>
        <DateBars options={windows} selected={selected} onSelect={setSelected} />
      </section>
      <section className="trip">
        <div>
          <p className="price">{euros(trip.price)}</p>
          <p>
            {day(trip.startDate)} to {fullDay(trip.endDate)}
          </p>
          <a className="button" href={`#/new?${follow}`}>
            Track these dates
          </a>
          {route.checkedAt && <p className="hint">Checked {moment(route.checkedAt)}</p>}
        </div>
        <PriceChart points={trip.history} label={`Lowest price when leaving ${DELAYS[trip.interval] ?? 'later'}`} />
      </section>
    </>
  )
}

const DELAYS: Record<string, string> = {
  '2w': 'in two weeks',
  '1m': 'in one month',
  '2m': 'in two months',
  '4m': 'in four months',
  '9m': 'in nine months',
}
