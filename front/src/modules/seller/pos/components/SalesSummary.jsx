import { Receipt, TrendingUp, Wallet } from 'lucide-react'
import { Card, ErrorState, Skeleton } from '../../../../shared/components'
import { formatCurrency, formatNumber } from '../../../../shared/utils/format'
import { channelBreakdown } from '../utils/summary'

/** Resumen del rango (ventas en tienda completadas + pedidos en línea entregados): número, total, ticket promedio y más vendidos. */
export function SalesSummary({ title, data, error, loading, onRetry }) {
  return (
    <Card className="p-4 sm:p-6" aria-labelledby="summary-title">
      <h2 id="summary-title" className="text-lg font-extrabold text-stone-900">
        {title}
      </h2>
      {error && !data ? (
        <ErrorState error={error} onRetry={onRetry} className="py-6" />
      ) : !data ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3" aria-label="Cargando resumen">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={loading || undefined}>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <Stat icon={Receipt} label="Ventas" value={formatNumber(data.salesCount)} hint={channelBreakdown(data)} />
            <Stat icon={Wallet} label="Total vendido" value={formatCurrency(data.totalSold)} />
            <Stat icon={TrendingUp} label="Ticket promedio" value={formatCurrency(data.averageTicket)} />
          </dl>
          <h3 className="mt-5 mb-2 text-sm font-bold tracking-wide text-stone-500 uppercase">Más vendidos</h3>
          {data.topProducts.length === 0 ? (
            <p className="text-sm text-stone-600">Aún no hay ventas en este periodo.</p>
          ) : (
            <ol className="divide-y divide-stone-100">
              {data.topProducts.map((product, index) => (
                <li key={product.productId} className="flex items-center gap-3 py-2">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-black text-brand-800">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-stone-900">{product.productName}</span>
                  <span className="text-sm text-stone-500 tabular-nums">{formatNumber(product.quantity)} pzas</span>
                  <span className="w-24 text-right font-bold text-stone-900 tabular-nums">{formatCurrency(product.total)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Card>
  )
}

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="rounded-xl bg-cream p-3 ring-1 ring-stone-900/5">
      <dt className="flex items-center gap-1.5 text-sm font-semibold text-stone-500">
        <Icon className="size-4" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-0.5 text-2xl font-black tracking-tight text-stone-900 tabular-nums">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-stone-500">{hint}</dd>}
    </div>
  )
}
