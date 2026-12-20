import type { TrackerInfo } from '../../../Server/src/api/types.ts'
import { api } from '../api.ts'
import { Load } from '../components/Load.tsx'
import { dayRange, euros } from '../format.ts'
import { useSession } from '../session.ts'
import { useLoad } from '../useLoad.ts'
import { AccountPage } from './AccountPage.tsx'

export function MyTrackersPage() {
  return useSession() ? <MyTrackers /> : <AccountPage mode="login" />
}

function MyTrackers() {
  const state = useLoad(api.myTrackers)
  return (
    <>
      <h1>My trackers</h1>
      <Load state={state} waiting="Loading your trackers">
        {(trackers) =>
          trackers.length === 0 ? (
            <>
              <p>You’re not following any trip yet.</p>
              <a className="button" href="#/new">
                Track a trip
              </a>
            </>
          ) : (
            <ul className="trackers">
              {trackers.map((tracker) => (
                <TrackerRow key={tracker.id} tracker={tracker} />
              ))}
            </ul>
          )
        }
      </Load>
    </>
  )
}

function TrackerRow({ tracker }: { tracker: TrackerInfo }) {
  const { id, from, to, startDates, isActive, isAlertActive, alertPrice, options } = tracker
  return (
    <li>
      <a href={`#/tracker/${id}`}>
        <span>
          <b>
            {from.city} to {to.city}
          </b>
          <small>Leaving {dayRange(startDates)}</small>
        </span>
        <span>
          {isActive ? 'Checking prices' : 'Paused'}
          <small>{isAlertActive && alertPrice ? `Alert below ${euros(alertPrice)}` : 'No alert'}</small>
        </span>
        <strong>{options.length > 0 ? euros(options[0].price) : 'No price yet'}</strong>
      </a>
    </li>
  )
}
