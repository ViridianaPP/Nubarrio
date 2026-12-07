import { useEffect } from 'react'

/** Mantiene la pantalla encendida mientras la vista está abierta (si el navegador lo permite). */
export function useWakeLock(enabled = true) {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return undefined
    let lock = null
    let released = false
    const request = async () => {
      try {
        if (document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen')
        if (released) lock?.release()
      } catch {
        // Sin permiso o no soportado: no es crítico.
      }
    }
    const onVisible = () => document.visibilityState === 'visible' && request()
    request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      released = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => {})
    }
  }, [enabled])
}
