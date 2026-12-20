import type { PricePointInfo } from '../../../Server/src/api/types.ts'
import { linePath, scaleFor } from '../chart.ts'

export function Sparkline({ points }: { points: PricePointInfo[] }) {
  if (points.length < 2) return <span />
  const prices = points.map(({ price }) => price)
  const [low, high] = [Math.min(...prices), Math.max(...prices)]
  const { x } = scaleFor(points, 160, 30)
  return (
    <svg className="sparkline" viewBox="0 -2 160 34" preserveAspectRatio="none" aria-hidden="true">
      <path d={linePath(points, { x, y: (price) => 30 - ((price - low) / (high - low || 1)) * 30 })} />
    </svg>
  )
}
