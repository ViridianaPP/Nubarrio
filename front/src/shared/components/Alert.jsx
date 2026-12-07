import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import { cn } from '../utils/cn'

const TONES = {
  error: { icon: CircleAlert, classes: 'bg-red-50 text-red-900 ring-red-200', iconClass: 'text-red-700' },
  warning: { icon: TriangleAlert, classes: 'bg-amber-50 text-amber-950 ring-amber-200', iconClass: 'text-amber-700' },
  info: { icon: Info, classes: 'bg-brand-50 text-brand-950 ring-brand-200', iconClass: 'text-brand-700' },
}

/** Mensaje en línea (no flotante), p. ej. el error general de un formulario. */
export function Alert({ tone = 'info', title, children, className }) {
  const { icon: Icon, classes, iconClass } = TONES[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-xl p-3.5 ring-1 ring-inset', classes, className)}>
      <Icon className={cn('mt-0.5 size-5 shrink-0', iconClass)} aria-hidden="true" />
      <div className="text-sm">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  )
}
