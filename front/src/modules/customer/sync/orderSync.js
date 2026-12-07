import { isOnlineNow, uploadImage } from '../../../shared/api'
import { OUTBOX_STATUS, enqueue, getSyncDb, registerProcessor, syncNow } from '../../../shared/sync'
import { formatCurrency, toServerDateTime } from '../../../shared/utils/format'
import { ORDER_STATUS } from '../../../shared/utils/orders'
import { useCartStore } from '../cart/cartStore'
import { customerDb } from '../db'
import { getMyOrderQr, saveOrder, syncOrders } from '../services/orderService'
import { newClientId } from '../utils/ids'

/**
 * Pedidos del cliente capturados sin conexión. Se guardan en la outbox compartida con el
 * clientOrderId como id (idempotencia: un reenvío nunca duplica el pedido) y se envían en lote a
 * POST /api/orders/sync al volver la red. Si llevan foto de referencia, primero se sube la foto.
 *
 * Entrada de la outbox:
 * - payload: CreateOrderRequest tal como se enviará.
 * - meta: datos para mostrar (tienda, productos, total) y `photo` (Blob) mientras no se haya subido.
 * - result (al terminar): { result, message, order } de la respuesta del servidor.
 */
export const ORDER_OPERATION = 'ORDER'

/** Máximo de pedidos que acepta el back por lote. */
const SYNC_BATCH = 50

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

const isTransient = (error) => Boolean(error?.offline) || !error?.status || error.status >= 500 || [401, 403, 408, 429].includes(error.status)

/** Sube la foto guardada como Blob y deja la url en el payload (así un reintento no la vuelve a subir). */
async function uploadPendingPhoto(entry) {
  const photo = entry.meta?.photo
  if (!photo || entry.payload.deliveryReferencePhotoUrl) return entry
  try {
    const type = photo.type || 'image/jpeg'
    const file = new File([photo], `referencia.${EXTENSIONS[type] ?? 'jpg'}`, { type })
    const { url } = await uploadImage(file)
    const payload = { ...entry.payload, deliveryReferencePhotoUrl: url }
    const meta = { ...entry.meta, photo: null, photoUploaded: true }
    await getSyncDb().outbox.update(entry.id, { payload, meta })
    return { ...entry, payload, meta }
  } catch (error) {
    // Sin red o el servidor falló: se reintenta todo el lote después.
    if (isTransient(error)) throw error
    // La foto es opcional: si el servidor no la acepta, el pedido se envía sin ella.
    const meta = { ...entry.meta, photo: null, photoError: error?.message ?? 'No se pudo subir la foto' }
    await getSyncDb().outbox.update(entry.id, { meta })
    return { ...entry, meta }
  }
}

/** Vacía el carrito de la tienda si sigue siendo el de ese pedido (en memoria o en la base local). */
async function clearCartOf(entry) {
  const { userId, storeId, id } = entry
  const state = useCartStore.getState()
  if (state.hydrated && state.userId === userId) {
    if (state.carts[String(storeId)]?.checkoutId === id) state.clearCart(storeId)
    return
  }
  const key = [userId, Number(storeId)]
  const row = await customerDb.carts.get(key)
  if (row?.checkoutId === id) await customerDb.carts.delete(key)
}

/** Tras un rechazo el clientOrderId ya quedó usado: el carrito necesita uno nuevo para reintentar. */
async function renewCartId(entry) {
  const { userId, storeId, id } = entry
  const state = useCartStore.getState()
  if (state.hydrated && state.userId === userId) {
    if (state.carts[String(storeId)]?.checkoutId === id) state.renewCheckoutId(storeId)
    return
  }
  const key = [userId, Number(storeId)]
  const row = await customerDb.carts.get(key)
  if (row?.checkoutId === id) await customerDb.carts.update(key, { checkoutId: newClientId(), attempted: false })
}

async function applyResult(entry, result) {
  const order = result.order
  const rejected =
    result.result === 'REJECTED' || result.result === 'INVALID' || (result.result === 'DUPLICATE' && order?.status === ORDER_STATUS.REJECTED)

  if (order) await saveOrder(order).catch(() => {})
  if (rejected) {
    await renewCartId(entry).catch(() => {})
    return {
      id: entry.id,
      status: OUTBOX_STATUS.REJECTED,
      error: result.message || order?.statusReason || 'La tienda no pudo aceptar el pedido',
      result,
    }
  }
  await clearCartOf(entry).catch(() => {})
  // Guarda el QR para poder enseñarlo en la tienda aunque no haya datos.
  if (order?.status === ORDER_STATUS.CONFIRMED) getMyOrderQr({ orderId: order.id }).catch(() => {})
  return { id: entry.id, status: OUTBOX_STATUS.SYNCED, result }
}

registerProcessor(ORDER_OPERATION, {
  batchSize: SYNC_BATCH,
  describe: (entry) =>
    `Pedido en ${entry.meta?.storeName ?? 'la tienda'} · ${formatCurrency(entry.meta?.total)}`,
  process: async (entries) => {
    const ready = []
    for (const entry of entries) ready.push(await uploadPendingPhoto(entry))
    const results = await syncOrders(ready.map((entry) => entry.payload))
    const byClientId = new Map(results.map((result) => [result.clientOrderId, result]))
    const processed = []
    for (const entry of ready) {
      const result = byClientId.get(entry.id)
      processed.push(
        result
          ? await applyResult(entry, result)
          : { id: entry.id, status: OUTBOX_STATUS.FAILED, error: 'El servidor no respondió este pedido' },
      )
    }
    return processed
  },
})

/**
 * Guarda un pedido para enviarlo al volver la conexión (solo efectivo).
 * @param {object} params
 * @param {object} params.payload CreateOrderRequest con clientOrderId.
 * @param {object} params.cart Carrito de la tienda (para mostrar el resumen).
 * @param {object} params.store Datos de la tienda.
 * @param {number} params.total Total estimado (subtotal + envío).
 * @param {Blob|null} [params.photo] Foto de referencia aún sin subir.
 * @param {number} params.userId
 */
export async function saveOfflineOrder({ payload, cart, store, total, photo = null, userId }) {
  const entryPayload = { ...payload, clientCreatedAt: toServerDateTime(new Date()) }
  const existing = await getSyncDb().outbox.get(payload.clientOrderId)
  if (existing) return existing
  const entry = await enqueue(ORDER_OPERATION, entryPayload, {
    id: payload.clientOrderId,
    userId,
    storeId: Number(cart.storeId),
    meta: {
      storeName: store?.name ?? cart.store?.name ?? 'Tienda',
      storeLogoUrl: store?.logoUrl ?? cart.store?.logoUrl ?? null,
      items: cart.items.map(({ productId, name, price, quantity }) => ({ productId, name, price, quantity })),
      total,
      photo,
    },
  })
  if (isOnlineNow()) syncNow().catch(() => {})
  return entry
}

/** Pedidos de la outbox que aún se van a enviar (o que se rechazaron y esperan revisión). */
export const isPendingOrderEntry = (entry) =>
  entry.type === ORDER_OPERATION && entry.status !== OUTBOX_STATUS.SYNCED && entry.status !== OUTBOX_STATUS.REJECTED
