import { useId } from 'react'
import { cn } from '../../../shared/utils/cn'

/** Interruptor accesible (checkbox con rol switch) con título y descripción. */
export function ToggleField({ label, description, checked, onChange, disabled, name, className }) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-14 cursor-pointer items-center gap-4 rounded-xl p-3 ring-1 ring-stone-900/10 ring-inset transition-colors',
        checked ? 'bg-brand-50/70 ring-brand-300' : 'bg-white hover:bg-stone-50',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-stone-900">{label}</span>
        {description && <span className="block text-sm text-stone-600">{description}</span>}
      </span>
      <input
        id={id}
        name={name}
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden="true"
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-500',
          checked ? 'bg-brand-700' : 'bg-stone-300',
        )}
      >
        <span
          className={cn(
            'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </label>
  )
}
