import { useEffect } from 'react'
import { useLiveQuery } from '../hooks/useLiveQuery'
import { getSyncDb } from './db'
import { OUTBOX_STATUS, startSyncEngine } from './outbox'

const EMPTY = []

/**
 * Entradas de la outbox del usuario (en vivo), opcionalmente filtradas por tipo.
 * Devuelve `{ entries, pending, rejected, loading }`:
 * - pending: PENDING, SYNCING o FAILED (aún se van a enviar).
 * - rejected: REJECTED (requieren atención del usuario).
 * Las SYNCED no se incluyen.
 * @param {{ userId: number|string|null, types?: string[] }} options
 */
export function useOutbox({ userId, types } = {}) {
  const typesKey = types?.join(',') ?? ''
  const rows = useLiveQuery(
    async () => {
      if (userId === null || userId === undefined) return EMPTY
      const all = await getSyncDb().outbox.where('userId').equals(userId).toArray()
      const allowed = typesKey ? typesKey.split(',') : null
      return all
        .filter((entry) => entry.status !== OUTBOX_STATUS.SYNCED && (!allowed || allowed.includes(entry.type)))
        .sort((a, b) => a.createdAt - b.createdAt)
    },
    [userId, typesKey],
  )
  const entries = rows ?? EMPTY
  return {
    entries,
    pending: entries.filter((entry) => entry.status !== OUTBOX_STATUS.REJECTED),
    rejected: entries.filter((entry) => entry.status === OUTBOX_STATUS.REJECTED),
    loading: rows === undefined,
  }
}

/** Arranca el motor de sincronización mientras el componente esté montado. */
export function useSyncEngine(enabled = true) {
  useEffect(() => (enabled ? startSyncEngine() : undefined), [enabled])
}

