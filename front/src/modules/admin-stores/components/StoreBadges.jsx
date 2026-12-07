import { Bike, ShoppingBag, Store } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'
import { fileUrl } from '../../../shared/utils/files'
import { STORE_STATUS } from '../services/storeService'

export function StoreStatusBadge({ status }) {
  const active = status === STORE_STATUS.ACTIVE
  return (
    <Badge tone={active ? 'success' : 'danger'} dot>
      {active ? 'Activa' : 'Suspendida'}
    </Badge>
  )
}

/** Modalidades de entrega que ofrece la tienda. */
export function StoreModalities({ store, className }) {
  if (!store.pickupEnabled && !store.deliveryEnabled) {
    return <span className={cn('text-sm text-stone-500', className)}>Sin modalidades</span>
  }
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {store.pickupEnabled && (
        <Badge tone="neutral">
          <ShoppingBag className="size-3.5" aria-hidden="true" />
          Recoger
        </Badge>
      )}
      {store.deliveryEnabled && (
        <Badge tone="neutral">
          <Bike className="size-3.5" aria-hidden="true" />
          Domicilio
        </Badge>
      )}
    </div>
  )
}

const LOGO_SIZES = { md: 'size-11 rounded-xl', lg: 'size-16 rounded-2xl' }

/** Logo de la tienda; si no tiene o no carga, muestra un ícono. */
export function StoreLogo({ store, size = 'md' }) {
  const src = fileUrl(store.logoUrl)
  const [failedSrc, setFailedSrc] = useState(null)
  const showImage = src && failedSrc !== src

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-brand-50 text-brand-700 ring-1 ring-stone-900/5',
        LOGO_SIZES[size],
      )}
    >
      {showImage ? (
        <img src={src} alt="" className="size-full object-cover" loading="lazy" onError={() => setFailedSrc(src)} />
      ) : (
        <Store className={size === 'lg' ? 'size-8' : 'size-5'} aria-hidden="true" />
      )}
    </span>
  )
}
