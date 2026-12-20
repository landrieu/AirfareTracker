import { useCallback, useEffect, useState } from 'react'

export interface Load<T> {
  data: T | undefined
  error: Error | null
  retry: () => void
  setData: (data: T) => void
}

/** Loads when the page opens. `load` must keep its identity between renders. */
export function useLoad<T>(load: () => Promise<T>): Load<T> {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<Error | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let isOpen = true
    load().then(
      (result) => isOpen && setData(result),
      (reason: Error) => isOpen && setError(reason),
    )
    return () => {
      isOpen = false
    }
  }, [load, attempt])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((count) => count + 1)
  }, [])
  return { data, error, retry, setData }
}
