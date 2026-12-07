import { useEffect } from 'react'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'

/**
 * Vuelve a consultar al regresar a la pestaña o a la app y, mientras está visible y con conexión,
 * cada `intervalMs`. `reload` debe ser estable.
 */
export function useAutoRefresh(reload, { intervalMs = 30000, enabled = true } = {}) {
  const online = useOnlineStatus()

  useEffect(() => {
    if (!enabled || !online) return undefined
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    const timer = setInterval(() => document.visibilityState === 'visible' && reload(), intervalMs)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      clearInterval(timer)
    }
  }, [reload, intervalMs, enabled, online])
}
