import { cn } from '../utils/cn'
import { initials } from '../utils/format'

const SIZES = { sm: 'size-9 text-sm', md: 'size-11 text-base', lg: 'size-16 text-xl' }

export function Avatar({ name, lastName, size = 'md', className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-100 font-extrabold text-accent-800',
        SIZES[size],
        className,
      )}
    >
      {initials(name, lastName)}
    </span>
  )
}
