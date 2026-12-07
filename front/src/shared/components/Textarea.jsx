import { useId } from 'react'
import { cn } from '../utils/cn'
import { Field } from './Field'
import { controlClasses, describedBy } from './styles'

/** Área de texto con la misma etiqueta, ayuda y error que Input. */
export function Textarea({ label, hint, error, required, className, id: idProp, rows = 3, ...props }) {
  const generatedId = useId()
  const id = idProp ?? generatedId

  return (
    <Field id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { error, hint })}
        className={cn(controlClasses(error), 'resize-y py-2.5')}
        {...props}
      />
    </Field>
  )
}
