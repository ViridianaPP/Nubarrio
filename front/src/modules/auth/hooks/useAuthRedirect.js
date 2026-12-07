import { useLocation, useNavigate } from 'react-router'
import { homePathFor } from '../../../shared/utils/roles'

const SHARED_PATHS = ['/perfil']

/**
 * Tras iniciar sesión, vuelve a la página que se intentaba abrir solo si
 * pertenece al rol del usuario; si no, lo lleva a su inicio.
 */
export function useAuthRedirect() {
  const navigate = useNavigate()
  const location = useLocation()

  return (role) => {
    const home = homePathFor(role)
    const from = location.state?.from
    const allowed = from && (from.startsWith(home) || SHARED_PATHS.some((path) => from.startsWith(path)))
    navigate(allowed ? from : home, { replace: true })
  }
}
