import { Bike, ClipboardList, SearchX, ShoppingBag } from 'lucide-react'
import {
  Alert,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  ListSkeleton,
  OrderStatusBadge,
  PageHeader,
  Pagination,
  PaymentStatusBadge,
} from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../shared/hooks/useQuery'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { formatCurrency, formatDateTime } from '../../../shared/utils/format'
import { deliveryTypeLabel, paymentMethodLabel } from '../../../shared/utils/orders'
import { listStores } from '../../admin-stores/services/storeService'
import { OrderFilters } from '../components/OrderFilters'
import { listOrders } from '../services/orderService'

const PAGE_SIZE = 10
// El selector muestra hasta 100 tiendas (máximo por página del back), ordenadas como las regresa la API.
const STORE_OPTIONS_QUERY = { page: 0, size: 100 }

export default function OrdersPage() {
  useDocumentTitle('Pedidos')
  const { params, page, setFilter, setPage, clearFilters } = useUrlFilters()
  const storeId = params.get('tienda') ?? ''
  const status = params.get('estado') ?? ''

  const { data, error, loading, reload } = useQuery(listOrders, { page, size: PAGE_SIZE, storeId, status })
  const { data: storesPage } = useQuery(listStores, STORE_OPTIONS_QUERY)

  const orders = data?.content ?? []
  const hasFilters = Boolean(storeId || status)

  const columns = [
    { key: 'order', header: 'Pedido', render: (order) => <OrderReference order={order} /> },
    { key: 'store', header: 'Tienda', render: (order) => <span className="font-semibold">{order.storeName}</span> },
    { key: 'customer', header: 'Cliente', render: (order) => order.customerName },
    { key: 'delivery', header: 'Entrega y pago', render: (order) => <DeliveryInfo order={order} /> },
    {
      key: 'total',
      header: 'Total',
      className: 'whitespace-nowrap text-right',
      render: (order) => <span className="font-bold text-stone-900">{formatCurrency(order.total)}</span>,
    },
    { key: 'status', header: 'Estado', render: (order) => <OrderBadges order={order} /> },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Pedidos"
        description={data ? countLabel(data.totalElements, hasFilters) : 'Supervisa los pedidos de todas las tiendas.'}
      />

      <Alert tone="info" className="mb-4">
        Vista de solo lectura: cada tienda atiende y actualiza sus propios pedidos.
      </Alert>

      <Card className="overflow-hidden">
        <OrderFilters
          stores={storesPage?.content ?? null}
          storeId={storeId}
          status={status}
          onStoreChange={(value) => setFilter('tienda', value)}
          onStatusChange={(value) => setFilter('estado', value)}
        />
        {error && data && (
          <div className="px-4 pb-4 sm:px-6">
            <Alert tone={error.offline ? 'warning' : 'error'} title="No pudimos actualizar la lista">
              {error.offline ? 'Estás viendo la última información cargada.' : error.message}{' '}
              <button type="button" onClick={reload} className="cursor-pointer font-bold underline underline-offset-2">
                Reintentar
              </button>
            </Alert>
          </div>
        )}
        <div className="border-t border-stone-100">
          {error && !data ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !data ? (
            <ListSkeleton label="Cargando pedidos" rounded="rounded-xl" />
          ) : orders.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Sin resultados"
                description="No hay pedidos con esos filtros."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="Aún no hay pedidos"
                description="Aquí verás los pedidos en cuanto los clientes empiecen a comprar."
              />
            )
          ) : (
            <>
              <DataTable
                caption="Lista de pedidos"
                columns={columns}
                rows={orders}
                busy={loading}
                renderCard={(order) => (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <OrderReference order={order} />
                      <span className="font-extrabold text-stone-900">{formatCurrency(order.total)}</span>
                    </div>
                    <p className="text-sm text-stone-700">
                      <span className="font-bold">{order.storeName}</span>
                      <span className="text-stone-400"> · </span>
                      {order.customerName}
                    </p>
                    <DeliveryInfo order={order} />
                    <OrderBadges order={order} />
                  </div>
                )}
              />
              <Pagination
                page={data.page}
                size={data.size}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                disabled={loading}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </Card>
    </>
  )
}

function OrderReference({ order }) {
  return (
    <div className="min-w-0">
      <p className="font-bold whitespace-nowrap text-stone-900">Pedido #{order.id}</p>
      <p className="text-sm whitespace-nowrap text-stone-600">{formatDateTime(order.createdAt)}</p>
    </div>
  )
}

function DeliveryInfo({ order }) {
  const Icon = order.deliveryType === 'DELIVERY' ? Bike : ShoppingBag
  return (
    <div className="text-sm text-stone-700">
      <p className="flex items-center gap-1.5 whitespace-nowrap">
        <Icon className="size-4 text-stone-400" aria-hidden="true" />
        {deliveryTypeLabel(order.deliveryType)}
      </p>
      <p className="text-stone-500">
        {paymentMethodLabel(order.paymentMethod)} · {order.itemCount} {order.itemCount === 1 ? 'producto' : 'productos'}
      </p>
    </div>
  )
}

function OrderBadges({ order }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <OrderStatusBadge status={order.status} />
      <PaymentStatusBadge status={order.paymentStatus} />
    </div>
  )
}

function countLabel(total, filtered) {
  const noun = total === 1 ? 'pedido' : 'pedidos'
  return filtered ? `${total} ${noun} con esos filtros` : `${total} ${noun} en total`
}
