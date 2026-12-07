import { useEffect } from 'react'
import { Toaster, toast } from 'sonner'
import { isSessionActive, useSessionStore } from '../modules/auth'
import { registerCustomerDataCleanup } from '../modules/customer/cleanup'
import { registerPushCleanup } from '../modules/notifications'
import { configureApiAuth } from '../shared/api'
import { PwaPrompts } from '../shared/components'
import { useNetworkListeners } from '../shared/hooks/useOnlineStatus'

// Conecta el cliente HTTP con la sesión sin que shared dependa del módulo auth.
configureApiAuth({
  getToken: () => useSessionStore.getState().token,
  onUnauthorized: () => {
    if (!useSessionStore.getState().token) return
    useSessionStore.getState().endSession()
    toast.info('Tu sesión terminó', { id: 'session-expired', description: 'Vuelve a iniciar sesión para continuar.' })
  },
})

// Borra carritos y pedidos guardados del cliente al cerrar sesión.
registerCustomerDataCleanup()

// Quita la suscripción push del dispositivo al cerrar sesión.
registerPushCleanup()

/** Cierra la sesión cuando vence el token, aunque la app siga abierta. */
function useSessionExpiry() {
  const expiresAt = useSessionStore((state) => state.expiresAt)
  const endSession = useSessionStore((state) => state.endSession)

  useEffect(() => {
    if (!expiresAt) return undefined
    if (!isSessionActive(useSessionStore.getState())) {
      endSession()
      return undefined
    }
    // setTimeout admite como máximo ~24.8 días.
    const timer = setTimeout(endSession, Math.min(expiresAt - Date.now(), 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [expiresAt, endSession])
}

export function AppProviders({ children }) {
  useNetworkListeners()
  useSessionExpiry()

  return (
    <>
      {children}
      <PwaPrompts />
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{ classNames: { toast: 'font-sans rounded-2xl', title: 'font-bold' } }}
      />
    </>
  )
}
