import { cn } from '../../../../shared/utils/cn'
import { ORDER_STATUS_LABELS, isFinalOrderStatus } from '../../../../shared/utils/orders'
import { formatOrderDateTime } from '../utils/dates'

const NEXT_STEPS = {
  PICKUP: ['CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED'],
  DELIVERY: ['CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'],
}

/** Historial del pedido para el vendedor: quién hizo cada cambio y, en gris, los pasos que faltan. */
export function OrderTimeline({ order }) {
  const history = [...(order.history ?? [])].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  const reached = new Set(history.map((entry) => entry.toStatus))
  const upcoming = isFinalOrderStatus(order.status) ? [] : (NEXT_STEPS[order.deliveryType] ?? []).filter((status) => !reached.has(status))

  return (
    <ol>
      {history.map((entry, index) => {
        const current = index === history.length - 1
        const bad = entry.toStatus === 'REJECTED' || entry.toStatus === 'CANCELLED'
        return (
          <li key={`${entry.toStatus}-${entry.createdAt}`} className="relative flex gap-3 pb-5 last:pb-0">
            <Line visible={index < history.length - 1 || upcoming.length > 0} />
            <span
              className={cn(
                'relative z-10 mt-0.5 size-5 shrink-0 rounded-full ring-4',
                bad ? 'bg-red-600 ring-red-100' : current ? 'bg-accent-500 ring-accent-100' : 'bg-brand-600 ring-brand-100',
              )}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className={cn('font-extrabold', current ? 'text-stone-900' : 'text-stone-700')}>
                {ORDER_STATUS_LABELS[entry.toStatus] ?? entry.toStatus}
                {current && <span className="sr-only"> (estado actual)</span>}
              </p>
              <p className="text-sm text-stone-500">
                <time dateTime={entry.createdAt}>{formatOrderDateTime(entry.createdAt)}</time>
                {entry.changedByName && ` · ${entry.changedByName}`}
              </p>
              {entry.note && <p className="mt-1 text-sm text-stone-700">“{entry.note}”</p>}
            </div>
          </li>
        )
      })}
      {upcoming.map((status, index) => (
        <li key={status} className="relative flex gap-3 pb-5 last:pb-0">
          <Line visible={index < upcoming.length - 1} />
          <span className="relative z-10 mt-0.5 size-5 shrink-0 rounded-full border-2 border-dashed border-stone-300 bg-white" aria-hidden="true" />
          <p className="font-semibold text-stone-500">
            {ORDER_STATUS_LABELS[status]}
            <span className="sr-only"> (pendiente)</span>
          </p>
        </li>
      ))}
    </ol>
  )
}

function Line({ visible }) {
  if (!visible) return null
  return <span className="absolute top-6 bottom-0 left-[9px] w-0.5 bg-stone-200" aria-hidden="true" />
}
