import { cn } from '../utils/cn'
import { Skeleton } from './Spinner'

/** Marcador de carga para listados: filas con miniatura y dos líneas de texto. */
export function ListSkeleton({ label = 'Cargando', rows = 5, rounded = 'rounded-full' }) {
  return (
    <div className="space-y-4 p-4 sm:p-6" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className={cn('size-11', rounded)} />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}
