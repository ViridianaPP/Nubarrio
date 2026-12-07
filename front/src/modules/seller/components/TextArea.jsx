import { useId } from 'react'
import { Field } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'

/** Área de texto con el mismo estilo que Input. */
export function TextArea({ label, hint, error, required, className, rows = 3, ...props }) {
  const id = useId()
  return (
    <Field id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(
          'block w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-xs transition-colors',
          'placeholder:text-stone-400 focus:ring-4 focus:outline-none focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500',
          error
            ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
            : 'border-stone-300 hover:border-stone-400 focus:border-brand-600 focus:ring-brand-600/20',
        )}
        {...props}
      />
    </Field>
  )
}
