import { CircleAlert } from 'lucide-react'
import { cn } from '../utils/cn'

/** Envoltura común de campos: etiqueta, ayuda y error accesibles. */
export function Field({ id, label, hint, error, required, className, children }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-semibold text-stone-700">
          {label}
          {required && (
            <span className="ml-0.5 text-accent-700" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm font-medium text-red-700">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-stone-500">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
