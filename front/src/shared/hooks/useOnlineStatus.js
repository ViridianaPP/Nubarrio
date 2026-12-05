import { useEffect } from 'react'
import { toast } from 'sonner'
import { http } from '../api/client'
import { selectIsOnline, useNetworkStore } from '../api/networkStatus'

const PROBE_INTERVAL_MS = 10000

/**
 * Escucha los eventos online/offline del navegador, avisa al recuperar la conexión
 * y, si el navegador dice estar en línea pero el servidor no responde, lo vuelve a
 * intentar cada cierto tiempo. Se monta una sola vez en la app.
 */
export function useNetworkListeners() {
  const setBrowserOnline = useNetworkStore((state) => state.setBrowserOnline)
  const browserOnline = useNetworkStore((state) => state.browserOnline)
  const serverReachable = useNetworkStore((state) => state.serverReachable)

  useEffect(() => {
    const update = () => setBrowserOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    update()
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [setBrowserOnline])

  useEffect(
    () =>
      useNetworkStore.subscribe((state, previous) => {
        if (selectIsOnline(state) && !selectIsOnline(previous)) {
          toast.success('Conexión restablecida', { id: 'network', description: 'Ya puedes guardar cambios de nuevo.' })
        }
      }),
    [],
  )

  useEffect(() => {
    if (!browserOnline || serverReachable) return undefined
    // Cualquier respuesta HTTP (aunque sea un error) confirma que el servidor está al alcance.
    const probe = () => http.head('/auth/login', { skipAuth: true }).catch(() => {})
    const timer = setInterval(probe, PROBE_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [browserOnline, serverReachable])
}

/** true si hay conexión con el navegador y el servidor responde. */
export function useOnlineStatus() {
  return useNetworkStore(selectIsOnline)
}
