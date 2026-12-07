import { useSessionStore } from '../auth'

/**
 * Al cerrar sesión (o vencer el token) se elimina la suscripción push del back y del navegador,
 * para que el dispositivo deje de recibir avisos de esa cuenta. Se registra una vez desde la capa de app.
 */
export function registerPushCleanup() {
  return useSessionStore.subscribe((state, previous) => {
    if (previous.token && !state.token) {
      import('./services/pushService').then(({ removePushOnLogout }) => removePushOnLogout(previous.token)).catch(() => {})
    }
  })
}
