import { useEffect, useState, type FormEvent } from 'react'
import type { AirportInfo } from '../../../Server/src/api/types.ts'
import { ApiError, api } from '../api.ts'
import { AirportField } from '../components/AirportField.tsx'
import { Field } from '../components/Field.tsx'
import { dayFromNow } from '../format.ts'
import { spread, type Flexible } from '../tripDates.ts'
import { useSession } from '../session.ts'

const FLEXIBILITY = [0, 1, 2, 3]

export function NewTrackerPage({ params }: { params: URLSearchParams }) {
  const session = useSession()
  const [from, setFrom] = useState<AirportInfo | null>(null)
  const [to, setTo] = useState<AirportInfo | null>(null)
  const [leave, setLeave] = useState<Flexible>({ date: params.get('depart') ?? '', days: 0 })
  const [comeBack, setComeBack] = useState<Flexible>({ date: params.get('return') ?? '', days: 0 })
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
    const depart = spread(leave, dayFromNow(1))
    // A return can't be searched before the last day out.
    const back = spread(comeBack, depart.last || dayFromNow(1))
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

  const dateChoice = (label: string, value: Flexible, set: (value: Flexible) => void, earliest: string, error?: string) => (
    <fieldset>
      <legend>{label}</legend>
      <Field label="Date" type="date" required min={earliest} value={value.date} onChange={({ target }) => set({ ...value, date: target.value })} />
      <div className="field">
        <label htmlFor={`${label}-flex`}>Flexibility</label>
        <select id={`${label}-flex`} value={value.days} onChange={({ target }) => set({ ...value, days: Number(target.value) })}>
          {FLEXIBILITY.map((days) => (
            <option key={days} value={days}>
              {days === 0 ? 'Exact date' : `± ${days} day${days > 1 ? 's' : ''}`}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="error">{error}</p>}
    </fieldset>
  )

  return (
    <>
      <h1>Track a trip</h1>
      <p>Prices are checked three times a day. If your dates can move, choose how many days either way, to see which cost less.</p>
      <form className="sheet" onSubmit={onSubmit} noValidate>
        <div className="pair">
          <AirportField label="From" value={from} error={errors.from} onChange={setFrom} />
          <AirportField label="To" value={to} error={errors.to} onChange={setTo} />
        </div>
        <div className="pair">
          {dateChoice('Leave', leave, setLeave, dayFromNow(1), errors.depart)}
          {dateChoice('Return', comeBack, setComeBack, leave.date || dayFromNow(1), errors.return)}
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
