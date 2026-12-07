import { ChevronRight, ClipboardList, RefreshCw, Store, Tags, Users } from 'lucide-react'
import { Link } from 'react-router'
import { selectUser, useSessionStore } from '../../auth'
import { Alert, Card, ErrorState, OrderStatusBadge, Skeleton } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatNumber } from '../../../shared/utils/format'
import { ORDER_STATUS, SERVER_ORDER_STATUSES } from '../../../shared/utils/orders'
import { FeatureCard, FeatureGrid } from '../components/FeatureCard'
import { StatNote, StatTile } from '../components/StatTile'
import { WelcomeHero } from '../components/WelcomeHero'
import { getAdminSummary } from '../services/adminSummaryService'

const NO_PARAMS = {}

export default function AdminHomePage() {
  useDocumentTitle('Inicio')
  const user = useSessionStore(selectUser)
  const { data, error, loading, reload } = useQuery(getAdminSummary, NO_PARAMS)

  const users = data?.users
  const stores = data?.stores
  const orders = data?.orders
  const categories = data?.categories

  return (
    <>
      <WelcomeHero user={user} message="Desde aquí cuidas que el barrio funcione: cuentas, tiendas y pedidos." />

      <section className="mt-8" aria-labelledby="summary-title">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="summary-title" className="text-lg font-extrabold text-stone-900">
            Resumen
          </h2>
          {data && (
            <button
              type="button"
              onClick={reload}
              disabled={loading}
              className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-brand-700 hover:bg-brand-50 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} aria-hidden="true" />
              Actualizar
            </button>
          )}
        </div>

        {error && !data ? (
          <Card>
            <ErrorState error={error} onRetry={reload} />
          </Card>
        ) : (
          <>
            {error && data && (
              <Alert tone={error.offline ? 'warning' : 'error'} title="No pudimos actualizar el resumen" className="mb-4">
                {error.offline ? 'Estás viendo la última información cargada.' : error.message}
              </Alert>
            )}
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4" aria-busy={loading || undefined}>
              <StatTile
                icon={Store}
                title="Tiendas activas"
                to="/admin/tiendas?estado=ACTIVE"
                section={stores}
                value={formatNumber(stores?.data?.active)}
              >
                <StatNote alert={stores?.data?.suspended > 0}>
                  {formatNumber(stores?.data?.suspended)} {stores?.data?.suspended === 1 ? 'suspendida' : 'suspendidas'}
                </StatNote>
              </StatTile>
              <StatTile
                icon={ClipboardList}
                title="Pedidos en curso"
                to="/admin/pedidos"
                section={orders}
                value={formatNumber(orders?.data?.inProgress)}
              >
                <StatNote alert={orders?.data?.byStatus[ORDER_STATUS.PENDING_CONFIRMATION] > 0}>
                  {formatNumber(orders?.data?.byStatus[ORDER_STATUS.PENDING_CONFIRMATION])} por confirmar
                </StatNote>{' '}
                · {formatNumber(orders?.data?.total)} en total
              </StatTile>
              <StatTile
                icon={Users}
                title="Usuarios"
                to="/admin/usuarios"
                section={users}
                value={formatNumber(users?.data?.total)}
              >
                {formatNumber(users?.data?.customers)} clientes · {formatNumber(users?.data?.sellers)} vendedores ·{' '}
                {formatNumber(users?.data?.admins)} admin.
              </StatTile>
              <StatTile
                icon={Tags}
                title="Categorías activas"
                to="/admin/categorias"
                section={categories}
                value={formatNumber(categories?.data?.active)}
              >
                de {formatNumber(categories?.data?.total)} en el catálogo
              </StatTile>
            </div>

            <OrdersByStatus section={orders} />
          </>
        )}
      </section>

      <FeatureGrid title="Accesos directos">
        <FeatureCard
          icon={Users}
          title="Usuarios"
          description="Crea cuentas, cambia roles y suspende accesos."
          to="/admin/usuarios"
        />
        <FeatureCard
          icon={Store}
          title="Tiendas"
          description="Revisa las tienditas registradas y suspende o reactiva."
          to="/admin/tiendas"
        />
        <FeatureCard
          icon={Tags}
          title="Categorías"
          description="Organiza el catálogo general de productos."
          to="/admin/categorias"
        />
        <FeatureCard
          icon={ClipboardList}
          title="Pedidos"
          description="Da seguimiento a los pedidos de todo el barrio."
          to="/admin/pedidos"
        />
      </FeatureGrid>
    </>
  )
}

/** Conteo de pedidos por estado; cada fila abre el listado ya filtrado. */
function OrdersByStatus({ section }) {
  if (section?.error) return null
  const byStatus = section?.data?.byStatus
  const max = byStatus ? Math.max(...Object.values(byStatus), 1) : 1

  return (
    <Card className="mt-4 p-4 sm:p-6" aria-labelledby="orders-by-status-title">
      <h3 id="orders-by-status-title" className="font-extrabold text-stone-900">
        Pedidos por estado
      </h3>
      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
        {SERVER_ORDER_STATUSES.map((status) => (
          <li key={status}>
            {byStatus ? (
              <Link
                to={`/admin/pedidos?estado=${status}`}
                className="group flex min-h-12 items-center gap-3 rounded-xl px-2 hover:bg-cream"
              >
                <span className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                  <OrderStatusBadge status={status} />
                </span>
                <span
                  className="h-2 w-16 shrink-0 overflow-hidden rounded-full bg-stone-100 sm:w-auto sm:flex-1"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-brand-500"
                    style={{ width: `${(byStatus[status] / max) * 100}%` }}
                  />
                </span>
                <span className="w-10 text-right font-bold text-stone-900 tabular-nums">
                  {formatNumber(byStatus[status])}
                </span>
                <ChevronRight className="size-4 shrink-0 text-stone-400 group-hover:text-brand-700" aria-hidden="true" />
              </Link>
            ) : (
              <div className="flex min-h-12 items-center gap-3 px-2" aria-hidden="true">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-2 flex-1" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
