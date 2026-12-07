import { useEffect, useRef } from 'react'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'

/**
 * Llama a `callback` al montar, al volver a la pestaña o a la app y, mientras la pestaña está
 * visible y hay conexión, cada `intervalMs`. No consulta con la pestaña oculta.
 */
export function usePolling(callback, { intervalMs = 25000, enabled = true, immediate = true } = {}) {
  const online = useOnlineStatus()
  const callbackRef = useRef(callback)
  useEffect(() => {
    callbackRef.current = callback
  })

  useEffect(() => {
    if (!enabled || !online) return undefined
    const run = () => document.visibilityState === 'visible' && callbackRef.current()
    if (immediate) run()
    document.addEventListener('visibilitychange', run)
    window.addEventListener('focus', run)
    const timer = setInterval(run, intervalMs)
    return () => {
      document.removeEventListener('visibilitychange', run)
      window.removeEventListener('focus', run)
      clearInterval(timer)
    }
  }, [intervalMs, enabled, online, immediate])
}

