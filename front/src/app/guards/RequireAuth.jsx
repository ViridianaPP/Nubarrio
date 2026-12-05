import { Navigate, Outlet, useLocation } from 'react-router'
import { selectIsAuthenticated, useSessionStore } from '../../modules/auth'

/** Solo deja pasar con sesión activa; si no, manda a login recordando a dónde iba. */
export function RequireAuth() {
  const isAuthenticated = useSessionStore(selectIsAuthenticated)
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}
