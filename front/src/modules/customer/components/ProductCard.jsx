import { Plus } from 'lucide-react'
import { Badge, Button } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'
import { formatCurrency } from '../../../shared/utils/format'
import { isSoldOut, LOW_STOCK } from '../utils/products'
import { ProductImage } from './ProductImage'
import { QuantityStepper } from './QuantityStepper'

export function StockNote({ product, className }) {
  if (isSoldOut(product)) return <Badge tone="danger" className={className}>Agotado</Badge>
  if (product.stock <= LOW_STOCK) {
    return (
      <Badge tone="warning" className={className}>
        {product.stock === 1 ? 'Queda 1' : `Quedan ${product.stock}`}
      </Badge>
    )
  }
  return null
}

/** Tarjeta de producto con agregado rápido: el botón se vuelve control de cantidad al agregarlo. */
export function ProductCard({ product, quantity, onAdd, onChange, onRemove, onOpen }) {
  const soldOut = isSoldOut(product)

  return (
    <article
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-stone-900/5',
        soldOut && 'opacity-75',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="group relative block cursor-pointer text-left"
        aria-label={`Ver detalle de ${product.name}`}
      >
        <ProductImage src={product.imageUrl} className={cn('aspect-square w-full', soldOut && 'grayscale')} />
        <StockNote product={product} className="absolute top-2 left-2 shadow-sm" />
      </button>
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        {product.categoryName && <p className="text-xs font-bold text-stone-500">{product.categoryName}</p>}
        <h3 className="line-clamp-2 text-sm leading-snug font-bold text-stone-900 sm:text-base">{product.name}</h3>
        <p className="text-lg font-black text-brand-800">{formatCurrency(product.price)}</p>
        <div className="mt-auto pt-2">
          {soldOut ? (
            <Button variant="secondary" block disabled>
              Agotado
            </Button>
          ) : quantity > 0 ? (
            <QuantityStepper
              value={quantity}
              max={product.stock}
              label={product.name}
              onChange={onChange}
              onRemove={onRemove}
              className="flex w-full justify-between"
            />
          ) : (
            <Button icon={Plus} block onClick={onAdd} aria-label={`Agregar ${product.name} al carrito`}>
              Agregar
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
