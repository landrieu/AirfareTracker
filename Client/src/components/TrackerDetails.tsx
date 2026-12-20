import { useState, type FormEvent } from 'react'
import type { TrackerInfo } from '../../../Server/src/api/types.ts'
import { ApiError, api, type TrackerChanges } from '../api.ts'
import { dayRange, euros } from '../format.ts'
import { barsFor } from '../tripDates.ts'
import { DateBars } from './DateBars.tsx'
import { Field } from './Field.tsx'
import { PriceChart } from './PriceChart.tsx'

interface Props {
  tracker: TrackerInfo
  onChange: (tracker: TrackerInfo) => void
  onDelete: () => void
}

export function TrackerDetails({ tracker, onChange, onDelete }: Props) {
  const { options, history, alertPrice } = tracker
  return (
    <>
      <dl className="facts">
        <div>
          <dt>Leaving</dt>
          <dd>{dayRange(tracker.startDates)}</dd>
        </div>
        <div>
          <dt>Returning</dt>
          <dd>{dayRange(tracker.endDates)}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{tracker.isActive ? 'Checking prices' : 'Paused'}</dd>
        </div>
        <div>
          <dt>Email alert</dt>
          <dd>{tracker.isAlertActive && alertPrice ? `Below ${euros(alertPrice)}` : 'Off'}</dd>
        </div>
      </dl>
      {options.length > 0 ? (
        <>
          {options.length > 9 && <p className="hint">The cheapest return for each day out.</p>}
          <DateBars options={barsFor(options)} />
          <PriceChart points={history} label="Lowest price each day" alertPrice={tracker.isAlertActive ? alertPrice : null} />
        </>
      ) : (
        <p>{tracker.isActive ? 'No prices yet. The first ones should appear within a day.' : 'No prices yet. Resume this tracker to start checking.'}</p>
      )}
      {tracker.canEdit ? (
        <TrackerControls tracker={tracker} onChange={onChange} onDelete={onDelete} />
      ) : (
        <p className="hint">
          Is this yours? <a href="#/login">Log in</a> with the same email to pause it or change the alert.
        </p>
      )}
    </>
  )
}

function TrackerControls({ tracker, onChange, onDelete }: Props) {
  const [price, setPrice] = useState(tracker.alertPrice?.toString() ?? '')
  const [isBusy, setIsBusy] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>) {
    setIsBusy(true)
    setError('')
    try {
      await action()
    } catch (reason) {
      setError((reason as ApiError).message)
    } finally {
      setIsBusy(false)
    }
  }

  const update = (changes: TrackerChanges) => run(async () => onChange(await api.updateTracker(tracker.id, changes)))

  function saveAlert(event: FormEvent) {
    event.preventDefault()
    void update({ alertPrice: Number(price), isAlertActive: true })
  }

  return (
    <div className="controls">
      <form onSubmit={saveAlert} noValidate>
        <Field label="Price alert (€)" type="number" inputMode="numeric" min={1} value={price} onChange={(event) => setPrice(event.target.value)} />
        <button type="submit" disabled={isBusy || (tracker.isAlertActive && Number(price) === tracker.alertPrice)}>
          {tracker.isAlertActive ? 'Change alert' : 'Turn on alert'}
        </button>
        {tracker.isAlertActive && (
          <button type="button" className="plain" disabled={isBusy} onClick={() => update({ isAlertActive: false })}>
            Turn off alert
          </button>
        )}
      </form>
      <div className="actions">
        <button type="button" className="quiet" disabled={isBusy} onClick={() => update({ isActive: !tracker.isActive })}>
          {tracker.isActive ? 'Pause tracker' : 'Resume tracker'}
        </button>
        {isDeleting ? (
          <>
            <button
              type="button"
              className="danger"
              disabled={isBusy}
              onClick={() =>
                run(async () => {
                  await api.deleteTracker(tracker.id)
                  onDelete()
                })
              }
            >
              Delete it and its prices
            </button>
            <button type="button" className="plain" onClick={() => setIsDeleting(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" className="plain" onClick={() => setIsDeleting(true)}>
            Delete tracker
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
