import { cn } from '../../../../shared/utils/cn'
import { formatNumber } from '../../../../shared/utils/format'

/** Existencias proyectadas de un producto en el POS. */
export function StockHint({ stock, className }) {
  const tone = stock <= 0 ? 'text-red-700' : stock <= 5 ? 'text-amber-800' : 'text-stone-500'
  return (
    <span className={cn('text-xs font-semibold tabular-nums', tone, className)}>
      {stock <= 0 ? 'Sin stock' : `${formatNumber(stock)} en stock`}
    </span>
  )
}
