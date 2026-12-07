import { useNetworkStore, selectIsOnline } from '../api/networkStatus'
import { getSyncDb } from './db'

/**
 * Bandeja de salida genérica (outbox) para operaciones offline.
 *
 * Flujo de uso desde un módulo:
 * 1. Registrar un procesador por tipo de operación (una vez, al cargar el módulo):
 *    ```js
 *    registerProcessor('inventory.movement', {
 *      batchSize: 100,
 *      describe: (entry) => `Entrada de ${entry.payload.quantity}`,
 *      process: async (entries) => entries.map((entry) => ({ id: entry.id, status: 'SYNCED', result })),
 *    })
 *    ```
 * 2. Configurar quién es el usuario actual y arrancar el motor (en el layout del rol):
 *    `configureSync({ getUserId })` y `startSyncEngine()`.
 * 3. Encolar operaciones: `await enqueue('inventory.movement', payload, { id, userId, storeId })`.
 *    El `id` debe ser el identificador de cliente que el back usa para la idempotencia
 *    (clientOperationId, clientSaleId, clientOrderId…), así un reenvío nunca duplica.
 * 4. Mostrar el estado con `useOutbox()` / `<OutboxStatus />` y forzar con `syncNow()`.
 *
 * Estados: PENDING (en espera) → SYNCING (enviándose) → SYNCED (aplicado) | REJECTED (el servidor
 * la rechazó de forma definitiva; no se reintenta) | FAILED (falló la red o el servidor; se reintenta
 * sola con espera exponencial y también con "Sincronizar ahora").
 */

export const OUTBOX_STATUS = Object.freeze({
  PENDING: 'PENDING',
  SYNCING: 'SYNCING',
  SYNCED: 'SYNCED',
  FAILED: 'FAILED',
  REJECTED: 'REJECTED',
})

const BASE_DELAY_MS = 2000
const MAX_DELAY_MS = 5 * 60 * 1000
const TRANSIENT_STATUSES = [0, 401, 403, 408, 425, 429]
const LOCK_NAME = 'nubarrio-outbox'

/** @type {Map<string, OutboxProcessor>} */
const processors = new Map()
const listeners = new Set()
const config = { getUserId: () => null }

/**
 * @typedef {object} OutboxEntry
 * @property {string} id Identificador de cliente (idempotencia).
 * @property {string} type
 * @property {object} payload
 * @property {number|string|null} userId
 * @property {number|string|null} storeId
 * @property {object|null} meta Datos solo para mostrar (p. ej. nombre del producto).
 * @property {number} createdAt
 * @property {number} updatedAt
 * @property {'PENDING'|'SYNCING'|'SYNCED'|'FAILED'|'REJECTED'} status
 * @property {number} attempts
 * @property {number|null} nextAttemptAt
 * @property {string|null} lastError
 * @property {*} result
 */

/**
 * @typedef {object} ProcessResult
 * @property {string} id Id de la entrada.
 * @property {'SYNCED'|'REJECTED'|'FAILED'} status
 * @property {*} [result] Respuesta del servidor que se guarda en la entrada.
 * @property {string} [error] Motivo (para REJECTED o FAILED).
 */

/**
 * @typedef {object} OutboxProcessor
 * @property {(entries: OutboxEntry[]) => Promise<ProcessResult[]>} process Envía un lote del mismo tipo.
 *   Si lanza un error, todo el lote se marca FAILED (error de red, 5xx, 401/403/429) o REJECTED (otros 4xx).
 *   Las entradas sin resultado quedan FAILED.
 * @property {number} [batchSize] Máximo de entradas por llamada (por defecto 1).
 * @property {(entry: OutboxEntry) => string} [describe] Texto corto para mostrar la operación al usuario.
 */

/**
 * Registra (o reemplaza) el procesador de un tipo de operación.
 * @param {string} type
 * @param {OutboxProcessor} processor
 */
export function registerProcessor(type, processor) {
  processors.set(type, { batchSize: 1, ...processor })
}

/** @returns {OutboxProcessor|undefined} */
export function getProcessor(type) {
  return processors.get(type)
}

/** Texto para mostrar una entrada, usando `describe` de su procesador. */
export function describeEntry(entry) {
  return processors.get(entry.type)?.describe?.(entry) ?? entry.type
}

/**
 * Indica cómo obtener el id del usuario con sesión. Solo se envían sus operaciones.
 * @param {{ getUserId: () => (number|string|null) }} options
 */
export function configureSync({ getUserId }) {
  if (getUserId) config.getUserId = getUserId
}

/**
 * Guarda una operación para enviarla en cuanto se pueda (si hay conexión, de inmediato).
 * @param {string} type
 * @param {object} payload
 * @param {{ id?: string, userId: number|string, storeId?: number|string|null, meta?: object }} options
 * @returns {Promise<OutboxEntry>}
 */
