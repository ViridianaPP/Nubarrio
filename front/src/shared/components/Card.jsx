import { cn } from '../utils/cn'

export function Card({ as: Component = 'section', className, children, ...props }) {
  return (
    <Component className={cn('rounded-2xl bg-white shadow-card ring-1 ring-stone-900/5', className)} {...props}>
      {children}
    </Component>
  )
}
