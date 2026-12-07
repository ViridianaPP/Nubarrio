import { CloudOff } from 'lucide-react'
import { formatDateTime } from '../../../shared/utils/format'
import { cn } from '../../../shared/utils/cn'

/** Aviso de que la información viene de lo guardado en el dispositivo. */
export function CachedDataNotice({ cachedAt, children, className }) {
  return (
    <div
      role="status"
      className={cn('flex items-start gap-3 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-950 ring-1 ring-amber-200 ring-inset', className)}
    >
      <CloudOff className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
      <p>
        <strong className="font-bold">Datos guardados{cachedAt ? ` el ${formatDateTime(cachedAt)}` : ''}.</strong>{' '}
        {children ?? 'Precios y disponibilidad se confirmarán cuando envíes tu pedido con conexión.'}
      </p>
    </div>
  )
}
