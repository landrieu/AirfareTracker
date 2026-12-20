import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { PricePointInfo } from '../../../Server/src/api/types.ts'
import { linePath, scaleFor } from '../chart.ts'
import { day, euros, fullDay } from '../format.ts'

const HEIGHT = 240
const LEFT = 56
const TOP = 12

interface Props {
  points: PricePointInfo[]
  label: string
  /** Drawn as a dashed line. */
  alertPrice?: number | null
}

export function PriceChart({ points, label, alertPrice }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [])

  const plot = Math.max(width - LEFT - 10, 1)
  const { x, y, ticks } = scaleFor(points, plot, HEIGHT, alertPrice)
  const last = points.length - 1
  const shown = points[Math.min(active ?? last, last)]

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const position = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT
    let nearest = 0
    points.forEach(({ date }, index) => {
      if (Math.abs(x(date) - position) < Math.abs(x(points[nearest].date) - position)) nearest = index
    })
    setActive(nearest)
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    setActive(Math.min(last, Math.max(0, (active ?? last) + step)))
  }

  return (
    <figure className="chart">
      <figcaption>
        {label}
        <output>
          {fullDay(shown.date)}: <b>{euros(shown.price)}</b>
        </output>
      </figcaption>
      <div
        ref={frame}
        className="plot"
        tabIndex={0}
        role="img"
        aria-label={`${label}. Use the left and right arrow keys to read each day.`}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
      >
        <svg width={width} height={HEIGHT + TOP + 30}>
          <g transform={`translate(${LEFT} ${TOP})`}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line className="grid" x2={plot} y1={y(tick)} y2={y(tick)} />
                <text x={-10} y={y(tick)} dy="0.35em" textAnchor="end">
                  {euros(tick)}
                </text>
              </g>
            ))}
            {alertPrice && (
              <>
                <line className="alert" x2={plot} y1={y(alertPrice)} y2={y(alertPrice)} />
                <text x={plot} y={y(alertPrice) - 7} textAnchor="end">
                  Your alert, {euros(alertPrice)}
                </text>
              </>
            )}
            <path className="line" d={linePath(points, { x, y })} />
            {active !== null && <line className="cross" x1={x(shown.date)} x2={x(shown.date)} y2={HEIGHT} />}
            <circle className="dot" cx={x(shown.date)} cy={y(shown.price)} r={5} />
            <text y={HEIGHT + 24}>{day(points[0].date)}</text>
            {last > 0 && (
              <text x={plot} y={HEIGHT + 24} textAnchor="end">
                {day(points[last].date)}
              </text>
            )}
          </g>
        </svg>
      </div>
      <details>
        <summary>Show prices as a table</summary>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Lowest price</th>
              </tr>
            </thead>
            <tbody>
              {points.toReversed().map(({ date, price }) => (
                <tr key={date}>
                  <td>{fullDay(date)}</td>
                  <td>{euros(price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
