import { isOnlineNow } from '../../../../shared/api'
import {
  OUTBOX_STATUS,
  discardEntry,
  enqueue,
  getEntry,
  getSyncDb,
  listEntries,
  registerProcessor,
  syncNow,
} from '../../../../shared/sync'
import { formatCurrency } from '../../../../shared/utils/format'
import { newClientId } from '../../../customer/utils/ids'
import { toServerDateTime } from '../../utils/dates'
import { selectUser, useSessionStore } from '../../../auth'
import { clearPosData, recordFrequent } from '../db'
import { syncSales } from '../services/saleService'
import { fromCents, lineCents, toCents } from '../utils/money'

/**
 * Ventas del punto de venta en la bandeja de salida (outbox).
 *
 * Toda venta se registra primero en el dispositivo con un `clientSaleId` (UUID) que es también
 * el id de la entrada de la outbox y la llave de idempotencia del back: reenviarla nunca la duplica.
 *
 * Envío: siempre con POST /api/sales/sync por lotes (máx. 50 por llamada). Se eligió el lote en
 * lugar de POST /api/sales porque responde por venta (APPLIED | DUPLICATE | REJECTED) sin lanzar
 * errores HTTP por una venta inválida, así el mismo procesador sirve para la venta en línea del
 * momento y para vaciar la cola de ventas hechas sin conexión.
 *
 * - Con conexión la venta se manda con `offline: false` (el servidor pone el precio y valida el
 *   stock). Si la rechaza (p. ej. stock insuficiente) se quita de la outbox y el POS muestra el
 *   motivo para corregir el carrito: una venta en línea rechazada nunca queda pendiente.
 * - Si no se pudo confirmar en el momento (sin red o falla a medio camino) pasa a ser venta sin
 *   conexión (`offline: true`, precio del dispositivo y `clientCreatedAt`): el servidor la acepta
 *   aunque no alcance el stock y la marca con `stockConflict`.
 */
export const SALE_OPERATION = 'SALE'

/** Estado de una venta local para mostrar al vendedor. */
export const LOCAL_SALE_STATE = Object.freeze({
  PENDING: 'PENDING',
  SYNCED: 'SYNCED',
  CONFLICT: 'CONFLICT',
  REJECTED: 'REJECTED',
})

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

/** Estado mostrado de una entrada SALE de la outbox: nunca "sincronizada" sin respuesta del back. */
export function localSaleState(entry) {
  if (!entry) return LOCAL_SALE_STATE.PENDING
  if (entry.status === OUTBOX_STATUS.REJECTED) return LOCAL_SALE_STATE.REJECTED
  if (entry.status === OUTBOX_STATUS.SYNCED) {
    return entry.result?.sale?.stockConflict ? LOCAL_SALE_STATE.CONFLICT : LOCAL_SALE_STATE.SYNCED
  }
  return LOCAL_SALE_STATE.PENDING
}

/** Piezas de una venta local. */
export const saleUnits = (entry) => (entry?.payload?.items ?? []).reduce((sum, item) => sum + item.quantity, 0)

function toRequest(entry) {
  // Si el primer envío no se confirmó, ya no es una venta "en vivo": se envía como sin conexión.
  const offline = Boolean(entry.payload.offline) || (entry.attempts ?? 0) > 0
  return { ...entry.payload, offline }
}

// Los productos frecuentes son personales: se borran al cerrar sesión o cambiar de usuario.
// Las ventas sin enviar se conservan en la outbox y se envían cuando ese usuario vuelva a entrar.
useSessionStore.subscribe((state, previous) => {
  const previousId = selectUser(previous)?.id
  if (previousId !== undefined && previousId !== null && selectUser(state)?.id !== previousId) {
    clearPosData().catch(() => {})
  }
})

registerProcessor(SALE_OPERATION, {
  batchSize: 50,
  describe: (entry) =>
    `Venta de ${formatCurrency(entry.meta?.total)} · ${plural(saleUnits(entry), 'pieza', 'piezas')}`,
  process: async (entries) => {
    const results = await syncSales(entries.map(toRequest))
    const byClientId = new Map(results.map((result) => [String(result.clientSaleId ?? '').toLowerCase(), result]))
    return entries.map((entry) => {
      const result = byClientId.get(entry.id.toLowerCase())
      if (!result) return { id: entry.id, status: OUTBOX_STATUS.FAILED, error: 'El servidor no respondió esta venta' }
      if (result.result === 'REJECTED') return { id: entry.id, status: OUTBOX_STATUS.REJECTED, error: result.message, result }
      // APPLIED o DUPLICATE (ya estaba registrada): en ambos casos la venta existe en el servidor.
      return { id: entry.id, status: OUTBOX_STATUS.SYNCED, result }
    })
  },
})

/**
 * Registra una venta. Siempre pasa por la outbox; con conexión se envía en el momento y se
 * espera la respuesta.
 * @param {{ lines: {productId:number,name:string,barcode?:string,price:number,quantity:number}[],
 *   amountReceived: number, userId: number, storeId: number }} sale
 * @returns {Promise<{ status: 'synced'|'queued'|'rejected', entry?: object, error?: string }>}
 *   rejected: el servidor la rechazó estando en línea; ya se quitó de la outbox.
 */
export async function registerSale({ lines, amountReceived, userId, storeId }) {
  const clientSaleId = newClientId()
  const online = isOnlineNow()
  const createdAt = new Date()
  const totalCents = lines.reduce((sum, line) => sum + lineCents(line), 0)
  const receivedCents = toCents(amountReceived)

  const payload = {
    clientSaleId,
    offline: !online,
    clientCreatedAt: toServerDateTime(createdAt),
    paymentMethod: 'CASH',
    amountReceived: fromCents(receivedCents),
    items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity, unitPrice: Number(line.price) })),
  }
  const meta = {
    createdAt: createdAt.getTime(),
    total: fromCents(totalCents),
    amountReceived: fromCents(receivedCents),
    change: fromCents(receivedCents - totalCents),
    items: lines.map((line) => ({
      productId: line.productId,
      name: line.name,
      barcode: line.barcode ?? null,
      price: Number(line.price),
      quantity: line.quantity,
      subtotal: fromCents(lineCents(line)),
    })),
  }

  await enqueue(SALE_OPERATION, payload, { id: clientSaleId, userId, storeId, meta })

  if (online) {
    await syncNow()
    const entry = await getEntry(clientSaleId)
    if (entry?.status === OUTBOX_STATUS.REJECTED) {
      await discardEntry(clientSaleId)
      return { status: 'rejected', error: entry.lastError }
    }
    if (entry?.status !== OUTBOX_STATUS.SYNCED) {
      // No hubo confirmación: queda como venta sin conexión con el precio del dispositivo.
      await getSyncDb().outbox.update(clientSaleId, { payload: { ...payload, offline: true } })
    }
  }

  await recordFrequent(payload.items).catch(() => {})
  const entry = await getEntry(clientSaleId)
  return { status: entry?.status === OUTBOX_STATUS.SYNCED ? 'synced' : 'queued', entry }
}

/** Quita del dispositivo las ventas ya sincronizadas de hace más de `maxAgeMs` (por defecto 2 días). */
export async function pruneSyncedSales(userId, maxAgeMs = 2 * 24 * 60 * 60 * 1000) {
  const limit = Date.now() - maxAgeMs
  const old = await listEntries({ userId, types: [SALE_OPERATION], statuses: [OUTBOX_STATUS.SYNCED] })
  const ids = old.filter((entry) => entry.updatedAt < limit).map((entry) => entry.id)
  if (ids.length) await getSyncDb().outbox.bulkDelete(ids)
}
