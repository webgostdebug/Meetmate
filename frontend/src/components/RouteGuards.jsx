import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Loading() {
  return <div className="flex min-h-screen items-center justify-center text-5xl" role="status" aria-label="Loading">📍</div>
}

/** Only logged-in users may see the nested routes. Everyone else goes to /login. */
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** Login/Register pages: logged-in users are sent straight to the app. */
export function PublicOnly() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (user) return <Navigate to="/app" replace />
  return <Outlet />
}
