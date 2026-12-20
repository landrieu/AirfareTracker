import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import type { AirportInfo } from '../../../Server/src/api/types.ts'
import { api } from '../api.ts'

const nameOf = ({ city, name, iataCode, isSingleAirport }: AirportInfo): string =>
  isSingleAirport ? `${city}, ${name} (${iataCode})` : `${city}, all airports (${iataCode})`

interface Props {
  label: string
  value: AirportInfo | null
  error?: string
  onChange: (airport: AirportInfo | null) => void
}

export function AirportField({ label, value, error, onChange }: Props) {
  const id = useId()
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<AirportInfo[] | null>(null)
  const [active, setActive] = useState(0)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (search.trim().length < 2) return
    let isCurrent = true
    const timer = setTimeout(() => {
      api.airports(search).then(
        (airports) => {
          if (!isCurrent) return
          setResults(airports)
          setActive(0)
        },
        () => isCurrent && setResults(null),
      )
    }, 150)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [search])

  const options = isOpen && search.trim().length >= 2 ? results : null

  function choose(airport: AirportInfo) {
    onChange(airport)
    setSearch('')
    setResults(null)
    setIsOpen(false)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!options?.length) return
    if (event.key === 'ArrowDown') setActive((active + 1) % options.length)
    else if (event.key === 'ArrowUp') setActive((active - 1 + options.length) % options.length)
    else if (event.key === 'Enter') choose(options[active])
    else if (event.key === 'Escape') setIsOpen(false)
    else return
    event.preventDefault()
  }

  return (
    <div className="field airport">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        role="combobox"
        autoComplete="off"
        placeholder="City or airport"
        aria-expanded={!!options?.length}
        aria-controls={`${id}-list`}
        aria-activedescendant={options?.length ? `${id}-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-note` : undefined}
        value={value ? nameOf(value) : search}
        onChange={(event) => {
          // Typing over a chosen airport starts a new search with what was typed.
          const text = event.target.value
          setSearch(value && text.startsWith(nameOf(value)) ? text.slice(nameOf(value).length) : value ? '' : text)
          if (value) onChange(null)
          setIsOpen(true)
        }}
        onFocus={(event) => event.target.select()}
        onBlur={() => setIsOpen(false)}
        onKeyDown={onKeyDown}
      />
      {options && (
        <ul id={`${id}-list`} role="listbox" aria-label={label}>
          {options.length === 0 && <li className="none">No airport matches “{search.trim()}”</li>}
          {options.map((airport, index) => (
            <li
              key={airport.iataCode}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              onPointerEnter={() => setActive(index)}
              // Before blur closes the list.
              onPointerDown={(event) => {
                event.preventDefault()
                choose(airport)
              }}
            >
              <span>
                {airport.city}
                <small>{airport.isSingleAirport ? airport.name : 'All airports'}</small>
              </span>
              <b>{airport.iataCode}</b>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p id={`${id}-note`} className="error">
          {error}
        </p>
      )}
    </div>
  )
}
