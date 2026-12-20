import { useEffect, useState, type CSSProperties } from 'react'
import type { AirportInfo } from '../../../Server/src/api/types.ts'

const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const TILES = 15
/** Time between two tiles stopping, as on the first version. */
const STAGGER_MS = 150

const plain = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase()

/**
 * The departures board of the first version: the letters roll while the airport is looked up,
 * then stop one by one on the city's name. `airport` is undefined while looking, null if none was found.
 */
export function NearestAirport({ airport }: { airport: AirportInfo | null | undefined }) {
  const [hasStopped, setHasStopped] = useState(false)
  const city = airport ? plain(airport.city) : ''
  const count = Math.max(TILES, city.length)

  useEffect(() => {
    if (airport === undefined) return
    const timer = setTimeout(() => setHasStopped(true), count * STAGGER_MS + 400)
    return () => clearTimeout(timer)
  }, [airport, count])

  // Nothing to show once the lookup found no airport and the letters have rolled to a stop.
  if (airport === null && hasStopped) return null

  return (
    <div className="nearest">
      <span className="nearest-label">Nearest airport</span>
      <span className="flaps" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <Flap key={index} letter={airport === undefined ? null : (city[index] ?? ' ')} delay={index * STAGGER_MS} />
        ))}
      </span>
      <span className="nearest-name" aria-live="polite">
        {airport === undefined && <span className="sr-only">Looking for your nearest airport</span>}
        {airport && hasStopped && `${airport.name}, ${airport.city} (${airport.iataCode})`}
      </span>
    </div>
  )
}

/** One tile. `letter` is null while rolling. */
function Flap({ letter, delay }: { letter: string | null; delay: number }) {
  // Each tile starts the roll at its own letter, so the board doesn't move in step.
  const [start] = useState(() => Math.random())
  const [target, setTarget] = useState<number | null>(null)

  useEffect(() => {
    if (letter === null) return
    const timer = setTimeout(() => setTarget(Math.max(0, LETTERS.indexOf(letter))), delay)
    return () => clearTimeout(timer)
  }, [letter, delay])

  const style = (target === null ? { animationDelay: `${-start * 2.7}s` } : { '--letter': target }) as CSSProperties
  return (
    <span className="flap">
      <span className={target === null ? 'reel rolling' : 'reel'} style={style}>
        {/* Twice, so the roll can loop without a gap. */}
        {[...LETTERS, ...LETTERS].map((character, index) => (
          <span key={index}>{character}</span>
        ))}
      </span>
    </span>
  )
}
