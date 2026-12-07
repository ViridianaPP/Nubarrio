import { Navigate } from 'react-router'
import { ErrorState, LoadingScreen } from '../../../../shared/components'
import { useSeller } from '../../hooks/sellerContext'

/** Muestra el contenido solo cuando la tienda del vendedor ya cargó; sin tienda, lleva a registrarla. */
export function StoreRequired({ children }) {
  const { store, loading, error, reload } = useSeller()
  if (loading) return <LoadingScreen label="Cargando tu tienda…" />
  if (store === undefined && error) return <ErrorState error={error} onRetry={reload} />
  if (store === null) return <Navigate to="/vendedor/tienda" replace />
  return children
}
