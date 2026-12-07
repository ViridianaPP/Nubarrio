import { cn } from '../../../shared/utils/cn'

/** Filtro por categoría en chips con desplazamiento horizontal (cómodo en móvil). */
export function CategoryChips({ categories, value, onChange }) {
  const options = [{ id: '', name: 'Todas' }, ...categories]
  return (
    <div role="group" aria-label="Filtrar por categoría" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((category) => {
        const selected = String(value ?? '') === String(category.id)
        return (
          <button
            key={category.id || 'todas'}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(category.id ? String(category.id) : '')}
            className={cn(
              'min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold whitespace-nowrap ring-1 transition-colors ring-inset',
              selected
                ? 'bg-brand-700 text-white ring-brand-700'
                : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50',
            )}
          >
            {category.name}
          </button>
        )
      })}
    </div>
  )
}
