import type { PricePointInfo } from '../../Server/src/api/types.ts'

const time = (date: string): number => Date.parse(`${date}T00:00:00Z`)

export interface Scale {
  x: (date: string) => number
  y: (price: number) => number
  ticks: number[]
}

/** Round steps that cover the prices, such as 800, 900, 1,000. */
export function priceTicks(lowest: number, highest: number): number[] {
  const span = Math.max(highest - lowest, highest * 0.1, 1)
  const rough = span / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((size) => size >= rough)!
  const ticks: number[] = []
  for (let tick = Math.floor(lowest / step) * step; tick < highest + step; tick += step) ticks.push(Math.round(tick * 100) / 100)
  return ticks
}

export function scaleFor(points: PricePointInfo[], width: number, height: number, extraPrice?: number | null): Scale {
  const prices = points.map(({ price }) => price)
  if (extraPrice) prices.push(extraPrice)
  const ticks = priceTicks(Math.min(...prices), Math.max(...prices))
  const [first, last] = [time(points[0].date), time(points[points.length - 1].date)]
  const [low, high] = [ticks[0], ticks[ticks.length - 1]]
  return {
    x: (date) => (last === first ? width / 2 : ((time(date) - first) / (last - first)) * width),
    y: (price) => height - ((price - low) / (high - low || 1)) * height,
    ticks,
  }
}

const GAP_MS = 3 * 24 * 60 * 60 * 1000

/** Leaves a gap where no price was seen for days, rather than drawing a line through it. */
export const linePath = (points: PricePointInfo[], { x, y }: Pick<Scale, 'x' | 'y'>): string =>
  points
    .map(({ date, price }, index) => {
      const isStart = index === 0 || time(date) - time(points[index - 1].date) > GAP_MS
      return `${isStart ? 'M' : 'L'}${x(date).toFixed(1)} ${y(price).toFixed(1)}`
    })
    .join('')