export async function enqueue(type, payload, { id = crypto.randomUUID(), userId, storeId = null, meta = null } = {}) {
  const now = Date.now()
  const entry = {
    id,
    type,
    payload,
    userId: userId ?? null,
    storeId,
    meta,
    createdAt: now,
    updatedAt: now,
    status: OUTBOX_STATUS.PENDING,
    attempts: 0,
    nextAttemptAt: null,
    lastError: null,
    result: null,
  }
  await getSyncDb().outbox.add(entry)
  scheduleRun(0)
  return entry
}

/** @returns {Promise<OutboxEntry|undefined>} */
export function getEntry(id) {
  return getSyncDb().outbox.get(id)
}

/**
 * Entradas filtradas, de la más antigua a la más reciente.
 * @param {{ userId?: number|string, types?: string[], statuses?: string[] }} [filter]
 */
export async function listEntries({ userId, types, statuses } = {}) {
  const collection = userId !== undefined ? getSyncDb().outbox.where('userId').equals(userId) : getSyncDb().outbox.toCollection()
  const rows = await collection.toArray()
  return rows
    .filter((entry) => (!types || types.includes(entry.type)) && (!statuses || statuses.includes(entry.status)))
    .sort((a, b) => a.createdAt - b.createdAt)
}

/** Vuelve a poner en cola una entrada FAILED o REJECTED y la envía. */
export async function retryEntry(id) {
  await getSyncDb().outbox.update(id, { status: OUTBOX_STATUS.PENDING, nextAttemptAt: null, updatedAt: Date.now() })
  return syncNow()
}

/** Elimina una entrada (p. ej. una rechazada que el usuario ya revisó). */
export function discardEntry(id) {
  return getSyncDb().outbox.delete(id)
}

/**
 * Borra entradas por usuario, tipo o estado. Sin filtros no borra nada.
 * @param {{ userId?: number|string, types?: string[], statuses?: string[] }} filter
 */
export async function clearOutbox(filter = {}) {
  if (filter.userId === undefined && !filter.types && !filter.statuses) return 0
  const ids = (await listEntries(filter)).map((entry) => entry.id)
  await getSyncDb().outbox.bulkDelete(ids)
  return ids.length
}

/**
 * Se llama al terminar cada ronda de envío con `{ synced, rejected, failed, entries }`
 * (entries: las entradas procesadas con su estado final). Devuelve la función para desuscribirse.
 */
export function onSyncComplete(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const isOnline = () => selectIsOnline(useNetworkStore.getState()) && (typeof navigator === 'undefined' || navigator.onLine)

const isTransient = (error) =>
  Boolean(error?.offline) || TRANSIENT_STATUSES.includes(error?.status ?? 0) || (error?.status ?? 0) >= 500

const backoff = (attempts) => {
  const delay = Math.min(BASE_DELAY_MS * 2 ** Math.max(attempts - 1, 0), MAX_DELAY_MS)
  return Math.round(delay * (0.8 + Math.random() * 0.4))
}

function withLock(task) {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    // Una sola pestaña envía a la vez; las demás esperan y encuentran la cola ya vacía.
    return navigator.locks.request(LOCK_NAME, task)
  }
  return task()
}

let running = null
let timer = null

/**
 * Envía ahora las operaciones pendientes del usuario actual. Con `force` (por defecto)
 * ignora la espera exponencial de las fallidas. Si ya hay un envío en curso, espera a
 * que termine y hace otra ronda, así lo recién encolado también se envía.
 * @returns {Promise<{ synced: number, rejected: number, failed: number, entries: OutboxEntry[] }>}
 */
export async function syncNow({ force = true } = {}) {
  while (running) await running
  running = withLock(() => runOnce({ force }))
    .catch((error) => {
      console.error('Error al sincronizar la bandeja de salida', error)
      return EMPTY_SUMMARY
    })
    .finally(() => {
      running = null
    })
  return running
}

const EMPTY_SUMMARY = Object.freeze({ synced: 0, rejected: 0, failed: 0, entries: [] })

async function runOnce({ force }) {
  const userId = config.getUserId()
  if (userId === null || userId === undefined || !isOnline()) return EMPTY_SUMMARY

  // Dentro del candado nadie más está enviando: lo que quedó en SYNCING se interrumpió.
  await getSyncDb().outbox
    .where('[userId+status]')
    .equals([userId, OUTBOX_STATUS.SYNCING])
    .modify({ status: OUTBOX_STATUS.PENDING })

  const now = Date.now()
  const due = (
    await getSyncDb().outbox
      .where('[userId+status]')
      .anyOf([
        [userId, OUTBOX_STATUS.PENDING],
        [userId, OUTBOX_STATUS.FAILED],
      ])
      .toArray()
  )
    .filter((entry) => force || !entry.nextAttemptAt || entry.nextAttemptAt <= now)
    .filter((entry) => processors.has(entry.type))
    .sort((a, b) => a.createdAt - b.createdAt)

  const summary = { synced: 0, rejected: 0, failed: 0, entries: [] }
  // Agrupa por tipo conservando el orden de llegada del primero de cada tipo.
  const groups = new Map()
  due.forEach((entry) => groups.set(entry.type, [...(groups.get(entry.type) ?? []), entry]))

  for (const [type, entries] of groups) {
    const processor = processors.get(type)
    for (let start = 0; start < entries.length; start += processor.batchSize) {
      if (!isOnline()) break
      const batch = entries.slice(start, start + processor.batchSize)
      const stop = await processBatch(processor, batch, summary)
      if (stop) return finish(summary)
    }
  }
  return finish(summary)
}

