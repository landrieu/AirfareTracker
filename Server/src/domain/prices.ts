const CHEAPEST_RESULTS = 20

export const roundCents = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

export interface PriceSummary {
  minPrice: number
  maxPrice: number
  medianPrice: number
  averagePrice: number
  range: number
  nbResults: number
}

/** Sums up the cheapest results of one search. Returns null when there are none. */
export function summarisePrices(prices: number[]): PriceSummary | null {
  const cheapest = prices.filter((price) => Number.isFinite(price) && price > 0).sort((a, b) => a - b).slice(0, CHEAPEST_RESULTS)
  if (cheapest.length === 0) return null
  const minPrice = cheapest[0]
  const maxPrice = cheapest[cheapest.length - 1]
  return {
    minPrice,
    maxPrice,
    medianPrice: median(cheapest),
    averagePrice: roundCents(cheapest.reduce((sum, price) => sum + price, 0) / cheapest.length),
    range: roundCents(maxPrice - minPrice),
    nbResults: cheapest.length,
  }
}
