import { Store } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState, ErrorState, LoadingScreen, buttonClasses } from '../../../shared/components'
import { useSeller } from '../hooks/sellerContext'

/**
 * Muestra `children` solo cuando el vendedor ya tiene tienda. Mientras carga, si falla
 * o si aún no la ha creado, muestra el estado correspondiente.
 */
export function StoreGate({ children }) {
  const { store, loading, error, reload } = useSeller()
  if (loading) return <LoadingScreen label="Cargando tu tienda…" />
  if (store === undefined && error) return <ErrorState error={error} onRetry={reload} />
  if (!store) {
    return (
      <EmptyState
        icon={Store}
        title="Primero registra tu tienda"
        description="Necesitas una tienda para dar de alta productos y llevar tu inventario."
        action={
          <Link to="/vendedor/tienda" className={buttonClasses()}>
            Registrar mi tienda
          </Link>
        }
      />
    )
  }
  return children
}
