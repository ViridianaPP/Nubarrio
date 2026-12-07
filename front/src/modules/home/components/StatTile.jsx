import { ArrowRight, CircleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Skeleton } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'

/**
 * Indicador del resumen: una cifra principal con su detalle, enlazado a su sección.
 * `section` es `{ data }` o `{ error }` (o null mientras carga).
 */
export function StatTile({ icon: Icon, title, to, section, value, children }) {
  const loading = !section
  const failed = Boolean(section?.error)

  return (
    <Link
      to={to}
      className="group flex h-full flex-col gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-stone-900/5 transition hover:-translate-y-0.5 hover:ring-brand-300 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <ArrowRight
          className="size-5 shrink-0 text-brand-700 transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      </div>
      <h3 className="font-bold text-stone-700">{title}</h3>
      {loading ? (
        <div className="space-y-2" aria-hidden="true">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : failed ? (
        <p className="flex items-start gap-1.5 text-sm text-stone-600">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
          {section.error.offline ? 'Sin conexión: no pudimos cargar este dato.' : 'Este dato no está disponible por ahora.'}
        </p>
      ) : (
        <div className="-mt-1">
          <p className="text-4xl leading-none font-black tracking-tight text-stone-900 tabular-nums">{value}</p>
          <div className="mt-1 text-sm text-stone-600">{children}</div>
        </div>
      )}
    </Link>
  )
}

/** Dato secundario dentro de un indicador; `alert` lo resalta cuando requiere atención. */
export function StatNote({ alert = false, children }) {
  return <span className={cn(alert && 'font-bold text-amber-800')}>{children}</span>
}
