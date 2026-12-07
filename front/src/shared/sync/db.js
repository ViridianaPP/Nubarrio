import Dexie from 'dexie'

/**
 * Base local de la bandeja de salida (outbox): operaciones hechas sin conexión que
 * esperan enviarse al servidor. Es independiente de las bases de cada módulo para que
 * POS, inventario y pedidos compartan el mismo motor de sincronización.
 *
 * Registro `outbox`:
 * - id: identificador generado en el dispositivo (también sirve de llave de idempotencia).
 * - type: tipo de operación, p. ej. 'inventory.movement', 'sale', 'order'.
 * - payload: cuerpo que el procesador enviará al servidor.
 * - userId / storeId: dueño de la operación (solo se envía con la sesión de ese usuario).
 * - createdAt / updatedAt: epoch ms.
 * - status: PENDING | SYNCING | SYNCED | FAILED | REJECTED.
 * - attempts: intentos fallidos por red o servidor; nextAttemptAt: epoch ms del siguiente intento automático.
 * - lastError: último mensaje de error o motivo de rechazo.
 * - result: lo que devolvió el servidor al aplicarse (o rechazarse).
 */
let instance = null

/**
 * Devuelve la base (se crea en el primer uso, así no se carga Dexie en el paquete
 * principal de quien no usa la outbox).
 * @returns {Dexie}
 */
export function getSyncDb() {
  if (!instance) {
    instance = new Dexie('nubarrio-sync')
    instance.version(1).stores({
      outbox: 'id, type, status, userId, createdAt, [userId+status]',
    })
  }
  return instance
}
