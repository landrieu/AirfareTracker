import assert from 'node:assert/strict'
import { test } from 'node:test'
import { airports } from '../dev/places.ts'
import { distanceInKm, nearestAirport, searchAirports } from './airports.ts'
import { daysBetween, isDay, travelDates } from './dates.ts'
import { summarisePrices } from './prices.ts'
import { buildRoutePrices, type DailyPrice } from './routes.ts'
import { validateTracker, type TrackerInput } from './trackers.ts'

const now = new Date('2026-12-20T10:41:00Z')

test('travel dates match the ones the first version used', () => {
  const dates = ['2w/1w', '1m/2w', '2m/1w', '4m/2w', '9m/2w'].map((text) => {
    const [interval, length] = text.split('/')
    const { startDate, endDate } = travelDates({ interval, length }, now)
    return `${startDate} ${endDate}`
  })
  assert.deepEqual(dates, [
    '2027-01-03 2027-01-10',
    '2027-01-19 2027-02-02',
    '2027-02-19 2027-02-26',
    '2027-04-20 2027-05-04',
    '2027-09-19 2027-10-03',
  ])
})

test('days are real calendar days', () => {
  assert.equal(isDay('2027-02-28'), true)
  assert.equal(isDay('2027-02-30'), false)
  assert.equal(isDay('28/02/2027'), false)
  assert.deepEqual(daysBetween('2027-02-27', '2027-03-01'), ['2027-02-27', '2027-02-28', '2027-03-01'])
})

test('prices are summed up from the 20 cheapest, in number order', () => {
  const summary = summarisePrices([1000, 95, 200, ...Array.from({ length: 30 }, () => 5000)])
  assert.equal(summary?.minPrice, 95)
  assert.equal(summary?.nbResults, 20)
  assert.equal(summarisePrices([9, 100, 20])?.medianPrice, 20)
  assert.equal(summarisePrices([]), null)
  assert.equal(summarisePrices([Number.NaN, 0]), null)
})

test('airport search finds cities, codes and accents', () => {
  const codes = (search: string) => searchAirports(airports, search).map(({ iataCode }) => iataCode)
  assert.equal(codes('par')[0], 'PAR')
  assert.equal(codes('syd')[0], 'SYD')
  assert.equal(codes('exupery')[0], 'LYS')
  assert.deepEqual(codes('p'), [])
  assert.deepEqual(codes('zzzz'), [])
})

test('distances and the nearest airport', () => {
  const paris = { latitude: 48.864716, longitude: 2.349014 }
  const sydney = { latitude: -33.865143, longitude: 151.2099 }
  assert.equal(Math.round(distanceInKm(paris, sydney)), 16960)
  assert.equal(nearestAirport(airports, sydney)?.iataCode, 'SYD')
})

const row = (day: string, interval: string, price: number): DailyPrice => ({
  day,
  interval,
  length: '1w',
  lowest: price,
  latest: { price, at: new Date(`${day}T09:00:00Z`), startDate: new Date('2027-02-19'), endDate: new Date('2027-02-26') },
})

test('a route sums up its windows and its history', () => {
  const prices = buildRoutePrices([row('2026-12-20', '2m', 90), row('2026-12-20', '2w', 150), row('2026-12-19', '2m', 100), row('2026-12-18', '2m', 120)], now)
  assert.deepEqual(prices.windows.map(({ interval, price }) => [interval, price]), [['2w', 150], ['2m', 90]])
  assert.equal(prices.bestPrice, 90)
  assert.equal(prices.usualPrice, 100)
  assert.equal(prices.highestPrice, 120)
  assert.deepEqual(prices.history.map(({ price }) => price), [120, 100, 90])
})

test('a route that is no longer scanned offers no current price', () => {
  const prices = buildRoutePrices([row('2026-11-01', '2m', 90)], now)
  assert.equal(prices.bestPrice, null)
  assert.deepEqual(prices.windows, [])
  assert.equal(prices.usualPrice, 90)
  assert.equal(buildRoutePrices([], now).checkedAt, null)
})

test('tracker forms are checked field by field', () => {
  const codes = new Set(['SYD', 'PAR'])
  const good: TrackerInput = {
    from: 'SYD', to: 'PAR', departFrom: '2027-02-01', departTo: '2027-02-03', returnFrom: '2027-02-03', returnTo: '2027-02-05',
  }
  const fields = (change: Partial<TrackerInput>) => validateTracker({ ...good, ...change }, codes, '2026-12-20').map(({ field }) => field)
  assert.deepEqual(fields({}), [])
  assert.deepEqual(fields({ to: 'SYD' }), ['to'])
  assert.deepEqual(fields({ from: 'XXX' }), ['from'])
  assert.deepEqual(fields({ departFrom: '2026-12-20', departTo: '2026-12-20' }), ['depart'])
  assert.deepEqual(fields({ departTo: '2027-02-07', returnFrom: '2027-02-07', returnTo: '2027-02-08' }), [])
  assert.deepEqual(fields({ departTo: '2027-02-08', returnFrom: '2027-02-08', returnTo: '2027-02-08' }), ['depart'])
  assert.deepEqual(fields({ returnFrom: '2027-02-02', returnTo: '2027-02-03' }), ['return'])
  assert.deepEqual(fields({ alertPrice: 0 }), ['alertPrice'])
})
