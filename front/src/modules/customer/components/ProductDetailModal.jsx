import { Plus } from 'lucide-react'
import { Button, Modal } from '../../../shared/components'
import { formatCurrency } from '../../../shared/utils/format'
import { isSoldOut } from '../utils/products'
import { StockNote } from './ProductCard'
import { ProductImage } from './ProductImage'
import { QuantityStepper } from './QuantityStepper'

export function ProductDetailModal({ product, quantity, onClose, onAdd, onChange, onRemove }) {
  if (!product) return null
  const soldOut = isSoldOut(product)

  return (
    <Modal
      open
      onClose={onClose}
      title={product.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Seguir comprando
          </Button>
          {!soldOut && quantity === 0 && (
            <Button icon={Plus} onClick={onAdd}>
              Agregar al carrito
            </Button>
          )}
        </>
      }
    >
      <ProductImage src={product.imageUrl} className="aspect-[4/3] w-full rounded-2xl" iconClassName="size-12" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-2xl font-black text-brand-800">{formatCurrency(product.price)}</p>
        <StockNote product={product} />
      </div>
      {product.categoryName && <p className="mt-1 text-sm font-bold text-stone-500">{product.categoryName}</p>}
      {product.description && <p className="mt-3 text-stone-700">{product.description}</p>}
      {!soldOut && quantity > 0 && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-cream p-3">
          <span className="text-sm font-bold text-stone-700">En tu carrito</span>
          <QuantityStepper value={quantity} max={product.stock} label={product.name} onChange={onChange} onRemove={onRemove} />
        </div>
      )}
    </Modal>
  )
}
