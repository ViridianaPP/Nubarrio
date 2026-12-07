import { Bell } from 'lucide-react'
import { NavLink } from 'react-router'
import { buttonClasses } from '../../../shared/components/styles'
import { cn } from '../../../shared/utils/cn'
import { useUnreadStore } from '../store/unreadStore'

/**
 * Campana del encabezado con el número de notificaciones sin leer. Lleva a /notificaciones.
 * Se puede pintar varias veces (móvil y escritorio); el sondeo lo hace useNotificationsWatcher.
 */
export function NotificationBell({ className }) {
  const count = useUnreadStore((state) => state.count)
  const label = count > 0 ? `Notificaciones, ${count} sin leer` : 'Notificaciones'
  const shown = count > 99 ? '99+' : String(count)

  return (
    <NavLink
      to="/notificaciones"
      aria-label={label}
      title={label}
      className={({ isActive }) =>
        cn(buttonClasses({ variant: 'ghost', size: 'icon' }), 'relative', isActive && 'bg-brand-50 text-brand-800', className)
      }
    >
      <Bell className="size-5.5" aria-hidden="true" />
      {count > 0 && (
        <span
          className="absolute top-1 right-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-700 px-1 text-[0.6875rem] leading-5 font-extrabold text-white ring-2 ring-white"
          aria-hidden="true"
        >
          {shown}
        </span>
      )}
    </NavLink>
  )
}
