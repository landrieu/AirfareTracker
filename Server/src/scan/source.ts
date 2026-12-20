import { existsSync } from 'node:fs'
import type { Day } from '../domain/dates.ts'

export interface FareSearch {
  from: string
  to: string
  startDate: Day
  endDate: Day
}

export interface FareSource {
  /** Saved with every price and in trackers, so it must not change. */
  id: string
  name: string
  /** Prices in euros for one adult, return. Empty when there are no flights. */
  search(search: FareSearch): Promise<number[]>
}

/** The real sources are not in the public repository. FARE_SOURCES=example uses made-up prices. */
export async function loadSources(): Promise<FareSource[]> {
  const folder = process.env.FARE_SOURCES === 'example' ? 'sources.example' : 'sources'
  const url = new URL(`./${folder}/index.ts`, import.meta.url)
  if (!existsSync(url)) throw new Error(`No fare sources in Server/src/scan/${folder}. Set FARE_SOURCES=example to use made-up prices.`)
  return ((await import(url.href)) as { sources: FareSource[] }).sources
}

/** The sources a tracker asks for, or all of them when its own are gone. */
export function sourcesFor(wanted: string[], available: FareSource[]): FareSource[] {
  const matching = available.filter(({ id, name }) => wanted.includes(id) || wanted.includes(name))
  return matching.length > 0 ? matching : available
}
