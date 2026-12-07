import { CloudUpload, Trash2, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Badge, Button, Card, ConfirmDialog, OrderStatusBadge } from '../../../shared/components'
import { OUTBOX_STATUS, discardEntry, useOutbox } from '../../../shared/sync'
import { formatCurrency, formatDateTime } from '../../../shared/utils/format'
import { DELIVERY_TYPE_LABELS, ORDER_STATUS } from '../../../shared/utils/orders'
import { useCartStore } from '../cart/cartStore'
import { useCartHydration } from '../hooks/useCart'
import { ORDER_OPERATION } from '../sync/orderSync'
import { StockIssuesPanel } from './StockIssuesPanel'

const TYPES = [ORDER_OPERATION]

/**
 * Pedidos hechos sin conexión que siguen en el dispositivo: los que esperan sincronizarse y los
 * que la tienda rechazó al recibirlos (con el detalle de existencias y la opción de ajustar el carrito).
 */
export function PendingOrders({ userId }) {
  const navigate = useNavigate()
  useCartHydration()
  const applyStockIssues = useCartStore((state) => state.applyStockIssues)
  const { entries } = useOutbox({ userId, types: TYPES })
  const [discarding, setDiscarding] = useState(null)

  if (entries.length === 0) return null

  const confirmDiscard = async () => {
    await discardEntry(discarding.id)
    toast.success(discarding.status === OUTBOX_STATUS.REJECTED ? 'Aviso descartado' : 'Pedido descartado')
    setDiscarding(null)
  }

  const adjust = (entry) => {
    applyStockIssues(entry.storeId, entry.result?.order?.stockIssues ?? [])
    discardEntry(entry.id)
    navigate(`/cliente/checkout/${entry.storeId}`)
  }

  return (
    <section aria-labelledby="pending-orders-title" className="mb-6">
      <h2 id="pending-orders-title" className="mb-3 flex items-center gap-2 text-lg font-extrabold text-stone-900">
        <CloudUpload className="size-5 text-amber-700" aria-hidden="true" />
        Hechos sin conexión
      </h2>
      <ul className="space-y-3">
        {entries.map((entry) => (
          <li key={entry.id}>
            {entry.status === OUTBOX_STATUS.REJECTED ? (
              <RejectedOrder entry={entry} onAdjust={() => adjust(entry)} onDiscard={() => setDiscarding(entry)} />
            ) : (
              <PendingOrderCard entry={entry} onDiscard={() => setDiscarding(entry)} />
            )}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={Boolean(discarding)}
        tone="danger"
        title={discarding?.status === OUTBOX_STATUS.REJECTED ? '¿Descartar este aviso?' : '¿Descartar este pedido?'}
        description={
          discarding?.status === OUTBOX_STATUS.REJECTED
            ? 'Dejarás de verlo aquí. Tu carrito no cambia.'
            : 'No se enviará a la tienda. Tus productos siguen en el carrito.'
        }
        confirmLabel="Descartar"
        onConfirm={confirmDiscard}
        onCancel={() => setDiscarding(null)}
      />
    </section>
  )
}

const units = (entry) => (entry.meta?.items ?? []).reduce((sum, item) => sum + item.quantity, 0)

function Summary({ entry }) {
  const count = units(entry)
  return (
    <>
      <span className="mt-0.5 block text-sm text-stone-600">Guardado el {formatDateTime(entry.createdAt)}</span>
      <span className="block text-sm text-stone-600">
        {DELIVERY_TYPE_LABELS[entry.payload.deliveryType]} · {count} {count === 1 ? 'producto' : 'productos'} · Efectivo ·{' '}
        <strong className="text-stone-900">{formatCurrency(entry.meta?.total)}</strong>
      </span>
    </>
  )
}

function PendingOrderCard({ entry, onDiscard }) {
  const sending = entry.status === OUTBOX_STATUS.SYNCING
  return (
    <Card className="p-4 ring-amber-200 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
          <CloudUpload className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-extrabold text-stone-900">{entry.meta?.storeName}</span>
            {sending ? <Badge tone="info" dot>Enviando…</Badge> : <OrderStatusBadge status={ORDER_STATUS.PENDING_SYNC} />}
          </span>
          <Summary entry={entry} />
          <p className="mt-2 text-sm text-amber-900">
            Aún no está confirmado ni aparta los productos: se enviará solo cuando vuelvas a tener internet.
            {entry.status === OUTBOX_STATUS.FAILED && entry.lastError && ` Último intento: ${entry.lastError}`}
          </p>
        </div>
        <Button variant="danger-ghost" icon={Trash2} className="self-start" onClick={onDiscard} disabled={sending}>
          Descartar
        </Button>
      </div>
    </Card>
  )
}

function RejectedOrder({ entry, onAdjust, onDiscard }) {
  const order = entry.result?.order
  const issues = order?.stockIssues ?? []
  if (issues.length > 0) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-bold text-stone-700">
          {entry.meta?.storeName}
          {order?.id ? ` · Pedido #${order.id}` : ''} · {formatCurrency(entry.meta?.total)}
        </p>
        <StockIssuesPanel issues={issues} reason={order?.statusReason ?? entry.lastError} onAdjust={onAdjust} />
        <div className="text-right">
          <Button variant="ghost" icon={Trash2} onClick={onDiscard}>
            Descartar aviso
          </Button>
        </div>
      </div>
    )
  }
  return (
    <Card className="p-4 ring-red-200 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-extrabold text-stone-900">{entry.meta?.storeName}</span>
            <OrderStatusBadge status={ORDER_STATUS.REJECTED} />
          </span>
          <Summary entry={entry} />
          <p className="mt-2 text-sm text-red-900">
            <strong className="font-bold">Motivo:</strong> {entry.lastError}
          </p>
        </div>
        <div className="flex gap-2 self-start">
          <Button variant="secondary" icon={Wand2} onClick={() => onAdjust()}>
            Revisar carrito
          </Button>
          <Button variant="danger-ghost" icon={Trash2} onClick={onDiscard}>
            Descartar
          </Button>
        </div>
      </div>
    </Card>
  )
}
