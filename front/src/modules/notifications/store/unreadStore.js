import { create } from 'zustand'
import { selectIsOnline, useNetworkStore } from '../../../shared/api'
import { getUnreadCount } from '../services/notificationService'

/**
 * Contador de notificaciones no leídas que muestra la campana. Se consulta al servidor:
 * - al arrancar y cada minuto, solo con la pestaña visible y con conexión;
 * - al volver a la pestaña o recuperar la conexión;
 * - al llegar un push (el service worker avisa con postMessage).
 */
const POLL_MS = 60 * 1000

export const useUnreadStore = create((set) => ({
  count: 0,
  loaded: false,
  setCount: (count) => set({ count: Math.max(0, count), loaded: true }),
  decrement: () => set((state) => ({ count: Math.max(0, state.count - 1) })),
  reset: () => set({ count: 0, loaded: false }),
}))

let inFlight = null

/** Vuelve a pedir el contador (las llamadas simultáneas se unen en una). */
export function refreshUnreadCount() {
  if (!selectIsOnline(useNetworkStore.getState())) return Promise.resolve()
  if (!inFlight) {
    inFlight = getUnreadCount()
      .then((count) => useUnreadStore.getState().setCount(count))
      .catch(() => {})
      .finally(() => {
        inFlight = null
      })
  }
  return inFlight
}

const watcher = { started: 0, cleanup: null }

/** Arranca el sondeo; cuenta referencias y devuelve la función para detenerlo. */
export function startUnreadPolling() {
  watcher.started += 1
  if (watcher.started === 1) {
    const visible = () => document.visibilityState === 'visible'
    const tick = () => visible() && refreshUnreadCount()
    const timer = setInterval(tick, POLL_MS)
    document.addEventListener('visibilitychange', tick)
    const unsubscribe = useNetworkStore.subscribe((state, previous) => {
      if (selectIsOnline(state) && !selectIsOnline(previous)) tick()
    })
    watcher.cleanup = () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      unsubscribe()
      useUnreadStore.getState().reset()
    }
    refreshUnreadCount()
  }
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    watcher.started -= 1
    if (watcher.started === 0) watcher.cleanup?.()
  }
}
