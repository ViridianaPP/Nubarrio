import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { cn } from '../utils/cn'
import { Field } from './Field'
import { controlClasses, describedBy } from './styles'

/** Select nativo (mejor en móvil y accesible por defecto). `options`: [{ value, label }]. */
export function Select({ label, hint, error, required, options, placeholder, className, id: idProp, ...props }) {
  const generatedId = useId()
  const id = idProp ?? generatedId

  return (
    <Field id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <div className="relative">
        <select
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error, hint })}
          className={cn(controlClasses(error), 'cursor-pointer appearance-none pr-10')}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-stone-500"
          aria-hidden="true"
        />
      </div>
    </Field>
  )
}
