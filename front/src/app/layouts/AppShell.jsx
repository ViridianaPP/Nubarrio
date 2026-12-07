import { Ellipsis, LogOut } from 'lucide-react'
import { useState } from 'react'
import { matchPath, NavLink, Outlet, useLocation, useNavigation } from 'react-router'
import { selectUser, useSessionStore } from '../../modules/auth'
import { NotificationBell, useNotificationsWatcher } from '../../modules/notifications'
import { Avatar, Badge, IconButton, Logo, Modal, OfflineBanner } from '../../shared/components'
import { cn } from '../../shared/utils/cn'
import { fullName } from '../../shared/utils/format'
import { ROLE_LABELS } from '../../shared/utils/roles'
import { navigationFor } from '../navigation'

/**
 * Marco de la app con sesión. La navegación cambia según el rol:
 * barra lateral en escritorio y barra inferior en móvil.
 */
export function AppShell() {
  const user = useSessionStore(selectUser)
  const endSession = useSessionStore((state) => state.endSession)
  const items = navigationFor(user?.role)
  useNotificationsWatcher(Boolean(user))

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
      <a
        href="#contenido"
        className="sr-only z-[60] rounded-xl bg-white px-4 py-3 font-bold text-brand-800 shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>

      <Sidebar items={items} user={user} onLogout={endSession} />

      <div className="min-w-0">
        <div className="sticky top-0 z-40">
          <NavigationProgress />
          <OfflineBanner />
          <header className="border-b border-stone-900/5 bg-cream/90 backdrop-blur lg:hidden">
            <div className="flex h-16 items-center justify-between gap-3 px-4">
              <Logo markClassName="size-9" />
              <div className="flex items-center gap-1">
                <NotificationBell />
                <IconButton icon={LogOut} label="Cerrar sesión" onClick={endSession} />
              </div>
            </div>
          </header>
        </div>

        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] focus:outline-none sm:px-6 lg:px-10 lg:pt-10 lg:pb-12"
        >
          <Outlet />
        </main>
      </div>

      <BottomNav items={items} />
    </div>
  )
}

function Sidebar({ items, user, onLogout }) {
  return (
    // La columna ocupa todo el alto del contenido (fondo y borde llegan hasta abajo en páginas
    // largas) y su contenido queda fijo a la pantalla con sticky.
    <aside className="hidden border-r border-stone-900/5 bg-white lg:block">
      <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto">
        <div className="awning" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2 pt-6 pr-4 pb-8 pl-6">
          <Logo markClassName="size-11" />
          <NotificationBell />
        </div>
        <nav aria-label="Principal" className="flex-1 px-4">
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'group flex min-h-11 items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors',
                      isActive
                        ? 'bg-brand-50 text-brand-800 shadow-[inset_3px_0_0] shadow-accent-500'
                        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
                    )
                  }
                >
                  <item.icon className={cn('size-5 shrink-0', item.highlight && 'text-accent-600')} aria-hidden="true" />
                  {item.label}
                  {item.badge && <item.badge placement="sidebar" />}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {user && (
          <div className="m-4 flex items-center gap-3 rounded-2xl bg-cream p-3 ring-1 ring-stone-900/5">
            <Avatar name={user.name} lastName={user.lastName} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-stone-900">{fullName(user)}</p>
              <Badge tone="brand" className="mt-0.5">
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
            <IconButton icon={LogOut} label="Cerrar sesión" onClick={onLogout} />
          </div>
        )}
      </div>
    </aside>
  )
}

/** Máximo de accesos en la barra inferior; si hay más, los últimos van en "Más". */
const BOTTOM_NAV_MAX = 5

/**
 * Barra inferior en móvil. Con más de 5 secciones muestra las primeras 4 y un botón
 * "Más" que abre una hoja con el resto (así cada objetivo táctil conserva su ancho).
 */
function BottomNav({ items }) {
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const overflow = items.length > BOTTOM_NAV_MAX
  const visible = overflow ? items.slice(0, BOTTOM_NAV_MAX - 1) : items
  const hidden = overflow ? items.slice(BOTTOM_NAV_MAX - 1) : []
  const moreActive = hidden.some((item) => matchPath({ path: item.to, end: Boolean(item.end) }, pathname))

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-900/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {visible.map((item) => (
          <li key={item.to} className="min-w-0 flex-1">
            <NavLink to={item.to} end={item.end} className={({ isActive }) => bottomItemClasses(isActive)}>
              {({ isActive }) => <BottomItemContent icon={item.icon} label={item.label} badge={item.badge} active={isActive} highlight={item.highlight} />}
            </NavLink>
          </li>
        ))}
        {overflow && (
          <li className="min-w-0 flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              aria-current={moreActive ? 'page' : undefined}
              onClick={() => setMoreOpen(true)}
              className={cn('w-full cursor-pointer', bottomItemClasses(moreActive))}
            >
              <BottomItemContent icon={Ellipsis} label="Más" active={moreActive} />
            </button>
          </li>
        )}
      </ul>
      {overflow && (
        <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Más opciones" size="sm">
          <ul className="space-y-1">
            {hidden.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors',
                      isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-700 hover:bg-stone-100',
                    )
                  }
                >
                  <item.icon className="size-5 shrink-0" aria-hidden="true" />
                  {item.label}
                  {item.badge && <item.badge placement="sidebar" />}
                </NavLink>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </nav>
  )
}

const bottomItemClasses = (active) =>
  cn(
    'flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold transition-colors',
    active ? 'text-brand-700' : 'text-stone-500 hover:text-stone-800',
  )

function BottomItemContent({ icon: Icon, label, badge: ItemBadge, active, highlight = false }) {
  return (
    <>
      <span
        className={cn(
          'relative flex h-8 w-14 items-center justify-center rounded-full transition-colors',
          highlight ? 'bg-accent-600 text-white shadow-sm' : active && 'bg-brand-100',
          highlight && active && 'ring-2 ring-accent-200',
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
        {ItemBadge && <ItemBadge placement="bottom" />}
      </span>
      <span className="max-w-full truncate px-1">{label}</span>
    </>
  )
}

/** Barra de progreso mientras se carga la siguiente pantalla. */
function NavigationProgress() {
  const navigation = useNavigation()
  if (navigation.state === 'idle') return null
  return (
    <div className="absolute inset-x-0 top-0 h-1 overflow-hidden" role="progressbar" aria-label="Cargando pantalla">
      <div className="h-full w-1/3 animate-[progress_1s_ease-in-out_infinite] bg-accent-500" />
    </div>
  )
}
