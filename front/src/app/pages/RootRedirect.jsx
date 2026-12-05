import { Navigate } from 'react-router'
import { selectIsAuthenticated, selectRole, useSessionStore } from '../../modules/auth'
import { homePathFor } from '../../shared/utils/roles'

export function RootRedirect() {
  const isAuthenticated = useSessionStore(selectIsAuthenticated)
  const role = useSessionStore(selectRole)
  return <Navigate to={isAuthenticated ? homePathFor(role) : '/login'} replace />
}
