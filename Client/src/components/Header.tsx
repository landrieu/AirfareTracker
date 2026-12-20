import { setSession, useSession } from '../session.ts'
import { goTo } from '../router.ts'

export function Header({ page }: { page: string }) {
  const session = useSession()
  const link = (name: string, label: string) => (
    <a href={`#/${name}`} aria-current={page === name ? 'page' : undefined}>
      {label}
    </a>
  )
  return (
    <header>
      <a className="brand" href="#/">
        Airfare Tracker
      </a>
      <nav aria-label="Main">
        {link('', 'Routes')}
        {session ? link('trackers', 'My trackers') : link('tracker', 'Find a tracker')}
        {session?.role === 'ADMIN' && link('admin', 'Admin')}
        {session ? (
          <button
            type="button"
            className="plain"
            onClick={() => {
              setSession(null)
              goTo('/')
            }}
          >
            Log out
          </button>
        ) : (
          link('login', 'Log in')
        )}
      </nav>
      <a className="button small" href="#/new">
        Track a trip
      </a>
    </header>
  )
}
