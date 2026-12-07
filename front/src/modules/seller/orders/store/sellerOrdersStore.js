import { create } from 'zustand'
import { useSessionStore } from '../../../auth'
import { countStoreOrders, fetchInbox } from '../services/storeOrderService'
import { ATTENTION_STATUS } from '../utils/stages'

/**
 * Estado compartido de los pedidos del vendedor: la última bandeja cargada y el número de pedidos
 * por atender (insignia del menú y tarjeta del inicio). Vive en memoria: al volver a la bandeja sin
 * conexión se enseña lo último que se vio.
 */
export const useSellerOrdersStore = create(() => ({
  inbox: null,
  error: null,
  loading: false,
  attentionCount: null,
  countedAt: 0,
}))

let inFlight = null

/** Recarga la bandeja (una sola petición a la vez). Devuelve la bandeja nueva o null si falló. */
export function refreshInbox() {
  if (inFlight) return inFlight
  useSellerOrdersStore.setState({ loading: true })
  inFlight = fetchInbox()
    .then((inbox) => {
      useSellerOrdersStore.setState({
        inbox,
        error: null,
        attentionCount: inbox.byStatus[ATTENTION_STATUS]?.totalElements ?? 0,
        countedAt: Date.now(),
      })
      return inbox
    })
    .catch((error) => {
      useSellerOrdersStore.setState({ error })
      return null
    })
    .finally(() => {
      inFlight = null
      useSellerOrdersStore.setState({ loading: false })
    })
  return inFlight
}

let countInFlight = null

/** Solo el contador de pedidos por atender (una consulta de una fila). */
export function refreshAttentionCount() {
  if (countInFlight) return countInFlight
  countInFlight = countStoreOrders(ATTENTION_STATUS)
    .then((count) => useSellerOrdersStore.setState({ attentionCount: count, countedAt: Date.now() }))
    .catch(() => {})
    .finally(() => {
      countInFlight = null
    })
  return countInFlight
}

// Al cerrar sesión o cambiar de usuario se olvida lo cargado.
useSessionStore.subscribe((state, previous) => {
  if (state.user?.id === previous.user?.id) return
  useSellerOrdersStore.setState({ inbox: null, error: null, attentionCount: null, countedAt: 0 })
})
