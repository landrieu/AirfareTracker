import { day, euros } from '../format.ts'

export interface DateOption {
  startDate: string
  endDate: string
  price: number
}

interface Props {
  options: DateOption[]
  selected?: number
  onSelect?: (index: number) => void
}

/** One bar for each pair of dates. The cheapest stands out. */
export function DateBars({ options, selected, onSelect }: Props) {
  const prices = options.map(({ price }) => Math.round(price))
  const [cheapest, dearest] = [Math.min(...prices), Math.max(...prices)]
  return (
    <ul className="bars">
      {options.map(({ startDate, endDate }, index) => {
        const content = (
          <>
            <b>{euros(prices[index])}</b>
            <span className="bar" style={{ height: `${(prices[index] / dearest) * 130}px` }} />
            <span>{day(startDate)}</span>
            <small>to {day(endDate)}</small>
          </>
        )
        return (
          <li key={`${startDate}/${endDate}`} className={prices[index] === cheapest ? 'cheapest' : undefined}>
            {onSelect ? (
              <button type="button" aria-pressed={selected === index} onClick={() => onSelect(index)}>
                {content}
              </button>
            ) : (
              <div>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
