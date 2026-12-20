import type { ReactNode } from 'react'
import type { Load as LoadState } from '../useLoad.ts'

interface Props<T> {
  state: LoadState<T>
  waiting: string
  children: (data: T) => ReactNode
}

/** Shows the waiting text, the problem with a way to try again, or the result. */
export function Load<T>({ state: { data, error, retry }, waiting, children }: Props<T>) {
  if (data !== undefined) return children(data)
  if (!error) return <p role="status">{waiting}</p>
  return (
    <div className="problem" role="alert">
      <p>{error.message}</p>
      <button type="button" onClick={retry}>
        Try again
      </button>
    </div>
  )
}
