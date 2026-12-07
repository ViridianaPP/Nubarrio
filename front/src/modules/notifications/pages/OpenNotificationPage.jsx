import { useEffect } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { selectRole, useSessionStore } from '../../auth'
import { markNotificationRead } from '../services/notificationService'
import { refreshUnreadCount } from '../store/unreadStore'
import { notificationTarget } from '../utils/notificationMeta'

/**
 * Destino de las notificaciones push (/notificaciones/abrir?id=&ref=&refId=): el service worker no
 * conoce el rol, así que aquí se marca como leída y se redirige al recurso que corresponde.
 */
export default function OpenNotificationPage() {
  const [params] = useSearchParams()
  const role = useSessionStore(selectRole)
  const id = params.get('id')
  const target = notificationTarget(role, { referenceType: params.get('ref'), referenceId: params.get('refId') })

  useEffect(() => {
    if (!id || !/^\d+$/.test(id)) return
    markNotificationRead(id)
      .catch(() => {})
      .finally(refreshUnreadCount)
  }, [id])

  return <Navigate to={target ?? '/notificaciones'} replace />
}
