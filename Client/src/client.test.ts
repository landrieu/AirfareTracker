import { describe, expect, it } from 'vitest'
import type { AirportInfo } from '../../Server/src/api/types.ts'
import type { RouteSummary } from './api.ts'
import { linePath, priceTicks, scaleFor } from './chart.ts'
import { addDays, compare, dayRange, euros } from './format.ts'
import { listRoutes } from './routeList.ts'
import { parseHash } from './router.ts'
import { barsFor, spread } from './tripDates.ts'

describe('links', () => {
  it('reads a page, an id and its details', () => {
    const { page, id, params } = parseHash('#/new?from=SYD&to=PAR')
    expect([page, id, params.get('to')]).toEqual(['new', '', 'PAR'])
    expect(parseHash('#/route/abc')).toMatchObject({ page: 'route', id: 'abc' })
    expect(parseHash('').page).toBe('')
  })
  it('keeps old links working', () => {
    expect(parseHash('#/find-tracker/5fc7')).toMatchObject({ page: 'tracker', id: '5fc7' })
    expect(parseHash('#/my-trackers').page).toBe('trackers')
  })
})

describe('words', () => {
  it('compares with the usual price', () => {
    expect(compare(833, 847).tone).toBe('same')
    expect(compare(80, 100)).toMatchObject({ tone: 'good', short: '€20 less' })
    expect(compare(120, 100)).toMatchObject({ tone: 'bad', short: '€20 more' })
  })
  it('writes prices and dates', () => {
    expect(euros(1735.04)).toBe('€1,735')
    expect(dayRange(['2027-02-19'])).toBe('19 February 2027')
    expect(dayRange(['2027-02-19', '2027-02-20'])).toBe('19 Feb to 20 February 2027')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })
})

describe('chart', () => {
  it('uses round steps that cover every price', () => {
    for (const [low, high] of [[92, 108], [749, 1060], [158, 158], [80.5, 2400]]) {
      const ticks = priceTicks(low, high)
      expect(ticks[0]).toBeLessThanOrEqual(low)
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(high)
      expect(ticks.length).toBeLessThanOrEqual(6)
    }
  })
  it('breaks the line where days are missing', () => {
    const points = ['2026-12-01', '2026-12-02', '2026-12-12', '2026-12-13'].map((date) => ({ date, price: 100 }))
    expect(linePath(points, scaleFor(points, 100, 50)).match(/M/g)).toHaveLength(2)
  })
})

describe('route list', () => {
  const airport = (city: string, iataCode: string, latitude: number, longitude: number): AirportInfo => ({
    city, iataCode, latitude, longitude, name: city, country: '', isSingleAirport: true,
  })
  const sydney = airport('Sydney', 'SYD', -34, 151)
  const paris = airport('Paris', 'PAR', 49, 2)
  const lyon = airport('Lyon', 'LYS', 46, 5)
  const route = (id: string, from: AirportInfo, to: AirportInfo, bestPrice: number | null, usualPrice: number): RouteSummary => ({
    id, from, to, bestPrice, usualPrice, lowestPrice: null, highestPrice: null, checkedAt: null, windows: [], history: [],
  })
  const routes = [route('a', paris, lyon, 175, 100), route('b', sydney, paris, 833, 900), route('c', paris, sydney, null, 1)]
  const ids = (...args: [string, 'nearest' | 'cheapest' | 'deal']) => listRoutes(routes, ...args, sydney).current.map(({ id }) => id)

  it('sorts, and keeps routes without prices apart', () => {
    expect(ids('', 'nearest')).toEqual(['b', 'a'])
    expect(ids('', 'cheapest')).toEqual(['a', 'b'])
    expect(ids('', 'deal')).toEqual(['b', 'a'])
    expect(listRoutes(routes, '', 'deal', null).waiting.map(({ id }) => id)).toEqual(['c'])
  })
  it('finds by city or code', () => {
    expect(ids('syd par', 'nearest')).toEqual(['b'])
    expect(ids('lyon', 'nearest')).toEqual(['a'])
  })
})

describe('flexible dates', () => {
  it('spreads a date either way, never before the earliest day', () => {
    expect(spread({ date: '2027-03-10', days: 0 }, '2027-01-01')).toEqual({ first: '2027-03-10', last: '2027-03-10' })
    expect(spread({ date: '2027-03-10', days: 3 }, '2027-01-01')).toEqual({ first: '2027-03-07', last: '2027-03-13' })
    expect(spread({ date: '2027-03-10', days: 3 }, '2027-03-09')).toEqual({ first: '2027-03-09', last: '2027-03-13' })
  })
  it('keeps the cheapest return for each day out when there are many', () => {
    const options = ['01', '02', '03', '04'].flatMap((day) =>
      ['10', '11', '12'].map((back) => ({ startDate: `2027-03-${day}`, endDate: `2027-03-${back}`, price: Number(back) + Number(day), checkedAt: '' })),
    )
    expect(barsFor(options).map(({ startDate, endDate }) => `${startDate.slice(8)}-${endDate.slice(8)}`)).toEqual(['01-10', '02-10', '03-10', '04-10'])
    expect(barsFor(options.slice(0, 6))).toHaveLength(6)
  })
})
