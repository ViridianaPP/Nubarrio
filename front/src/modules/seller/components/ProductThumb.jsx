import { Package } from 'lucide-react'
import { useState } from 'react'
import { fileUrl } from '../../../shared/api'
import { cn } from '../../../shared/utils/cn'

const SIZES = { sm: 'size-12 rounded-xl', md: 'size-16 rounded-2xl', lg: 'size-full rounded-3xl' }

/** Imagen del producto o un ícono si no tiene (o no carga, p. ej. sin conexión). */
export function ProductThumb({ product, size = 'sm', className }) {
  const [broken, setBroken] = useState(false)
  const src = fileUrl(product?.imageUrl)
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-cream-dark text-stone-400 ring-1 ring-stone-900/5',
        SIZES[size],
        className,
      )}
    >
      {src && !broken ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <Package className={size === 'lg' ? 'size-16' : 'size-6'} aria-hidden="true" />
      )}
    </span>
  )
}
