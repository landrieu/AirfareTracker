import { useEffect, type ReactNode } from 'react'
import { Header } from './components/Header.tsx'
import { useLocation, type Location } from './router.ts'
import { AccountPage } from './pages/AccountPage.tsx'
import { ActivatePage } from './pages/ActivatePage.tsx'
import { AdminPage } from './pages/AdminPage.tsx'
import { BoardPage } from './pages/BoardPage.tsx'
import { MyTrackersPage } from './pages/MyTrackersPage.tsx'
import { NewTrackerPage } from './pages/NewTrackerPage.tsx'
import { RoutePage } from './pages/RoutePage.tsx'
import { TrackerPage } from './pages/TrackerPage.tsx'

function pageFor({ page, id, params }: Location): ReactNode {
  switch (page) {
    case '':
      return <BoardPage />
    case 'route':
      return <RoutePage key={id} id={id} />
    case 'new':
      return <NewTrackerPage key={params.toString()} params={params} />
    case 'tracker':
      return <TrackerPage key={id} id={id} />
    case 'trackers':
      return <MyTrackersPage />
    case 'login':
      return <AccountPage key="login" mode="login" />
    case 'sign-up':
      return <AccountPage key="sign-up" mode="sign-up" />
    case 'activate':
      return <ActivatePage token={id} />
    case 'admin':
      return <AdminPage />
    default:
      return (
        <>
          <h1>This page doesn’t exist</h1>
          <p>
            <a href="#/">See all routes</a>
          </p>
        </>
      )
  }
}

export function App() {
  const location = useLocation()
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0)
  }, [location.page, location.id])
  return (
    <>
      <Header page={location.page} />
      <main>{pageFor(location)}</main>
      <footer>
        <p>Return fares for one adult in economy, checked twice a day.</p>
        <p>Made by Lionel Andrieu</p>
      </footer>
    </>
  )
}
