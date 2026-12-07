import { BellOff, CheckCheck, ChevronRight, Inbox } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button, Card, EmptyState, ErrorState, ListSkeleton, PageHeader, Pagination } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { cn } from '../../../shared/utils/cn'
import { formatDateTime, formatRelative } from '../../../shared/utils/format'
import { notifyError } from '../../../shared/utils/notify'
import { selectRole, useSessionStore } from '../../auth'
import { PushPrompt } from '../components/PushSettings'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notificationService'
import { refreshUnreadCount, useUnreadStore } from '../store/unreadStore'
import { notificationTarget, notificationVisual } from '../utils/notificationMeta'

const PAGE_SIZE = 15
const FILTERS = [
  { value: '', label: 'Todas' },
  { value: 'no-leidas', label: 'No leídas' },
]

export default function NotificationsPage() {
  useDocumentTitle('Notificaciones')
  const navigate = useNavigate()
  const role = useSessionStore(selectRole)
  const online = useOnlineStatus()
  const unreadCount = useUnreadStore((state) => state.count)
  const [params, setParams] = useSearchParams()
  const unreadOnly = params.get('filtro') === 'no-leidas'
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)

  const queryParams = useMemo(() => ({ unreadOnly, page, size: PAGE_SIZE }), [unreadOnly, page])
  const { data, error, loading, reload } = useQuery(listNotifications, queryParams)
  // Las que se marcaron como leídas en esta vista, sin esperar a recargar la lista.
  const [readIds, setReadIds] = useState(() => new Set())
  const [markingAll, setMarkingAll] = useState(false)

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  const open = async (notification) => {
    const target = notificationTarget(role, notification)
    if (!notification.read && !readIds.has(notification.id)) {
      setReadIds((current) => new Set(current).add(notification.id))
      useUnreadStore.getState().decrement()
      markNotificationRead(notification.id)
        .catch(() => {})
        .finally(refreshUnreadCount)
    }
    if (target) navigate(target)
  }

  const markAll = async () => {
    setMarkingAll(true)
    try {
      const { message } = await markAllNotificationsRead()
      useUnreadStore.getState().setCount(0)
      toast.success(message || 'Todas las notificaciones quedaron leídas')
      setReadIds(new Set())
      reload()
    } catch (markError) {
      notifyError(markError)
    } finally {
      setMarkingAll(false)
    }
  }

  const notifications = (data?.content ?? []).map((item) => (readIds.has(item.id) ? { ...item, read: true } : item))

  return (
    <>
      <PageHeader
        eyebrow="Avisos"
        title="Notificaciones"
        description="Lo más reciente de tus pedidos y de tu cuenta."
        actions={
          <Button
            variant="secondary"
            icon={CheckCheck}
            loading={markingAll}
            disabled={!online || unreadCount === 0}
            onClick={markAll}
          >
            Marcar todas como leídas
          </Button>
        }
      />

      <PushPrompt className="mb-4" />

      <div role="group" aria-label="Filtrar notificaciones" className="mb-4 inline-flex rounded-xl bg-stone-900/5 p-1">
        {FILTERS.map((filter) => {
          const active = (filter.value === 'no-leidas') === unreadOnly
          return (
            <button
              key={filter.value || 'todas'}
              type="button"
              aria-pressed={active}
              onClick={() => updateParams({ filtro: filter.value, pagina: null })}
              className={cn(
                'min-h-10 cursor-pointer rounded-lg px-4 text-sm font-bold transition-colors',
                active ? 'bg-white text-brand-800 shadow-sm' : 'text-stone-600 hover:text-stone-900',
              )}
            >
              {filter.label}
              {filter.value === 'no-leidas' && unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-accent-700 px-1.5 text-xs text-white">{unreadCount}</span>
              )}
            </button>
          )
        })}
      </div>

      <Card className="overflow-hidden">
        {error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <ListSkeleton label="Cargando notificaciones" rounded="rounded-xl" />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={unreadOnly ? BellOff : Inbox}
            title={unreadOnly ? 'No tienes notificaciones sin leer' : 'Aún no tienes notificaciones'}
            description={
              unreadOnly ? 'Estás al día.' : 'Aquí verás los avisos de tus pedidos, pagos y de tu tienda.'
            }
            action={
              unreadOnly && (
                <Button variant="secondary" onClick={() => updateParams({ filtro: null, pagina: null })}>
                  Ver todas
                </Button>
              )
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-stone-100" aria-busy={loading || undefined}>
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <NotificationRow
                    notification={notification}
                    hasTarget={Boolean(notificationTarget(role, notification))}
                    onOpen={() => open(notification)}
                  />
                </li>
              ))}
            </ul>
            {data.totalPages > 1 && (
              <div className="border-t border-stone-100">
                <Pagination
                  page={data.page}
                  size={data.size}
                  totalPages={data.totalPages}
                  totalElements={data.totalElements}
                  disabled={loading}
                  onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
                />
              </div>
            )}
          </>
        )}
      </Card>
    </>
  )
}

function NotificationRow({ notification, hasTarget, onOpen }) {
  const { Icon, className } = notificationVisual(notification.type)
  const unread = !notification.read
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex w-full cursor-pointer items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-stone-50 focus-visible:bg-stone-50 sm:px-6',
        unread && 'bg-accent-50/40',
      )}
    >
      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', className)}>
        <Icon className="size-5.5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className={cn('text-stone-900', unread ? 'font-extrabold' : 'font-semibold')}>
            {notification.title}
            {unread && <span className="sr-only"> (sin leer)</span>}
          </span>
          <time
            dateTime={notification.createdAt}
            title={formatDateTime(notification.createdAt)}
            className="shrink-0 pt-0.5 text-xs font-semibold text-stone-500"
          >
            {formatRelative(notification.createdAt)}
          </time>
        </span>
        <span className={cn('mt-0.5 block text-sm', unread ? 'text-stone-700' : 'text-stone-500')}>
          {notification.message}
        </span>
      </span>
      <span className="flex h-11 w-5 shrink-0 items-center justify-center">
        {unread ? (
          <span className="size-2.5 rounded-full bg-accent-600" aria-hidden="true" />
        ) : (
          hasTarget && <ChevronRight className="size-5 text-stone-400" aria-hidden="true" />
        )}
      </span>
    </button>
  )
}
