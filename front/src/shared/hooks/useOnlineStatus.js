import { useEffect } from 'react'
import { selectIsOnline, useNetworkStore } from '../api/networkStatus'

/** Escucha los eventos online/offline del navegador. Se monta una sola vez en la app. */
export function useNetworkListeners() {
  const setBrowserOnline = useNetworkStore((state) => state.setBrowserOnline)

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
}

/** true si hay conexión con el navegador y el servidor responde. */
export function useOnlineStatus() {
  return useNetworkStore(selectIsOnline)
}
