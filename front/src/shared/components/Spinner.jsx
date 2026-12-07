import { cn } from '../utils/cn'

export function Spinner({ className, label = 'Cargando' }) {
  return (
    <span role="status" className={cn('inline-flex items-center', className)}>
      <svg className="size-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-xl bg-stone-200/70', className)} />
}

/** Pantalla de carga centrada, para rutas y secciones completas. */
export function LoadingScreen({ label = 'Cargando…' }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-brand-700">
      <Spinner label={label} className="[&_svg]:size-8" />
      <p className="text-sm font-medium text-stone-500">{label}</p>
    </div>
  )
}
