import { Store } from 'lucide-react'
import { useState } from 'react'
import { fileUrl } from '../../../shared/api'
import { cn } from '../../../shared/utils/cn'

/** Logo circular de la tienda, con un ícono si no tiene o no carga. */
export function StoreLogo({ store, className = 'size-24' }) {
  const [broken, setBroken] = useState(false)
  const src = fileUrl(store.logoUrl)
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-100 text-accent-800 shadow-card ring-4 ring-white',
        className,
      )}
    >
      {src && !broken ? (
        <img src={src} alt={`Logo de ${store.name}`} className="size-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <Store className="size-1/2" aria-hidden="true" />
      )}
    </span>
  )
}

