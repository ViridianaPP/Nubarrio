import { http } from '../../../../shared/api'
import { ACTIVE_STAGE_STATUSES } from '../utils/stages'

/**
 * Pedidos de la tienda del vendedor (StoreOrderController, /api/orders/store).
 * Validar una entrega siempre lo decide el servidor: no hay modo sin conexión.
 */

/** GET /api/orders/store -> PageResponse<OrderSummaryResponse>, del más nuevo al más viejo. */
export async function listStoreOrders({ page = 0, size = 10, status }, { signal } = {}) {
  const params = { page, size }
  if (status) params.status = status
  const { data } = await http.get('/orders/store', { params, signal })
  return data
}

/** Cantidad de pedidos en un estado (consulta de una sola fila). */
export async function countStoreOrders(status, { signal } = {}) {
  const data = await listStoreOrders({ page: 0, size: 1, status }, { signal })
  return data?.totalElements ?? 0
}

const INBOX_PAGE_SIZE = 50

/**
 * Bandeja: pedidos en curso agrupados por estado. El back filtra por un solo estado, así que se
 * piden en paralelo (uno por estado en curso) y cada respuesta trae su total para los contadores.
 * -> { byStatus: { [status]: { content, totalElements } }, fetchedAt }
 */
export async function fetchInbox({ signal } = {}) {
  const pages = await Promise.all(
    ACTIVE_STAGE_STATUSES.map((status) => listStoreOrders({ page: 0, size: INBOX_PAGE_SIZE, status }, { signal })),
  )
  const byStatus = {}
  ACTIVE_STAGE_STATUSES.forEach((status, index) => {
    byStatus[status] = { content: pages[index]?.content ?? [], totalElements: pages[index]?.totalElements ?? 0 }
  })
  return { byStatus, fetchedAt: Date.now() }
}

/** GET /api/orders/store/{id} -> OrderResponse */
export async function getStoreOrder({ orderId }, { signal } = {}) {
  const { data } = await http.get(`/orders/store/${orderId}`, { signal })
  return data
}

/** PATCH /api/orders/store/{id}/status { status, reason } -> { data: OrderResponse, message } */
export function updateOrderStatus(orderId, status, reason) {
  return http.patch(`/orders/store/${orderId}/status`, reason ? { status, reason } : { status })
}

/** POST /api/orders/store/delivery/preview { qrToken } | { backupCode } -> OrderResponse (sin modificarlo) */
export async function previewDelivery(code) {
  const { data } = await http.post('/orders/store/delivery/preview', code)
  return data
}

/** POST /api/orders/store/delivery { qrToken } | { backupCode } -> { data: OrderResponse, message } */
export function confirmDelivery(code) {
  return http.post('/orders/store/delivery', code)
}
