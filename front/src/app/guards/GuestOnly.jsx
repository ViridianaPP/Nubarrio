import { Navigate, Outlet } from 'react-router'
import { selectIsAuthenticated, selectRole, useSessionStore } from '../../modules/auth'
import { homePathFor } from '../../shared/utils/roles'

/** Login y registro: si ya hay sesión, lleva al inicio de su rol. */
export function GuestOnly() {
  const isAuthenticated = useSessionStore(selectIsAuthenticated)
  const role = useSessionStore(selectRole)
  return isAuthenticated ? <Navigate to={homePathFor(role)} replace /> : <Outlet />
}
