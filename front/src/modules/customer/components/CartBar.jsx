import { ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import { formatCurrency } from '../../../shared/utils/format'
import { cartSubtotal, cartUnits } from '../cart/cartStore'

/** Barra flotante con el resumen del carrito de la tienda y acceso directo a pagar. */
export function CartBar({ cart }) {
  const units = cartUnits(cart)
  if (!units) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:pl-76">
      <Link
        to={`/cliente/checkout/${cart.storeId}`}
        className="pointer-events-auto mx-auto flex min-h-14 max-w-xl animate-pop-in items-center gap-3 rounded-2xl bg-brand-800 px-4 py-2.5 text-white shadow-pop transition-colors hover:bg-brand-900"
      >
        <span className="relative flex size-10 items-center justify-center rounded-xl bg-white/15">
          <ShoppingCart className="size-5" aria-hidden="true" />
          <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-accent-700 px-1 text-center text-xs leading-5 font-extrabold">
            {units}
          </span>
        </span>
        <span className="flex-1">
          <span className="block text-xs font-semibold text-brand-100">
            {units} {units === 1 ? 'producto' : 'productos'}
          </span>
          <span className="block font-extrabold">{formatCurrency(cartSubtotal(cart))}</span>
        </span>
        <span className="rounded-xl bg-accent-700 px-4 py-2 text-sm font-extrabold">Ir a pagar</span>
      </Link>
    </div>
  )
}
