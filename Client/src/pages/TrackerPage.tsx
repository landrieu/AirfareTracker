import { useCallback, useState, type FormEvent } from 'react'
import { api } from '../api.ts'
import { Field } from '../components/Field.tsx'
import { Load } from '../components/Load.tsx'
import { TrackerDetails } from '../components/TrackerDetails.tsx'
import { goTo } from '../router.ts'
import { useLoad } from '../useLoad.ts'

export function TrackerPage({ id }: { id: string }) {
  return id ? <FoundTracker id={id} /> : <FindTracker />
}

function FindTracker({ missing }: { missing?: string }) {
  const [id, setId] = useState(missing ?? '')
  const [error, setError] = useState(missing && 'No tracker has this ID. Check it against your email.')

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const wanted = id.trim()
    if (/^[0-9a-f]{24}$/i.test(wanted)) goTo(`/tracker/${wanted}`)
    else setError('A tracker ID has 24 letters and numbers. You can copy it from your email.')
  }

  return (
    <>
      <h1>Find a tracker</h1>
      <form className="sheet narrow" onSubmit={onSubmit} noValidate>
        <Field
          label="Tracker ID"
          autoComplete="off"
          spellCheck={false}
          value={id}
          error={error || undefined}
          hint="It’s in the email you got when you tracked the trip."
          onChange={(event) => setId(event.target.value)}
        />
        <button type="submit">Open tracker</button>
      </form>
    </>
  )
}

function FoundTracker({ id }: { id: string }) {
  const state = useLoad(useCallback(() => api.tracker(id), [id]))
  return (
    <Load state={state} waiting="Loading tracker">
      {(tracker) =>
        tracker ? (
          <>
            <h1>
              {tracker.from.city} to {tracker.to.city}
            </h1>
            <TrackerDetails tracker={tracker} onChange={state.setData} onDelete={() => goTo('/trackers')} />
          </>
        ) : (
          <FindTracker missing={id} />
        )
      }
    </Load>
  )
}
