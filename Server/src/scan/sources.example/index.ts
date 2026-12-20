import type { FareSource } from '../source.ts'

/** Made-up prices that stay the same for the same route and dates. */
export const sources: FareSource[] = [
  {
    id: 'example',
    name: 'Example',
    search: async ({ from, to, startDate, endDate }) => {
      let seed = 0
      for (const character of from + to + startDate + endDate) seed = (seed * 31 + character.charCodeAt(0)) % 9973
      const base = 80 + (seed % 900)
      return Array.from({ length: 25 }, (_, index) => base + index * 7)
    },
  },
]
