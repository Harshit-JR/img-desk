import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useGetMeQuery, useLogoutMutation } from '../api'
import { selectAccess } from '../session'

export default function RequireSession() {
  const access = useSelector(selectAccess)
  const { pathname, search, hash } = useLocation()
  const { data, isError, refetch } = useGetMeQuery(undefined, { skip: !access })
  const [logout] = useLogoutMutation()

  if (!access) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: pathname + search + hash }}
      />
    )
  }

  if (isError) {
    return (
      <main className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6">
        <p role="alert">Could not load your profile.</p>
        <button
          className="primary"
          onClick={() => refetch()}
        >
          Retry
        </button>
        <button
          className="secondary"
          onClick={() => logout()}
        >
          Sign out
        </button>
      </main>
    )
  }

  if (!data)
    return (
      <p
        role="status"
        className="p-8"
      >
        Loading your profile…
      </p>
    )
  return <Outlet context={data} />
}
