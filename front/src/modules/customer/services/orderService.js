import { http } from '../../../shared/api'
import { useSessionStore } from '../../auth'
import { customerDb, getCustomerMeta, setCustomerMeta } from '../db'
import { isQrStatus } from '../../../shared/utils/orders'

/**
 * Pedidos del cliente. El detalle y el QR de los pedidos se guardan en la base local para poder
 * enseñarlos en la tienda aunque no haya datos móviles.
 */

const currentUserId = () => useSessionStore.getState().user?.id ?? 0
const ordersListKey = (userId) => `orders-list:${userId}`

/** Guarda (o actualiza) el pedido en la base local del cliente, p. ej. al sincronizar uno hecho sin conexión. */
export async function saveOrder(order, extra = {}) {
  const userId = currentUserId()
  const key = [userId, order.id]
  const previous = await customerDb.orders.get(key)
  // Un QR solo sigue vigente mientras el pedido está en curso.
  const qr = isQrStatus(order.status) && order.qrAvailable !== false ? (extra.qr ?? previous?.qr ?? null) : null
  await customerDb.orders.put({ userId, id: order.id, order, qr, cachedAt: Date.now() })
}

async function readOrder(orderId) {
  return customerDb.orders.get([currentUserId(), Number(orderId)])
}

/** POST /api/orders -> OrderResponse (status CONFIRMED | PENDING_CONFIRMATION | REJECTED) */
export async function createOrder(payload) {
  const response = await http.post('/orders', payload)
  if (response.data) await saveOrder(response.data)
  return response
}

/** GET /api/orders/my (paginado, filtro por estado). Sin conexión responde la última lista guardada. */
export async function listMyOrders({ page = 0, size = 10, status = '' }, { signal } = {}) {
  const userId = currentUserId()
  try {
    const params = { page, size }
    if (status) params.status = status
    const { data } = await http.get('/orders/my', { params, signal })
    if (page === 0 && !status) await setCustomerMeta(ordersListKey(userId), { data, cachedAt: Date.now() })
    return { ...data, fromCache: false }
  } catch (error) {
    if (!error?.offline) throw error
    const cached = await getCustomerMeta(ordersListKey(userId))
    if (!cached) throw error
    const content = status ? cached.data.content.filter((order) => order.status === status) : cached.data.content
    return { ...cached.data, content, totalElements: content.length, fromCache: true, cachedAt: cached.cachedAt }
  }
}

/** GET /api/orders/my/{id}. Sin conexión responde el detalle guardado. */
export async function getMyOrder({ orderId }, { signal } = {}) {
  try {
    const { data } = await http.get(`/orders/my/${orderId}`, { signal })
    await saveOrder(data)
    return { ...data, fromCache: false }
  } catch (error) {
    if (!error?.offline) throw error
    const cached = await readOrder(orderId)
    if (!cached) throw error
    return { ...cached.order, fromCache: true, cachedAt: cached.cachedAt }
  }
}

/** GET /api/orders/my/{id}/qr -> { qrToken, backupCode }. Sin conexión responde el QR guardado. */
export async function getMyOrderQr({ orderId }, { signal } = {}) {
  try {
    const { data } = await http.get(`/orders/my/${orderId}/qr`, { signal })
    const cached = await readOrder(orderId)
    if (cached) await saveOrder(cached.order, { qr: data })
    else await customerDb.orders.put({ userId: currentUserId(), id: Number(orderId), order: null, qr: data, cachedAt: Date.now() })
    return { ...data, fromCache: false }
  } catch (error) {
    if (!error?.offline) throw error
    const cached = await readOrder(orderId)
    if (!cached?.qr) throw error
    return { ...cached.qr, fromCache: true, cachedAt: cached.cachedAt }
  }
}

/** Descarga en segundo plano el detalle y el QR de los pedidos en curso, para tenerlos sin conexión. */
export async function prefetchActiveOrders(orders) {
  const pending = orders.filter((order) => isQrStatus(order.status))
  for (const order of pending.slice(0, 10)) {
    try {
      const cached = await readOrder(order.id)
      // Ya está guardado y no cambió de estado: no hace falta volver a pedirlo.
      if (cached?.qr && cached.order?.status === order.status) continue
      const detail = await getMyOrder({ orderId: order.id })
      if (detail.qrAvailable) await getMyOrderQr({ orderId: order.id })
    } catch {
      // Se reintentará en la siguiente visita.
    }
  }
}

/** POST /api/orders/{id}/cancel */
export async function cancelOrder(orderId, reason) {
  const response = await http.post(`/orders/${orderId}/cancel`, reason ? { reason } : {})
  if (response.data) await saveOrder(response.data)
  return response
}

/**
 * POST /api/orders/{id}/payments. Los datos de la tarjeta solo viajan en esta petición; nunca se guardan.
 * Un pago rechazado responde 402 (ApiError con status 402).
 */
export async function payOrder(orderId, { cardNumber, expMonth, expYear, cvv, holderName }) {
  const response = await http.post(`/orders/${orderId}/payments`, {
    cardNumber: cardNumber.replace(/\D/g, ''),
    expMonth,
    expYear,
    cvv,
    holderName: holderName.trim(),
  })
  if (response.data) await saveOrder(response.data)
  return response
}

/** POST /api/files (multipart) -> { url } relativa. */
export async function uploadReferencePhoto(file) {
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post('/files', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 })
  return data.url
}

/**
 * POST /api/orders/sync (máx. 50) -> [{ clientOrderId, result, message, order }]
 * result: CONFIRMED | PENDING_PAYMENT | REJECTED | DUPLICATE | INVALID
 */
export async function syncOrders(orders) {
  const { data } = await http.post('/orders/sync', { orders })
  return data ?? []
}
