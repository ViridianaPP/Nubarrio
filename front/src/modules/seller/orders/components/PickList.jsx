import { Check } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../../../shared/utils/cn'
import { formatCurrency } from '../../../../shared/utils/format'

const keyFor = (orderId) => `nubarrio-surtido:${orderId}`

function readChecked(orderId) {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(keyFor(orderId)) ?? '[]'))
  } catch {
    return new Set()
  }
}

/**
 * Productos del pedido. Mientras se prepara, cada renglón tiene una casilla "ya lo tengo" para ir
 * surtiendo; las marcas solo viven en este dispositivo (no se envían al servidor).
 */
export function PickList({ order, picking }) {
  const [checked, setChecked] = useState(() => readChecked(order.id))
  const items = order.items ?? []
  const done = items.filter((item) => checked.has(item.id)).length

  const toggle = (itemId) => {
    setChecked((current) => {
      const next = new Set(current)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      try {
        sessionStorage.setItem(keyFor(order.id), JSON.stringify([...next]))
      } catch {
        // Solo se pierde la marca al recargar.
      }
      return next
    })
  }

  if (!picking) {
    return (
      <ul className="divide-y divide-stone-100">
        {items.map((item) => (
          <li key={item.id ?? item.productId} className="flex items-start justify-between gap-3 py-2.5">
            <ItemText item={item} />
            <p className="font-extrabold whitespace-nowrap tabular-nums">{formatCurrency(item.subtotal)}</p>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      <div className="mb-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-stone-700">Lista de surtido</span>
          <span className="font-bold text-stone-900 tabular-nums" aria-live="polite">
            {done} de {items.length} listos
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
          <div
            className={cn('h-full rounded-full transition-all', done === items.length ? 'bg-emerald-600' : 'bg-accent-500')}
            style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
          />
        </div>
      </div>
      <ul className="divide-y divide-stone-100">
        {items.map((item) => {
          const isChecked = checked.has(item.id)
          return (
            <li key={item.id ?? item.productId}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2.5">
                <input type="checkbox" className="peer sr-only" checked={isChecked} onChange={() => toggle(item.id)} />
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg ring-2 transition-colors ring-inset peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600',
                    isChecked ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-white ring-stone-300',
                  )}
                  aria-hidden="true"
                >
                  {isChecked && <Check className="size-5" strokeWidth={3} />}
                </span>
                <span className={cn('min-w-0 flex-1', isChecked && 'text-stone-500 line-through decoration-2')}>
                  <ItemText item={item} />
                </span>
                <span className="font-extrabold whitespace-nowrap tabular-nums">{formatCurrency(item.subtotal)}</span>
              </label>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function ItemText({ item }) {
  return (
    <span className="block">
      <span className="block font-bold text-stone-900">
        <span className="mr-1.5 inline-flex min-w-8 justify-center rounded-lg bg-brand-50 px-1.5 font-black text-brand-800 tabular-nums">
          {item.quantity}×
        </span>
        {item.productName}
      </span>
      <span className="block text-sm text-stone-600">{formatCurrency(item.unitPrice)} c/u</span>
    </span>
  )
}
