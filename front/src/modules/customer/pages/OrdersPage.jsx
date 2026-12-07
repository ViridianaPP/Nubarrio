import { Bike, ChevronRight, QrCode, ReceiptText, SearchX, ShoppingBag } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
} from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatCurrency, formatDateTime } from '../../../shared/utils/format'
import { onSyncComplete } from '../../../shared/sync'
import { selectUser, useSessionStore } from '../../auth'
import { CachedDataNotice } from '../components/CachedDataNotice'
import { PendingOrders } from '../components/PendingOrders'
import { useAutoRefresh } from '../hooks/useAutoRefresh'
import { listMyOrders, prefetchActiveOrders } from '../services/orderService'
import {
  CUSTOMER_ORDER_STATUS_OPTIONS,
  DELIVERY_TYPE_LABELS,
  isQrStatus,
  needsPayment,
} from '../../../shared/utils/orders'

const PAGE_SIZE = 10

export default function OrdersPage() {
  useDocumentTitle('Mis pedidos')
  const online = useOnlineStatus()
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const status = params.get('estado') ?? ''

  const queryParams = useMemo(() => ({ page, size: PAGE_SIZE, status }), [page, status])
  const { data, error, loading, reload } = useQuery(listMyOrders, queryParams)
  useAutoRefresh(reload, { intervalMs: 60000 })
  const userId = useSessionStore(selectUser)?.id ?? null
  // Al sincronizarse un pedido hecho sin conexión aparece en la lista del servidor.
  useEffect(() => onSyncComplete(({ synced, rejected }) => (synced || rejected) && reload()), [reload])

  // Guarda el detalle y el QR de los pedidos en curso para enseñarlos sin conexión.
  useEffect(() => {
    if (data && !data.fromCache) prefetchActiveOrders(data.content)
  }, [data])

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  const orders = data?.content ?? []

  return (
    <>
      <PageHeader eyebrow="Tus compras" title="Mis pedidos" description="Sigue tus pedidos y muestra tu QR al recibirlos." />

      <PendingOrders userId={userId} />

      <div className="mb-4 sm:max-w-xs">
        <Select
          label="Filtrar por estado"
          placeholder="Todos los pedidos"
          options={CUSTOMER_ORDER_STATUS_OPTIONS}
          value={status}
          onChange={(event) => updateParams({ estado: event.target.value, pagina: null })}
        />
      </div>

      {data && (data.fromCache || !online) && (
        <CachedDataNotice cachedAt={data.cachedAt} className="mb-4">
          El estado de tus pedidos puede haber cambiado; se actualizará al volver la conexión.
        </CachedDataNotice>
      )}
      {error && data && !error.offline && (
        <Alert tone="error" title="No pudimos actualizar tus pedidos" className="mb-4">
          {error.message}
        </Alert>
      )}

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <OrdersSkeleton />
      ) : orders.length === 0 ? (
        <Card>
          {status ? (
            <EmptyState
              icon={SearchX}
              title="Sin pedidos con ese estado"
              action={
                <Button variant="secondary" onClick={() => updateParams({ estado: null, pagina: null })}>
                  Ver todos
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={ReceiptText}
              title="Aún no tienes pedidos"
              description="Cuando hagas tu primer pedido lo verás aquí."
              action={
                <Link to="/cliente" className={buttonClasses()}>
                  Explorar tiendas
                </Link>
              }
            />
          )}
        </Card>
      ) : (
        <>
          <ul className="space-y-3" aria-busy={loading || undefined}>
            {orders.map((order) => (
              <li key={order.id}>
                <OrderCard order={order} />
              </li>
            ))}
          </ul>
          {data.totalPages > 1 && (
            <div className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-900/5">
              <Pagination
                page={data.page}
                size={data.size}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                disabled={loading}
                onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
              />
            </div>
          )}
        </>
      )}
    </>
  )
}

function OrderCard({ order }) {
  const DeliveryIcon = order.deliveryType === 'DELIVERY' ? Bike : ShoppingBag
  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
      <Link to={`/cliente/pedidos/${order.id}`} className="group flex min-w-0 flex-1 items-start gap-3.5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <DeliveryIcon className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-extrabold text-stone-900">{order.storeName}</span>
            <OrderStatusBadge status={order.status} paymentMethod={order.paymentMethod} />
          </span>
          <span className="mt-0.5 block text-sm text-stone-600">
            Pedido #{order.id} · {formatDateTime(order.createdAt)}
          </span>
          <span className="block text-sm text-stone-600">
            {DELIVERY_TYPE_LABELS[order.deliveryType]} · {order.itemCount}{' '}
            {order.itemCount === 1 ? 'producto' : 'productos'} ·{' '}
            <strong className="text-stone-900">{formatCurrency(order.total)}</strong>
          </span>
        </span>
        <ChevronRight className="mt-1 size-5 shrink-0 text-brand-700 transition-transform group-hover:translate-x-1 sm:hidden" aria-hidden="true" />
      </Link>
      <div className="flex gap-2 sm:shrink-0">
        {isQrStatus(order.status) && (
          <Link
            to={`/cliente/pedidos/${order.id}/qr`}
            className={buttonClasses({ className: 'flex-1 sm:flex-none' })}
            aria-label={`Mostrar QR del pedido ${order.id}`}
          >
            <QrCode className="size-5" aria-hidden="true" />
            QR
          </Link>
        )}
        {needsPayment(order) && (
          <Link to={`/cliente/pedidos/${order.id}/pagar`} className={buttonClasses({ variant: 'accent', className: 'flex-1 sm:flex-none' })}>
            Pagar
          </Link>
        )}
        <Link
          to={`/cliente/pedidos/${order.id}`}
          className={buttonClasses({ variant: 'secondary', className: 'hidden sm:inline-flex' })}
          aria-label={`Ver detalle del pedido ${order.id}`}
        >
          Ver detalle
        </Link>
      </div>
    </Card>
  )
}

function OrdersSkeleton() {
  return (
    <div className="space-y-3" aria-label="Cargando pedidos">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl bg-white p-5 ring-1 ring-stone-900/5">
          <Skeleton className="size-12 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}
