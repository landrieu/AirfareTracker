import { useCallback } from 'react'
import { api } from '../api.ts'
import { useLoad } from '../useLoad.ts'

export function ActivatePage({ token }: { token: string }) {
  const { data, error } = useLoad(useCallback(() => api.activateAccount(token), [token]))
  if (error) {
    return (
      <>
        <h1>Your account isn’t active yet</h1>
        <p>{error.message}</p>
        <a className="button" href="#/sign-up">
          Sign up again
        </a>
      </>
    )
  }
  if (!data) return <p role="status">Activating your account</p>
  return (
    <>
      <h1>Your account is active</h1>
      <a className="button" href="#/login">
        Log in
      </a>
    </>
  )
}
