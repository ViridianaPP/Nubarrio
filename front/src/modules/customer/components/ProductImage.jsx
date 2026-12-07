import { Package } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../../shared/utils/cn'

/** Imagen de producto con respaldo si no tiene o no carga. */
export function ProductImage({ src, className, iconClassName = 'size-8' }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className={cn('flex items-center justify-center overflow-hidden bg-cream-dark text-stone-400', className)}>
      {src && !failed ? (
        <img src={src} alt="" className="size-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Package className={iconClassName} aria-hidden="true" />
      )}
    </span>
  )
}
