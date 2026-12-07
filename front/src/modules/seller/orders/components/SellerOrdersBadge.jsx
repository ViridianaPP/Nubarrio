import { cn } from '../../../../shared/utils/cn'
import { useAttentionCount } from '../hooks/useAttentionCount'

/** Insignia del menú con los pedidos por atender (confirmados que aún no se empiezan a preparar). */
export function SellerOrdersBadge({ placement = 'sidebar' }) {
  const count = useAttentionCount()
  if (!count) return null
  const label = count > 99 ? '99+' : String(count)

  return (
    <span
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-full bg-accent-700 px-1.5 text-xs leading-5 font-extrabold text-white',
        placement === 'bottom' ? 'absolute -top-1 right-1.5 ring-2 ring-white' : 'ml-auto',
      )}
    >
      {label}
      <span className="sr-only"> {count === 1 ? 'pedido por atender' : 'pedidos por atender'}</span>
    </span>
  )
}
