import { ChevronRight, Clock, UserRound, XCircle } from 'lucide-react'
import { Link } from 'react-router'
import { Button, Card, OrderStatusBadge } from '../../../../shared/components'
import { buttonClasses } from '../../../../shared/components/styles'
import { cn } from '../../../../shared/utils/cn'
import { formatCurrency } from '../../../../shared/utils/format'
import { formatOrderRelative, formatOrderTime } from '../utils/dates'
import { canReject, primaryAction } from '../utils/stages'
import { DeliveryTypeBadge, PaymentBadge } from './OrderMeta'

/**
 * Tarjeta de la bandeja: datos clave del pedido y la acción principal de su etapa como botón
 * directo, para no tener que entrar al detalle.
 */
export function OrderCard({ order, now, isNew, busy, disabled, disabledReason, onAdvance, onDeliver, onReject }) {
  const action = primaryAction(order)
  const loading = busy && busy.id === order.id
  const detailUrl = `/vendedor/pedidos/${order.id}`
  const titleId = `order-${order.id}-title`

  return (
    <Card
      as="article"
      aria-labelledby={titleId}
      className={cn('flex flex-col gap-4 p-4 sm:p-5', isNew && 'ring-2 ring-accent-500')}
    >
      <Link to={detailUrl} className="group -m-1 flex items-start gap-3 rounded-xl p-1">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 id={titleId} className="text-lg font-black text-stone-900">
              Pedido #{order.id}
            </h3>
            {isNew && (
              <span className="rounded-full bg-accent-700 px-2 py-0.5 text-xs font-extrabold text-white uppercase">Nuevo</span>
            )}
            <OrderStatusBadge status={order.status} />
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-stone-600">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4" aria-hidden="true" />
              <time dateTime={order.createdAt} title={formatOrderTime(order.createdAt)}>
                {formatOrderRelative(order.createdAt, now)}
              </time>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <UserRound className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{order.customerName || 'Cliente'}</span>
            </span>
          </span>
        </span>
        <ChevronRight className="mt-1 size-5 shrink-0 text-brand-700 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        <span className="sr-only">Ver detalle</span>
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <DeliveryTypeBadge type={order.deliveryType} />
        <PaymentBadge method={order.paymentMethod} status={order.paymentStatus} />
      </div>

      <div className="flex flex-col gap-3 border-t border-stone-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-stone-600">
          {order.itemCount} {order.itemCount === 1 ? 'producto' : 'productos'} ·{' '}
          <strong className="text-lg font-black text-stone-900 tabular-nums">{formatCurrency(order.total)}</strong>
        </p>
        <div className="flex gap-2">
          {action?.kind === 'status' && (
            <Button
              className="flex-1 sm:flex-none"
              icon={action.icon}
              loading={loading && busy.status === action.status}
              disabled={disabled || loading}
              title={disabled ? disabledReason : undefined}
              onClick={() => onAdvance(order, action.status)}
            >
              {action.label}
            </Button>
          )}
          {action?.kind === 'deliver' && (
            <Button
              variant="accent"
              className="flex-1 sm:flex-none"
              icon={action.icon}
              disabled={disabled}
              title={disabled ? disabledReason : undefined}
              onClick={() => onDeliver(order)}
            >
              {action.label}
            </Button>
          )}
          {!action && canReject(order) && (
            <>
              <p className="flex-1 self-center text-sm font-semibold text-amber-800 sm:flex-none">Esperando el pago en línea</p>
              <Button
                variant="danger-ghost"
                icon={XCircle}
                disabled={disabled || loading}
                title={disabled ? disabledReason : undefined}
                onClick={() => onReject(order)}
              >
                Rechazar
              </Button>
            </>
          )}
          {!action && !canReject(order) && (
            <Link to={detailUrl} className={buttonClasses({ variant: 'secondary', className: 'flex-1 sm:flex-none' })}>
              Ver detalle
            </Link>
          )}
        </div>
      </div>
    </Card>
  )
}
