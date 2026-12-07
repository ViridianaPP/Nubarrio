import { cn } from '../utils/cn'

const VARIANTS = {
  primary:
    'bg-brand-700 text-white shadow-sm hover:bg-brand-800 active:bg-brand-900 disabled:bg-brand-700/50',
  accent:
    'bg-accent-700 text-white shadow-sm hover:bg-accent-800 active:bg-accent-900 disabled:bg-accent-700/50',
  secondary:
    'bg-white text-stone-800 ring-1 ring-inset ring-stone-300 hover:bg-stone-50 active:bg-stone-100 disabled:text-stone-400',
  ghost: 'text-stone-700 hover:bg-stone-900/5 active:bg-stone-900/10 disabled:text-stone-400',
  danger: 'bg-red-700 text-white shadow-sm hover:bg-red-800 active:bg-red-900 disabled:bg-red-700/50',
  'danger-ghost': 'text-red-700 hover:bg-red-50 active:bg-red-100 disabled:text-red-300',
}

const SIZES = {
  md: 'min-h-11 px-4 text-sm gap-2',
  lg: 'min-h-12 px-5 text-base gap-2.5',
  icon: 'size-11 justify-center',
}

/** Clases de botón reutilizables, también para enlaces con apariencia de botón. */
export function buttonClasses({ variant = 'primary', size = 'md', block = false, className } = {}) {
  return cn(
    'inline-flex cursor-pointer select-none items-center justify-center rounded-xl font-semibold transition-colors',
    'disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
    className,
  )
}

export function describedBy(id, { error, hint }) {
  if (error) return `${id}-error`
  if (hint) return `${id}-hint`
  return undefined
}

export const controlClasses = (error) =>
  cn(
    'block min-h-11 w-full rounded-xl border bg-white px-3.5 text-base text-stone-900 shadow-xs transition-colors',
    'placeholder:text-stone-400 focus:outline-none focus-visible:outline-none focus:ring-4',
    'disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500',
    error
      ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
      : 'border-stone-300 hover:border-stone-400 focus:border-brand-600 focus:ring-brand-600/20',
  )
