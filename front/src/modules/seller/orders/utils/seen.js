import { useSessionStore } from '../../../auth'

/**
 * Pedidos que el vendedor ya vio en este dispositivo, para resaltar los nuevos.
 * Solo se guardan ids (sin datos del cliente).
 */
const MAX_IDS = 400
const keyFor = (userId) => `nubarrio-pedidos-vistos:${userId}`
const currentUserId = () => useSessionStore.getState().user?.id ?? 0

function read() {
  try {
    const raw = localStorage.getItem(keyFor(currentUserId()))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function write(ids) {
  try {
    localStorage.setItem(keyFor(currentUserId()), JSON.stringify(ids.slice(-MAX_IDS)))
  } catch {
    // Sin espacio o almacenamiento bloqueado: solo se pierde el resaltado.
  }
}

/** Set de ids vistos. La primera vez se marcan todos los actuales para no resaltar el historial. */
export function loadSeen(currentIds) {
  const stored = read()
  if (stored) return new Set(stored)
  write(currentIds)
  return new Set(currentIds)
}

export function markSeen(...ids) {
  const stored = read() ?? []
  const set = new Set(stored)
  const fresh = ids.filter((id) => id !== undefined && id !== null && !set.has(id))
  if (fresh.length === 0) return
  write([...stored, ...fresh])
}
