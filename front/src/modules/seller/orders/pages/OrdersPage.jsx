import { CircleCheckBig, ListChecks, RefreshCw, ScanLine } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Alert, Card, EmptyState, ErrorState, IconButton, PageHeader, Pagination, Skeleton } from '../../../../shared/components'
import { buttonClasses } from '../../../../shared/components/styles'
import { useDocumentTitle } from '../../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../../shared/hooks/useQuery'
import { cn } from '../../../../shared/utils/cn'
import { ORDER_STATUS } from '../../../../shared/utils/orders'
import { useSeller } from '../../hooks/sellerContext'
import { OrderCard } from '../components/OrderCard'
import { ReasonDialog } from '../components/ReasonDialog'
import { StoreRequired } from '../components/StoreRequired'
import { useNow } from '../hooks/useNow'
import { useOrderActions } from '../hooks/useOrderActions'
import { usePolling } from '../hooks/usePolling'
import { listStoreOrders } from '../services/storeOrderService'
import { refreshInbox, useSellerOrdersStore } from '../store/sellerOrdersStore'
import { formatRelative } from '../../utils/dates'
import { loadSeen } from '../utils/seen'
import { DEFAULT_STAGE, FINAL_STAGE, REJECT_REASONS, STAGES, stageByKey } from '../utils/stages'

const REFRESH_MS = 25000
const HIGHLIGHT_STATUSES = [ORDER_STATUS.PENDING_CONFIRMATION, ORDER_STATUS.CONFIRMED]

export default function OrdersPage() {
  useDocumentTitle('Pedidos')
  return (
    <StoreRequired>
      <OrdersInbox />
    </StoreRequired>
  )
}

function OrdersInbox() {
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const { canWrite, suspended } = useSeller()
  const now = useNow(30000)
  const [params, setParams] = useSearchParams()
  const stage = stageByKey(params.get('etapa')) ?? stageByKey(DEFAULT_STAGE)

  const inbox = useSellerOrdersStore((state) => state.inbox)
  const inboxError = useSellerOrdersStore((state) => state.error)
  const refreshing = useSellerOrdersStore((state) => state.loading)
  usePolling(refreshInbox, { intervalMs: REFRESH_MS })

  const [rejecting, setRejecting] = useState(null)
  const { changeStatus, pending } = useOrderActions()

  // Pedidos aún no vistos en este dispositivo (se resaltan hasta abrirlos o atenderlos).
  const seen = useMemo(() => {
    if (!inbox) return null
    const ids = Object.values(inbox.byStatus).flatMap((group) => group.content.map((order) => order.id))
    return loadSeen(ids)
  }, [inbox])
  const isNew = useCallback((order) => Boolean(seen) && HIGHLIGHT_STATUSES.includes(order.status) && !seen.has(order.id), [seen])

  useNewOrderAlerts(inbox)

  const disabledReason = !online
    ? 'Necesitas conexión para cambiar el pedido'
    : suspended
      ? 'Tu tienda está suspendida'
      : undefined
  const actionsDisabled = !online || !canWrite

  const counts = useMemo(() => {
    if (!inbox) return {}
    return Object.fromEntries(
      STAGES.filter((item) => item.key !== FINAL_STAGE).map((item) => [
        item.key,
        item.statuses.reduce((sum, status) => sum + (inbox.byStatus[status]?.totalElements ?? 0), 0),
      ]),
    )
  }, [inbox])

  const selectStage = (key) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('etapa', key)
        next.delete('estado')
        next.delete('pagina')
        return next
      },
      { replace: true },
    )

  const confirmReject = async (reason) => {
    const done = await changeStatus(rejecting, ORDER_STATUS.REJECTED, reason)
    if (done) setRejecting(null)
  }

  return (
    <>
      <PageHeader
        eyebrow="Pedidos en línea"
        title="Pedidos"
        description="Prepara los pedidos, avánzalos de etapa y valida la entrega con el QR del cliente."
        actions={
          <Link
            to="/vendedor/entregar"
            className={buttonClasses({ variant: 'accent', size: 'lg', className: 'w-full sm:w-auto' })}
          >
            <ScanLine className="size-5" aria-hidden="true" />
            Validar entrega
          </Link>
        }
      />

      <div className="mb-4 flex items-center justify-between gap-3 text-sm text-stone-600">
        <p aria-live="polite">
          {inbox ? (
            <>
              Actualizado {formatRelative(inbox.fetchedAt, now)} · se actualiza solo
            </>
          ) : (
            'Cargando pedidos…'
          )}
        </p>
        <IconButton
          icon={RefreshCw}
          label="Actualizar pedidos"
          onClick={refreshInbox}
          disabled={!online || refreshing}
          className={cn(refreshing && '[&_svg]:animate-spin')}
        />
      </div>

      {!online && inbox && (
        <Alert tone="warning" title="Sin conexión" className="mb-4">
          Ves la última información que se cargó. Para cambiar pedidos y validar entregas necesitas internet.
        </Alert>
      )}
      {inboxError && inbox && online && !inboxError.offline && (
        <Alert tone="error" title="No pudimos actualizar los pedidos" className="mb-4">
          {inboxError.message}
        </Alert>
      )}

      <StageTabs active={stage.key} counts={counts} onSelect={selectStage} />

      <div id="stage-panel" className="mt-4">
        {stage.key === FINAL_STAGE ? (
          <FinishedOrders now={now} />
        ) : inboxError && !inbox ? (
          <ErrorState error={inboxError} onRetry={refreshInbox} />
        ) : !inbox ? (
          <CardsSkeleton />
        ) : (
          <StageOrders
            stage={stage}
            inbox={inbox}
            now={now}
            isNew={isNew}
            busy={pending}
            disabled={actionsDisabled}
            disabledReason={disabledReason}
            onAdvance={(order, status) => changeStatus(order, status)}
            onDeliver={(order) => navigate(`/vendedor/entregar?pedido=${order.id}`)}
            onReject={setRejecting}
          />
        )}
      </div>

      <ReasonDialog
        open={Boolean(rejecting)}
        title={`¿Rechazar el pedido #${rejecting?.id ?? ''}?`}
        description="Las existencias apartadas vuelven al inventario y, si ya pagó en línea, se le reembolsa. El cliente verá el motivo."
        confirmLabel="Rechazar pedido"
        suggestions={REJECT_REASONS}
        loading={Boolean(pending)}
        onConfirm={confirmReject}
        onClose={() => setRejecting(null)}
      />
    </>
  )
}

