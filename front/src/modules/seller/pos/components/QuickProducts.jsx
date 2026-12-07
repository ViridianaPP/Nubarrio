import { Star } from 'lucide-react'
import { useLiveQuery } from '../../../../shared/hooks/useLiveQuery'
import { formatCurrency } from '../../../../shared/utils/format'
import { ProductThumb } from '../../components/ProductThumb'
import { posDb } from '../db'
import { StockHint } from './StockHint'

const LIMIT = 8

/**
 * Acceso rápido: los productos que más se venden en este dispositivo. Si aún no hay ventas,
 * muestra los primeros del catálogo. Un toque agrega una pieza.
 */
export function QuickProducts({ products, byId, stockOf, onAdd }) {
  const frequent = useLiveQuery(() => posDb.frequent.orderBy('count').reverse().limit(40).toArray(), [], [])
  const ranked = frequent.map((row) => byId.get(row.productId)).filter(Boolean).slice(0, LIMIT)
  const hasFrequent = ranked.length > 0
  const items = hasFrequent ? ranked : products.slice(0, LIMIT)
  if (items.length === 0) return null

  return (
    <section aria-labelledby="quick-products-title">
      <h2 id="quick-products-title" className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wide text-stone-500 uppercase">
        {hasFrequent && <Star className="size-4 text-accent-600" aria-hidden="true" />}
        {hasFrequent ? 'Más vendidos' : 'Productos'}
      </h2>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              onClick={() => onAdd(product)}
              aria-label={`Agregar ${product.name}, ${formatCurrency(product.price)}`}
              className="flex h-full min-h-20 w-full cursor-pointer items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left shadow-card ring-1 ring-stone-900/5 transition hover:ring-brand-300 active:scale-[0.98]"
            >
              {/* En tablet la columna es angosta: se prioriza el nombre sobre la foto. */}
              <ProductThumb product={product} className="size-11 md:hidden xl:flex" />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm leading-tight font-bold text-stone-900">{product.name}</span>
                <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-black text-brand-800 tabular-nums">{formatCurrency(product.price)}</span>
                  <StockHint stock={stockOf(product)} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
