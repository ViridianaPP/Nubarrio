import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from './Button'

/** Paginación para respuestas PageResponse del back (page empieza en 0). */
export function Pagination({ page, totalPages, totalElements, size, onPageChange, disabled = false }) {
  if (!totalElements) return null
  const from = page * size + 1
  const to = Math.min((page + 1) * size, totalElements)

  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-between gap-3 border-t border-stone-100 px-4 py-3 sm:px-6"
    >
      <p className="text-sm text-stone-600" aria-live="polite">
        <span className="font-bold text-stone-800">
          {from}–{to}
        </span>{' '}
        de <span className="font-bold text-stone-800">{totalElements}</span>
      </p>
      <div className="flex items-center gap-1">
        <IconButton
          icon={ChevronLeft}
          label="Página anterior"
          variant="secondary"
          disabled={disabled || page <= 0}
          onClick={() => onPageChange(page - 1)}
        />
        <span className="min-w-20 text-center text-sm font-semibold text-stone-700">
          {page + 1} / {Math.max(totalPages, 1)}
        </span>
        <IconButton
          icon={ChevronRight}
          label="Página siguiente"
          variant="secondary"
          disabled={disabled || page >= totalPages - 1}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
    </nav>
  )
}
