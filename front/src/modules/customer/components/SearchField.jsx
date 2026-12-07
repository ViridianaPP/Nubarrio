import { Search, X } from 'lucide-react'
import { useId } from 'react'
import { controlClasses } from '../../../shared/components/styles'
import { cn } from '../../../shared/utils/cn'

/** Campo de búsqueda con etiqueta accesible (oculta) y botón para limpiar. */
export function SearchField({ label, value, onChange, placeholder, className }) {
  const id = useId()
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(controlClasses(false), 'pr-12 pl-11 [&::-webkit-search-cancel-button]:hidden')}
        autoComplete="off"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpiar búsqueda"
          className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-700"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
