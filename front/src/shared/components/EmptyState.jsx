import { CloudOff, Inbox, TriangleAlert } from 'lucide-react'
import { cn } from '../utils/cn'
import { Button } from './Button'

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <span className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Icon className="size-8" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-bold text-stone-900">{title}</h2>
      {description && <p className="mt-1 max-w-sm text-stone-600">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Estado de error con opción de reintentar. Distingue la falta de conexión. */
export function ErrorState({ error, onRetry, className }) {
  const offline = Boolean(error?.offline)
  return (
    <div role="alert" className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <span
        className={cn(
          'mb-4 flex size-16 items-center justify-center rounded-2xl',
          offline ? 'bg-stone-100 text-stone-600' : 'bg-red-50 text-red-700',
        )}
      >
        {offline ? <CloudOff className="size-8" aria-hidden="true" /> : <TriangleAlert className="size-8" aria-hidden="true" />}
      </span>
      <h2 className="text-lg font-bold text-stone-900">
        {offline ? 'Sin conexión' : 'No pudimos cargar la información'}
      </h2>
      <p className="mt-1 max-w-sm text-stone-600">
        {offline ? 'Revisa tu internet. Cuando vuelvas a estar en línea podrás reintentar.' : error?.message}
      </p>
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}
