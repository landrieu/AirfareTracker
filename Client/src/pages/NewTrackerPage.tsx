import { useEffect, useState, type FormEvent } from 'react'
import type { AirportInfo } from '../../../Server/src/api/types.ts'
import { ApiError, api } from '../api.ts'
import { AirportField } from '../components/AirportField.tsx'
import { Field } from '../components/Field.tsx'
import { addDays, dayFromNow } from '../format.ts'
import { useSession } from '../session.ts'

const MAX_DAYS = 3

export function NewTrackerPage({ params }: { params: URLSearchParams }) {
  const session = useSession()
  const [from, setFrom] = useState<AirportInfo | null>(null)
  const [to, setTo] = useState<AirportInfo | null>(null)
  const [depart, setDepart] = useState({ first: params.get('depart') ?? '', last: params.get('depart') ?? '' })
  const [back, setBack] = useState({ first: params.get('return') ?? '', last: params.get('return') ?? '' })
  const [price, setPrice] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [created, setCreated] = useState<{ id: string; emailSent: boolean } | null>(null)

  const [fromCode, toCode] = [params.get('from'), params.get('to')]
  useEffect(() => {
    const fill = (code: string | null, set: (airport: AirportInfo) => void) => {
      if (!code) return
      api.airports(code).then(
        (airports) => {
          const match = airports.find(({ iataCode }) => iataCode === code)
          if (match) set(match)
        },
        // The field stays empty and can be filled by hand.
        () => undefined,
      )
    }
    fill(fromCode, setFrom)
    fill(toCode, setTo)
  }, [fromCode, toCode])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setIsSaving(true)
    setErrors({})
    try {
      setCreated(
        await api.createTracker({
          from: from?.iataCode ?? '',
          to: to?.iataCode ?? '',
          departFrom: depart.first,
          departTo: depart.last,
          returnFrom: back.first,
          returnTo: back.last,
          alertPrice: price ? Number(price) : null,
          email: session ? null : email,
        }),
      )
    } catch (reason) {
      const { fields, message } = reason as ApiError
      setErrors(Object.keys(fields).length > 0 ? fields : { form: message })
    } finally {
      setIsSaving(false)
    }
  }

  if (created) {
    return (
      <>
        <h1>Trip tracked</h1>
        <p>
          The first prices should appear within a day. Your tracker ID is <code>{created.id}</code>.
        </p>
        <p>{created.emailSent ? 'It’s also in the email we sent you.' : 'The email with this ID could not be sent, so keep it somewhere.'}</p>
        <p className="actions">
          <a className="button" href={`#/tracker/${created.id}`}>
            Open tracker
          </a>
          <a href="#/">Back to routes</a>
        </p>
      </>
    )
  }

  // The last day follows the first, and stays within reach of it.
  const range = (first: string, last: string) => ({ first, last: !last || last < first || last > addDays(first, MAX_DAYS - 1) ? first : last })
  const dateRange = (label: string, value: typeof depart, set: (range: typeof depart) => void, earliest: string, error?: string) => (
    <fieldset>
      <legend>{label}</legend>
      <Field
        label="First day"
        type="date"
        required
        min={earliest}
        value={value.first}
        onChange={({ target }) => set(target.value ? range(target.value, value.last) : { first: '', last: '' })}
      />
      <Field
        label="Last day"
        type="date"
        required
        disabled={!value.first}
        min={value.first}
        max={value.first && addDays(value.first, MAX_DAYS - 1)}
        value={value.last}
        onChange={({ target }) => set({ ...value, last: target.value })}
      />
      {error && <p className="error">{error}</p>}
    </fieldset>
  )

  return (
    <>
      <h1>Track a trip</h1>
      <p>Prices are checked three times a day. Give up to {MAX_DAYS} possible days each way to see which cost less.</p>
      <form className="sheet" onSubmit={onSubmit} noValidate>
        <div className="pair">
          <AirportField label="From" value={from} error={errors.from} onChange={setFrom} />
          <AirportField label="To" value={to} error={errors.to} onChange={setTo} />
        </div>
        <div className="pair">
          {dateRange('Leave', depart, setDepart, dayFromNow(1), errors.depart)}
          {dateRange('Return', back, setBack, depart.last || dayFromNow(1), errors.return)}
        </div>
        <div className="pair">
          <Field
            label="Price alert (€), optional"
            type="number"
            inputMode="numeric"
            min={1}
            value={price}
            error={errors.alertPrice}
            hint="We email you when the price drops below this."
            onChange={(event) => setPrice(event.target.value)}
          />
          {!session && (
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              error={errors.email}
              hint="We send the link to your tracker here."
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </div>
        {errors.form && (
          <p className="error" role="alert">
            {errors.form}
          </p>
        )}
        <button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving' : 'Track this trip'}
        </button>
      </form>
    </>
  )
}
