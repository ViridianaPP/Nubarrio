import { cn } from '../../../shared/utils/cn'
import { selectCartCount, useCartStore } from '../cart/cartStore'
import { useCartHydration } from '../hooks/useCart'

/** Insignia con la cantidad de productos en los carritos, para la navegación principal. */
export function CartNavBadge({ placement = 'sidebar' }) {
  useCartHydration()
  const count = useCartStore(selectCartCount)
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
      <span className="sr-only"> {count === 1 ? 'producto' : 'productos'} en el carrito</span>
    </span>
  )
}