async function processBatch(processor, batch, summary) {
  const ids = batch.map((entry) => entry.id)
  await getSyncDb().outbox.where('id').anyOf(ids).modify({ status: OUTBOX_STATUS.SYNCING, updatedAt: Date.now() })

  let results
  try {
    results = (await processor.process(batch)) ?? []
  } catch (error) {
    const transient = isTransient(error)
    await Promise.all(
      batch.map((entry) =>
        transient ? markFailed(entry, error?.message, summary) : markRejected(entry, error?.message, null, summary),
      ),
    )
    // Sin conexión no tiene caso seguir con los demás lotes.
    return Boolean(error?.offline)
  }

  const byId = new Map(results.map((result) => [result.id, result]))
  await Promise.all(
    batch.map((entry) => {
      const result = byId.get(entry.id)
      if (result?.status === OUTBOX_STATUS.SYNCED) return markSynced(entry, result.result, summary)
      if (result?.status === OUTBOX_STATUS.REJECTED) return markRejected(entry, result.error, result.result, summary)
      return markFailed(entry, result?.error ?? 'El servidor no confirmó la operación', summary)
    }),
  )
  return false
}

async function markSynced(entry, result, summary) {
  const changes = { status: OUTBOX_STATUS.SYNCED, result: result ?? null, lastError: null, nextAttemptAt: null, updatedAt: Date.now() }
  await getSyncDb().outbox.update(entry.id, changes)
  summary.synced += 1
  summary.entries.push({ ...entry, ...changes })
}

async function markRejected(entry, message, result, summary) {
  const changes = {
    status: OUTBOX_STATUS.REJECTED,
    lastError: message || 'El servidor rechazó la operación',
    result: result ?? null,
    nextAttemptAt: null,
    updatedAt: Date.now(),
  }
  await getSyncDb().outbox.update(entry.id, changes)
  summary.rejected += 1
  summary.entries.push({ ...entry, ...changes })
}

async function markFailed(entry, message, summary) {
  const attempts = (entry.attempts ?? 0) + 1
  const changes = {
    status: OUTBOX_STATUS.FAILED,
    attempts,
    lastError: message || 'No se pudo enviar',
    nextAttemptAt: Date.now() + backoff(attempts),
    updatedAt: Date.now(),
  }
  await getSyncDb().outbox.update(entry.id, changes)
  summary.failed += 1
  summary.entries.push({ ...entry, ...changes })
}

async function finish(summary) {
  if (summary.entries.length > 0) {
    listeners.forEach((listener) => {
      try {
        listener(summary)
      } catch (error) {
        console.error(error)
      }
    })
  }
  await scheduleRetry()
  return summary
}

/** Programa el siguiente intento automático según la fallida más próxima. */
async function scheduleRetry() {
  const userId = config.getUserId()
  if (userId === null || userId === undefined) return
  const failed = await getSyncDb().outbox.where('[userId+status]').equals([userId, OUTBOX_STATUS.FAILED]).toArray()
  if (failed.length === 0) return
  const next = Math.min(...failed.map((entry) => entry.nextAttemptAt ?? Date.now()))
  scheduleRun(Math.max(next - Date.now(), 1000), { force: false })
}

function scheduleRun(delay, { force = false } = {}) {
  if (!engine.started) return
  clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    syncNow({ force })
  }, delay)
}

const engine = { started: 0, cleanup: null }

/**
 * Arranca el envío automático: al cargar, al recuperar la conexión, al volver a la pestaña
 * y con reintentos exponenciales. Se puede llamar varias veces (cuenta referencias);
 * devuelve la función para detenerlo.
 * @returns {() => void}
 */
export function startSyncEngine() {
  engine.started += 1
  if (engine.started === 1) {
    const trigger = () => isOnline() && syncNow({ force: true })
    const onVisible = () => document.visibilityState === 'visible' && trigger()
    window.addEventListener('online', trigger)
    document.addEventListener('visibilitychange', onVisible)
    const unsubscribe = useNetworkStore.subscribe((state, previous) => {
      if (selectIsOnline(state) && !selectIsOnline(previous)) trigger()
    })
    engine.cleanup = () => {
      window.removeEventListener('online', trigger)
      document.removeEventListener('visibilitychange', onVisible)
      unsubscribe()
      clearTimeout(timer)
      timer = null
    }
    scheduleRun(0, { force: true })
  }
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    engine.started -= 1
    if (engine.started === 0) engine.cleanup?.()
  }
}
