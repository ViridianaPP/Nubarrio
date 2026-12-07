import { isOnlineNow } from '../../../shared/api'
import { OUTBOX_STATUS, enqueue, getEntry, registerProcessor, syncNow } from '../../../shared/sync'
import { applyStockFromServer } from '../services/productCache'
import { syncMovements } from '../services/inventoryService'
import { describeMovement } from '../utils/labels'

/** Tipo de operación en la outbox para movimientos manuales de inventario. */
export const MOVEMENT_OPERATION = 'inventory.movement'

registerProcessor(MOVEMENT_OPERATION, {
  batchSize: 100,
  describe: (entry) => describeMovement(entry.payload, entry.meta?.productName),
  process: async (entries) => {
    const results = await syncMovements(entries.map((entry) => entry.payload))
    const byOperation = new Map(results.map((result) => [result.clientOperationId, result]))
    const processed = []
    // En orden: si hay varios movimientos del mismo producto, el último stock gana.
    for (const entry of entries) {
      const result = byOperation.get(entry.id)
      if (!result) {
        processed.push({ id: entry.id, status: OUTBOX_STATUS.FAILED, error: 'El servidor no respondió esta operación' })
      } else if (result.result === 'REJECTED') {
        processed.push({ id: entry.id, status: OUTBOX_STATUS.REJECTED, error: result.message, result })
      } else {
        if (result.movement) await applyStockFromServer(result.movement.productId, result.movement.newStock)
        processed.push({ id: entry.id, status: OUTBOX_STATUS.SYNCED, result })
      }
    }
    return processed
  },
})

/**
 * Registra un movimiento manual (ENTRY | EXIT | ADJUSTMENT). Siempre pasa por la outbox con
 * un clientOperationId nuevo: con conexión se envía en el momento y se espera el resultado;
 * sin conexión queda pendiente y se envía solo al volver la red.
 * @returns {Promise<{ entry: object, queued: boolean }>} queued = quedó pendiente de enviar.
 */
export async function registerManualMovement({ product, type, quantity, reason, userId, storeId }) {
  const clientOperationId = crypto.randomUUID()
  const payload = {
    productId: product.id,
    type,
    quantity: Number(quantity),
    reason: reason?.trim() || null,
    clientOperationId,
  }
  await enqueue(MOVEMENT_OPERATION, payload, {
    id: clientOperationId,
    userId,
    storeId,
    meta: { productName: product.name },
  })
  if (isOnlineNow()) await syncNow()
  const entry = await getEntry(clientOperationId)
  return { entry, queued: entry.status !== OUTBOX_STATUS.SYNCED && entry.status !== OUTBOX_STATUS.REJECTED }
}

/**
 * Stock que tendrá el producto cuando se apliquen los movimientos pendientes de la outbox
 * (en orden). Sirve para mostrar el stock "esperado" y validar salidas sin conexión.
 */
export function projectStock(product, pendingEntries = []) {
  if (!product) return 0
  return pendingEntries
    .filter((entry) => entry.type === MOVEMENT_OPERATION && entry.payload.productId === product.id)
    .filter((entry) => entry.status !== OUTBOX_STATUS.REJECTED && entry.status !== OUTBOX_STATUS.SYNCED)
    .reduce((stock, { payload }) => {
      if (payload.type === 'ENTRY') return stock + payload.quantity
      if (payload.type === 'EXIT') return stock - payload.quantity
      return payload.quantity
    }, product.stock)
}