/** Avisa (toast y vibración) cuando una actualización trae pedidos nuevos por preparar. */
function useNewOrderAlerts(inbox) {
  const known = useRef(null)
  useEffect(() => {
    if (!inbox) return
    const ids = (inbox.byStatus[ORDER_STATUS.CONFIRMED]?.content ?? []).map((order) => order.id)
    if (known.current) {
      const fresh = ids.filter((id) => !known.current.has(id))
      if (fresh.length > 0) {
        toast.info(fresh.length === 1 ? `Llegó el pedido #${fresh[0]}` : `Llegaron ${fresh.length} pedidos nuevos`, {
          id: 'seller-new-orders',
          description: 'Está en "Por preparar".',
        })
        navigator.vibrate?.([120, 60, 120])
      }
    }
    known.current = new Set([...(known.current ?? []), ...ids])
  }, [inbox])
}

function StageTabs({ active, counts, onSelect }) {
  return (
    <nav aria-label="Etapas de los pedidos" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-2">
        {STAGES.map((item) => {
          const selected = item.key === active
          const count = counts[item.key]
          const attention = item.key === DEFAULT_STAGE && count > 0
          return (
            <li key={item.key}>
              <button
                type="button"
                aria-pressed={selected}
                aria-controls="stage-panel"
                onClick={() => onSelect(item.key)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap ring-1 transition-colors ring-inset',
                  selected ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50',
                )}
              >
                {item.label}
                {count !== undefined && (
                  <span
                    className={cn(
                      'min-w-6 rounded-full px-1.5 text-xs leading-6 tabular-nums',
                      selected ? 'bg-white/20 text-white' : attention ? 'bg-accent-700 text-white' : 'bg-stone-100 text-stone-700',
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function StageOrders({ stage, inbox, now, isNew, ...cardProps }) {
  // Del más antiguo al más reciente: se atiende primero a quien lleva más tiempo esperando.
  const groups = stage.statuses.map((status) => inbox.byStatus[status] ?? { content: [], totalElements: 0 })
  const orders = groups
    .flatMap((group) => group.content)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  const total = groups.reduce((sum, group) => sum + group.totalElements, 0)

  if (orders.length === 0) {
    return (
      <Card>
        <EmptyState icon={CircleCheckBig} title={stage.emptyTitle} description={stage.emptyDescription} />
      </Card>
    )
  }

  return (
    <>
      <p className="mb-3 flex items-center gap-1.5 text-sm text-stone-600">
        <ListChecks className="size-4" aria-hidden="true" />
        {total === 1 ? '1 pedido' : `${total} pedidos`} · del más antiguo al más reciente
        {total > orders.length && ` (se muestran ${orders.length})`}
      </p>
      <ul className="grid gap-3 xl:grid-cols-2">
        {orders.map((order) => (
          <li key={order.id}>
            <OrderCard order={order} now={now} isNew={isNew(order)} {...cardProps} />
          </li>
        ))}
      </ul>
    </>
  )
}

const FINISHED_FILTERS = [
  { status: ORDER_STATUS.DELIVERED, label: 'Entregados' },
  { status: ORDER_STATUS.REJECTED, label: 'Rechazados' },
  { status: ORDER_STATUS.CANCELLED, label: 'Cancelados' },
]

function FinishedOrders({ now }) {
  const [params, setParams] = useSearchParams()
  const status = FINISHED_FILTERS.some((item) => item.status === params.get('estado')) ? params.get('estado') : ORDER_STATUS.DELIVERED
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const queryParams = useMemo(() => ({ status, page, size: 10 }), [status, page])
  const { data, error, loading, reload } = useQuery(listStoreOrders, queryParams)

  const update = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos finalizados">
        {FINISHED_FILTERS.map((item) => (
          <button
            key={item.status}
            type="button"
            aria-pressed={status === item.status}
            onClick={() => update({ estado: item.status, pagina: null })}
            className={cn(
              'min-h-11 cursor-pointer rounded-xl px-3.5 text-sm font-semibold ring-1 transition-colors ring-inset',
              status === item.status ? 'bg-brand-50 text-brand-800 ring-brand-300' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <CardsSkeleton />
      ) : data.content.length === 0 ? (
        <Card>
          <EmptyState icon={CircleCheckBig} title="Sin pedidos aquí" description="Todavía no hay pedidos con este estado." />
        </Card>
      ) : (
        <>
          <ul className="grid gap-3 xl:grid-cols-2" aria-busy={loading || undefined}>
            {data.content.map((order) => (
              <li key={order.id}>
                <OrderCard order={order} now={now} />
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
                onPageChange={(next) => update({ pagina: next > 0 ? String(next + 1) : null })}
              />
            </div>
          )}
        </>
      )}
    </>
  )
}

function CardsSkeleton() {
  return (
    <div className="grid gap-3 xl:grid-cols-2" aria-label="Cargando pedidos">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-900/5">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
    </div>
  )
}
