import { Check } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'

/** Opción de radio con apariencia de tarjeta (objetivo táctil grande). */
export function OptionCard({ name, value, checked, onChange, icon: Icon, title, description, aside, disabled }) {
  return (
    <label
      className={cn(
        'relative flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl p-4 ring-2 transition-colors ring-inset has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-500',
        checked ? 'bg-brand-50 ring-brand-600' : 'bg-white ring-stone-200 hover:ring-stone-300',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        disabled={disabled}
        className="sr-only"
      />
      {Icon && (
        <span
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-xl',
            checked ? 'bg-brand-700 text-white' : 'bg-cream-dark text-stone-600',
          )}
        >
          <Icon className="size-5.5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-stone-900">{title}</span>
        {description && <span className="mt-0.5 block text-sm text-stone-600">{description}</span>}
        {aside && <span className="mt-1 block text-sm font-extrabold text-brand-800">{aside}</span>}
      </span>
      <span
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full ring-2 ring-inset',
          checked ? 'bg-brand-700 text-white ring-brand-700' : 'ring-stone-300',
        )}
        aria-hidden="true"
      >
        {checked && <Check className="size-4" strokeWidth={3} />}
      </span>
    </label>
  )
}
