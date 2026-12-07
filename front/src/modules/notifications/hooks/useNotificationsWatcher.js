import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { refreshUnreadCount, startUnreadPolling } from '../store/unreadStore'

/**
 * Se monta una vez en el marco de la app: sondea el contador y atiende los mensajes del
 * service worker (llegó un push → refresca; se tocó la notificación → navega sin recargar).
 */
export function useNotificationsWatcher(enabled = true) {
  const navigate = useNavigate()

  useEffect(() => (enabled ? startUnreadPolling() : undefined), [enabled])

  useEffect(() => {
    if (!enabled || !('serviceWorker' in navigator)) return undefined
    const onMessage = (event) => {
      const message = event.data
      if (message?.type === 'NOTIFICATION_RECEIVED') refreshUnreadCount()
      if (message?.type === 'NOTIFICATION_CLICK' && typeof message.url === 'string' && message.url.startsWith('/')) {
        navigate(message.url)
      }
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [enabled, navigate])
}
