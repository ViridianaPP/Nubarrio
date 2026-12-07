import { ShoppingCart, Store, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Card, ConfirmDialog, EmptyState, IconButton, LoadingScreen, PageHeader } from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { formatCurrency } from '../../../shared/utils/format'
import { cartSubtotal, cartUnits, useCartStore } from '../cart/cartStore'
import { CartItemRow } from '../components/CartItemRow'
import { StoreLogo } from '../components/StoreLogo'
import { useCartHydration } from '../hooks/useCart'

export default function CartPage() {
  useDocumentTitle('Carrito')
  const hydrated = useCartHydration()
  const carts = useCartStore((state) => state.carts)
  const setQuantity = useCartStore((state) => state.setQuantity)
  const removeItem = useCartStore((state) => state.removeItem)
  const clearCart = useCartStore((state) => state.clearCart)
  const [clearing, setClearing] = useState(null)

  const list = Object.values(carts).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))

  if (!hydrated) return <LoadingScreen label="Cargando tu carrito…" />

  return (
    <>
      <PageHeader
        eyebrow="Tus compras"
        title="Carrito"
        description={
          list.length > 1
            ? `Tienes productos de ${list.length} tiendas. Cada tienda se paga y entrega por separado.`
            : 'Revisa tus productos antes de pagar.'
        }
      />

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShoppingCart}
            title="Tu carrito está vacío"
            description="Explora las tiendas de tu barrio y agrega lo que necesites."
            action={
              <Link to="/cliente" className={buttonClasses()}>
                <Store className="size-5" aria-hidden="true" />
                Ver tiendas
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {list.map((cart) => (
            <Card key={cart.storeId} aria-labelledby={`cart-${cart.storeId}`}>
              <div className="flex items-center gap-3 border-b border-stone-100 px-4 py-3 sm:px-6">
                <StoreLogo store={cart.store} size="sm" />
                <div className="min-w-0 flex-1">
                  <h2 id={`cart-${cart.storeId}`} className="truncate font-extrabold text-stone-900">
                    {cart.store?.name ?? 'Tienda'}
                  </h2>
                  <p className="text-sm text-stone-600">
                    {cartUnits(cart)} {cartUnits(cart) === 1 ? 'producto' : 'productos'}
                  </p>
                </div>
                <IconButton
                  icon={Trash2}
                  variant="danger-ghost"
                  label={`Vaciar el carrito de ${cart.store?.name ?? 'la tienda'}`}
                  onClick={() => setClearing(cart)}
                />
              </div>
              <ul className="divide-y divide-stone-100 px-4 sm:px-6">
                {cart.items.map((item) => (
                  <CartItemRow
                    key={item.productId}
                    item={item}
                    onChange={(quantity) => setQuantity(cart.storeId, item.productId, quantity)}
                    onRemove={() => removeItem(cart.storeId, item.productId)}
                  />
                ))}
              </ul>
              <div className="flex flex-col gap-3 border-t border-stone-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="flex items-baseline justify-between gap-3 sm:block">
                  <span className="text-sm font-semibold text-stone-600">Subtotal </span>
                  <span className="text-xl font-black text-stone-900">{formatCurrency(cartSubtotal(cart))}</span>
                </p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Link to={`/cliente/tiendas/${cart.storeId}`} className={buttonClasses({ variant: 'secondary' })}>
                    Agregar más
                  </Link>
                  <Link to={`/cliente/checkout/${cart.storeId}`} className={buttonClasses({ size: 'lg' })}>
                    Ir a pagar
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(clearing)}
        tone="danger"
        title={`¿Vaciar el carrito de ${clearing?.store?.name ?? 'la tienda'}?`}
        description="Se quitarán todos los productos de esta tienda. Los carritos de otras tiendas no cambian."
        confirmLabel="Vaciar carrito"
        onConfirm={() => {
          clearCart(clearing.storeId)
          setClearing(null)
        }}
        onCancel={() => setClearing(null)}
      />
    </>
  )
}
