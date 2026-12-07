import { Store } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../../shared/utils/cn'
import { fileUrl } from '../../../shared/utils/files'

const SIZES = { sm: 'size-10 rounded-xl', md: 'size-14 rounded-2xl', lg: 'size-20 rounded-3xl' }

/** Logo de la tienda con respaldo (ícono) si no tiene o no carga. */
export function StoreLogo({ store, size = 'md', className }) {
  const [failed, setFailed] = useState(false)
  const src = fileUrl(store?.logoUrl)
  const showImage = src && !failed
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-brand-50 text-brand-700 ring-1 ring-stone-900/5',
        SIZES[size],
        className,
      )}
    >
      {showImage ? (
        <img src={src} alt="" className="size-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Store className={size === 'lg' ? 'size-9' : 'size-6'} aria-hidden="true" />
      )}
    </span>
  )
}
