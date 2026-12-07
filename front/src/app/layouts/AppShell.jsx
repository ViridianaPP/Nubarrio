import { LogOut } from 'lucide-react'
import { NavLink, Outlet, useNavigation } from 'react-router'
import { selectUser, useSessionStore } from '../../modules/auth'
import { Avatar, Badge, IconButton, Logo, OfflineBanner } from '../../shared/components'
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

  return (
    <div className="min-h-dvh lg:pl-72">
      <a
        href="#contenido"
        className="sr-only z-[60] rounded-xl bg-white px-4 py-3 font-bold text-brand-800 shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>

      <Sidebar items={items} user={user} onLogout={endSession} />

      <div className="sticky top-0 z-40">
        <NavigationProgress />
        <OfflineBanner />
        <header className="border-b border-stone-900/5 bg-cream/90 backdrop-blur lg:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4">
            <Logo markClassName="size-9" />
            <IconButton icon={LogOut} label="Cerrar sesión" onClick={endSession} />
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

      <BottomNav items={items} />
    </div>
  )
}

function Sidebar({ items, user, onLogout }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-stone-900/5 bg-white lg:flex">
      <div className="awning" aria-hidden="true" />
      <div className="px-6 pt-6 pb-8">
        <Logo markClassName="size-11" />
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
                <item.icon className="size-5 shrink-0" aria-hidden="true" />
                {item.label}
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
    </aside>
  )
}

function BottomNav({ items }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-900/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {items.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold transition-colors',
                  isActive ? 'text-brand-700' : 'text-stone-500 hover:text-stone-800',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                      isActive && 'bg-brand-100',
                    )}
                  >
                    <item.icon className="size-5" aria-hidden="true" />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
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
