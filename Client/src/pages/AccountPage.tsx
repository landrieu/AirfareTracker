import { useState, type FormEvent } from 'react'
import { ApiError, api } from '../api.ts'
import { Field } from '../components/Field.tsx'
import { goTo } from '../router.ts'
import { setSession } from '../session.ts'

export function AccountPage({ mode }: { mode: 'login' | 'sign-up' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSending, setIsSending] = useState(false)
  const [sent, setSent] = useState<boolean | null>(null)
  const isLogin = mode === 'login'

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setIsSending(true)
    setErrors({})
    try {
      if (isLogin) {
        setSession(await api.logIn(email, password))
        goTo('/trackers')
      } else setSent(await api.register(email, password))
    } catch (reason) {
      const { fields, message } = reason as ApiError
      setErrors(Object.keys(fields).length > 0 ? fields : { form: message })
    } finally {
      setIsSending(false)
    }
  }

  if (sent !== null) {
    return sent ? (
      <>
        <h1>Check your email</h1>
        <p>Open the link sent to {email} to activate your account. It works for 7 days.</p>
      </>
    ) : (
      <>
        <h1>The activation email wasn’t sent</h1>
        <p>Your account is saved but not active yet. Sign up again with the same email to get a new link.</p>
        <button type="button" onClick={() => setSent(null)}>
          Try again
        </button>
      </>
    )
  }

  return (
    <>
      <h1>{isLogin ? 'Log in' : 'Create an account'}</h1>
      <p>{isLogin ? 'See and change the trips you follow.' : 'Follow up to 6 trips at once, and change them in one place.'}</p>
      <form className="sheet narrow" onSubmit={onSubmit} noValidate>
        <Field label="Email" type="email" autoComplete="email" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
        <Field
          label="Password"
          type="password"
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          value={password}
          error={errors.password}
          hint={isLogin ? undefined : 'At least 6 characters.'}
          onChange={(event) => setPassword(event.target.value)}
        />
        {errors.form && (
          <p className="error" role="alert">
            {errors.form}
          </p>
        )}
        <button type="submit" disabled={isSending}>
          {isLogin ? 'Log in' : 'Create account'}
        </button>
        <p className="hint">
          {isLogin ? (
            <>
              No account? <a href="#/sign-up">Create one</a>
            </>
          ) : (
            <>
              Already have one? <a href="#/login">Log in</a>
            </>
          )}
        </p>
      </form>
    </>
  )
}
