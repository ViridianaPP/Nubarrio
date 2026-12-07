import { Outlet } from 'react-router'
import { selectRole, useSessionStore } from '../../modules/auth'
import { ForbiddenPage } from '../pages/ForbiddenPage'

/** Restringe una sección a ciertos roles. Debe ir dentro de RequireAuth. */
export function RequireRole({ roles }) {
  const role = useSessionStore(selectRole)
  return roles.includes(role) ? <Outlet /> : <ForbiddenPage standalone={false} />
}
