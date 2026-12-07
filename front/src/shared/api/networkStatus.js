import { create } from 'zustand'

/**
 * Estado de conectividad de la app. Combina navigator.onLine con el resultado real
 * de las peticiones: si el servidor no responde por un problema de red, se marca
 * como "sin conexión" aunque el navegador crea que sí hay internet.
 */
export const useNetworkStore = create((set, get) => ({
  browserOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  serverReachable: true,

  setBrowserOnline: (browserOnline) =>
    set(browserOnline ? { browserOnline, serverReachable: true } : { browserOnline }),
  reportNetworkFailure: () => {
    if (get().serverReachable) set({ serverReachable: false })
  },
  reportNetworkSuccess: () => {
    if (!get().serverReachable) set({ serverReachable: true })
  },
}))

export const selectIsOnline = (state) => state.browserOnline && state.serverReachable

export function isOnlineNow() {
  return selectIsOnline(useNetworkStore.getState())
}
