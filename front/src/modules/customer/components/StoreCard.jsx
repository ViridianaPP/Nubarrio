import { Bike, ChevronRight, Clock, MapPin, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '../../../shared/components'
import { formatCurrency } from '../../../shared/utils/format'
import { formatDistance } from '../utils/geo'
import { StoreLogo } from './StoreLogo'

/** Modalidades de entrega de una tienda como insignias. */
export function StoreModes({ store, className }) {
  const fee = Number(store.deliveryFee ?? 0)
  return (
    <div className={className ?? 'flex flex-wrap gap-1.5'}>
      {store.pickupEnabled && (
        <Badge tone="brand">
          <ShoppingBag className="size-3.5" aria-hidden="true" />
          Recoger en tienda
        </Badge>
      )}
      {store.deliveryEnabled && (
        <Badge tone="accent">
          <Bike className="size-3.5" aria-hidden="true" />
          A domicilio · {fee > 0 ? formatCurrency(fee) : 'envío gratis'}
        </Badge>
      )}
    </div>
  )
}

export function StoreCard({ store, distance }) {
  return (
    <Link
      to={`/cliente/tiendas/${store.id}`}
      className="group flex h-full flex-col gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-stone-900/5 transition hover:-translate-y-0.5 hover:ring-brand-300 sm:p-5"
    >
      <div className="flex items-start gap-3.5">
        <StoreLogo store={store} />
        <div className="min-w-0 flex-1">
          <h3 className="font-extrabold text-stone-900 sm:text-lg">{store.name}</h3>
          {store.address && (
            <p className="mt-0.5 flex items-start gap-1 text-sm text-stone-600">
              <MapPin className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
              <span className="line-clamp-2">
                {store.address}
                {distance !== null && distance !== undefined && (
                  <strong className="ml-1 font-bold text-brand-800">· a {formatDistance(distance)}</strong>
                )}
              </span>
            </p>
          )}
        </div>
        <ChevronRight
          className="mt-1 size-5 shrink-0 text-brand-700 transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      </div>
      {store.description && <p className="line-clamp-2 text-sm text-stone-600">{store.description}</p>}
      <div className="mt-auto flex flex-col gap-2">
        <StoreModes store={store} />
        {store.openingHours && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
            <Clock className="size-3.5" aria-hidden="true" />
            {store.openingHours}
          </p>
        )}
      </div>
    </Link>
  )
}
