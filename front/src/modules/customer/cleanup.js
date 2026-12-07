import { useSessionStore } from '../auth'
import { useCartStore } from './cart/cartStore'

/**
 * Al cerrar sesión (o vencer el token) se borran los carritos y los pedidos guardados del cliente.
 * Se registra una vez desde la capa de app; la base local se carga de forma diferida.
 */
export function registerCustomerDataCleanup() {
  return useSessionStore.subscribe((state, previous) => {
    if (previous.token && !state.token) {
      useCartStore.getState().reset()
      import('./db').then(({ clearCustomerData }) => clearCustomerData()).catch(() => {})
    }
  })
}
