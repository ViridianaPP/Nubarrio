import { Minus, Plus, ShoppingBasket, Trash2, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { Button, IconButton } from '../../../../shared/components'
import { cn } from '../../../../shared/utils/cn'
import { formatCurrency, formatNumber } from '../../../../shared/utils/format'
import { MAX_LINE_QUANTITY } from '../hooks/posCartStore'
import { fromCents, lineCents } from '../utils/money'

/**
 * Carrito del mostrador: líneas con +/−, cantidad editable y quitar; total grande y botón de cobro.
 * `issues`: Map productId -> stock disponible para las líneas que lo exceden.
 */
export function CartPanel({ lines, issues, online, blocked, totalCents, units, onIncrement, onSetQuantity, onRemove, onClear, onCharge, rejection, onDismissRejection, className }) {
  const empty = lines.length === 0
  return (
    <section aria-labelledby="cart-title" className={cn('flex flex-col rounded-3xl bg-white shadow-card ring-1 ring-stone-900/5', className)}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-5">
        <h2 id="cart-title" className="text-lg font-extrabold text-stone-900">
          Venta actual
          {!empty && <span className="ml-2 text-sm font-bold text-stone-500">{formatNumber(units)} {units === 1 ? 'pieza' : 'piezas'}</span>}
        </h2>
        {!empty && (
          <Button variant="danger-ghost" icon={Trash2} onClick={onClear} className="-mr-2">
            Vaciar
          </Button>
        )}
      </div>

      {rejection && (
        <div role="alert" className="mx-4 mb-2 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200 sm:mx-5">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden="true" />
          <p className="min-w-0 flex-1">
            <strong className="font-bold">No se registró la venta.</strong> {rejection} Corrige el carrito e intenta de nuevo.
          </p>
          <IconButton icon={X} label="Cerrar aviso" onClick={onDismissRejection} className="-my-2 -mr-2 text-red-800" />
        </div>
      )}

      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center text-stone-500">
          <ShoppingBasket className="mb-3 size-10 text-stone-300" aria-hidden="true" />
          <p className="font-semibold text-stone-600">Aún no hay productos</p>
          <p className="text-sm">Busca, escanea o toca un producto para agregarlo.</p>
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-stone-100 overflow-y-auto px-4 sm:px-5" aria-label="Productos de la venta">
          {lines.map((line) => (
            <CartLine
              key={line.productId}
              line={line}
              available={issues.get(line.productId)}
              online={online}
              onIncrement={onIncrement}
              onSetQuantity={onSetQuantity}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}

      <div className="mt-auto rounded-b-3xl border-t border-stone-100 bg-cream/60 px-4 pt-3 pb-4 sm:px-5">
        {issues.size > 0 && (
          <p className={cn('mb-2 flex items-start gap-1.5 text-sm font-semibold', online ? 'text-red-800' : 'text-amber-900')}>
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {online
              ? 'Hay productos sin stock suficiente. Ajusta las cantidades para cobrar.'
              : 'Hay productos sin stock suficiente en este dispositivo. Puedes cobrar: se registrará con advertencia.'}
          </p>
        )}
        <div className="flex items-end justify-between gap-3">
          <span className="text-sm font-bold tracking-wide text-stone-500 uppercase">Total</span>
          <span className="text-4xl font-black tracking-tight text-stone-900 tabular-nums" aria-live="polite">
            {formatCurrency(fromCents(totalCents))}
          </span>
        </div>
        <Button size="lg" block className="mt-3 min-h-14 text-lg" onClick={onCharge} disabled={empty || blocked}>
          Cobrar
        </Button>
      </div>
    </section>
  )
}

function CartLine({ line, available, online, onIncrement, onSetQuantity, onRemove }) {
  const [draft, setDraft] = useState(null)
  const short = available !== undefined
  const commit = () => {
    if (draft === null) return
    const value = Number(draft)
    if (Number.isFinite(value)) onSetQuantity(line.productId, value)
    setDraft(null)
  }

  return (
    <li className="py-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-bold text-stone-900">{line.name}</p>
          <p className="text-sm text-stone-500 tabular-nums">{formatCurrency(line.price)} c/u</p>
        </div>
        <p className="font-black text-stone-900 tabular-nums">{formatCurrency(fromCents(lineCents(line)))}</p>
        <IconButton icon={X} label={`Quitar ${line.name}`} onClick={() => onRemove(line.productId)} className="-mt-2 -mr-2" />
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="flex items-center rounded-xl ring-1 ring-stone-300">
          <IconButton icon={Minus} label={`Una pieza menos de ${line.name}`} onClick={() => onIncrement(line.productId, -1)} />
          <label htmlFor={`qty-${line.productId}`} className="sr-only">
            Cantidad de {line.name}
          </label>
          <input
            id={`qty-${line.productId}`}
            inputMode="numeric"
            pattern="[0-9]*"
            className="h-11 w-14 bg-transparent text-center text-lg font-black text-stone-900 tabular-nums focus:outline-none"
            value={draft ?? String(line.quantity)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setDraft(event.target.value.replace(/\D/g, '').slice(0, 5))}
            onBlur={commit}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            aria-invalid={short || undefined}
            max={MAX_LINE_QUANTITY}
          />
          <IconButton icon={Plus} label={`Una pieza más de ${line.name}`} onClick={() => onIncrement(line.productId, 1)} />
        </div>
        {short && (
          <p className={cn('text-xs font-bold', online ? 'text-red-700' : 'text-amber-800')}>
            {available <= 0 ? 'Sin stock' : `Solo hay ${formatNumber(available)}`}
          </p>
        )}
      </div>
    </li>
  )
}
