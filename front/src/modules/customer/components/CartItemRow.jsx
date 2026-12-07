import { formatCurrency } from '../../../shared/utils/format'
import { ProductImage } from './ProductImage'
import { QuantityStepper } from './QuantityStepper'

/** Renglón de un producto del carrito con control de cantidad. */
export function CartItemRow({ item, onChange, onRemove, readOnly = false }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <ProductImage src={item.imageUrl} className="size-16 shrink-0 rounded-xl" iconClassName="size-6" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-bold text-stone-900">{item.name}</p>
        <p className="text-sm text-stone-600">
          {formatCurrency(item.price)} c/u
          {readOnly && <span className="font-semibold text-stone-800"> · {item.quantity} pza.</span>}
        </p>
        {!readOnly && (
          <QuantityStepper
            size="sm"
            value={item.quantity}
            max={item.stock}
            label={item.name}
            onChange={onChange}
            onRemove={onRemove}
            className="mt-2"
          />
        )}
      </div>
      <p className="self-start font-extrabold whitespace-nowrap text-stone-900 tabular-nums">
        {formatCurrency(item.price * item.quantity)}
      </p>
    </li>
  )
}
