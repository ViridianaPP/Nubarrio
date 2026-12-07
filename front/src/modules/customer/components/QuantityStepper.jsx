import { Minus, Plus, Trash2 } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'

/**
 * Control de cantidad (− n +). Al llegar a 1, el botón de restar se convierte en "quitar".
 * `max` limita al stock conocido.
 */
export function QuantityStepper({ value, max, onChange, onRemove, label, size = 'md', className }) {
  const atMax = Number.isFinite(max) && value >= max
  const removing = value <= 1 && onRemove
  const buttonClass = cn(
    'flex cursor-pointer items-center justify-center rounded-xl text-brand-800 transition-colors hover:bg-brand-100 active:bg-brand-200 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent',
    size === 'sm' ? 'size-10' : 'size-11',
  )

  return (
    <div
      role="group"
      aria-label={`Cantidad de ${label}`}
      className={cn('inline-flex items-center rounded-2xl bg-brand-50 ring-1 ring-brand-200 ring-inset', className)}
    >
      <button
        type="button"
        className={cn(buttonClass, removing && 'text-red-700 hover:bg-red-50 active:bg-red-100')}
        onClick={() => (removing ? onRemove() : onChange(value - 1))}
        disabled={!removing && value <= 1}
        aria-label={removing ? `Quitar ${label} del carrito` : `Restar uno de ${label}`}
      >
        {removing ? <Trash2 className="size-4.5" aria-hidden="true" /> : <Minus className="size-4.5" aria-hidden="true" />}
      </button>
      <span className="min-w-8 text-center font-extrabold text-stone-900 tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(value + 1)}
        disabled={atMax}
        aria-label={`Agregar uno más de ${label}`}
        title={atMax ? 'No hay más disponibles' : undefined}
      >
        <Plus className="size-4.5" aria-hidden="true" />
      </button>
    </div>
  )
}
