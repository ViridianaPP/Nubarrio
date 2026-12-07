import { LoaderCircle, MapPinned } from 'lucide-react'
import { cn } from '../utils/cn'

const Attribution = () => (
  <a
    href="https://www.openstreetmap.org/copyright"
    target="_blank"
    rel="noreferrer"
    className="whitespace-nowrap text-xs text-stone-500 underline underline-offset-2 hover:text-stone-700"
  >
    © OpenStreetMap
  </a>
)

/**
 * Estado del autocompletado de dirección (ver `useReverseGeocode`): «Buscando dirección…»,
 * la sugerencia con «Usar esta» cuando el campo ya tiene texto escrito a mano, y el aviso
 * de dirección aproximada cuando el texto lo puso el autocompletado.
 */
export function AddressLookupStatus({ loading, suggestion, onApply, autofilled }) {
  const visible = loading || suggestion || autofilled

  return (
    <div aria-live="polite" className={cn(visible ? '-mt-2 space-y-2' : 'sr-only')}>
      {loading && (
        <p className="flex items-center gap-2 text-sm text-stone-500">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Buscando dirección…
        </p>
      )}
      {!loading && suggestion && (
        <div className="flex flex-col gap-2 rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200 ring-inset sm:flex-row sm:items-center sm:justify-between">
          <p className="flex min-w-0 items-start gap-2 text-sm text-brand-950">
            <MapPinned className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden="true" />
            <span>
              <span className="font-bold">Dirección encontrada:</span> {suggestion}
            </span>
          </p>
          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <Attribution />
            <button
              type="button"
              onClick={onApply}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-white px-4 text-sm font-bold text-brand-800 ring-1 ring-brand-300 ring-inset hover:bg-brand-100"
            >
              Usar esta
            </button>
          </div>
        </div>
      )}
      {!loading && !suggestion && autofilled && (
        <p className="text-xs text-stone-500">
          Dirección aproximada, revísala y agrega el número si falta. <Attribution />
        </p>
      )}
    </div>
  )
}
