import { customerDb } from '../db'
import { useCartStore } from './cartStore'

/**
 * Guarda los carritos en IndexedDB (por usuario y tienda) y los vuelve a cargar al abrir la app.
 */
let loadingFor = null
let subscribed = false

export async function hydrateCart(userId) {
  if (!userId) return
  const state = useCartStore.getState()
  if ((state.hydrated && state.userId === userId) || loadingFor === userId) return
  loadingFor = userId
  try {
    const rows = await customerDb.carts.where('userId').equals(userId).toArray()
    const carts = Object.fromEntries(rows.map((row) => [String(row.storeId), withoutKey(row, 'userId')]))
    useCartStore.getState().load(userId, carts)
  } finally {
    loadingFor = null
  }
  subscribe()
}

function withoutKey(object, key) {
  const copy = { ...object }
  delete copy[key]
  return copy
}

function subscribe() {
  if (subscribed) return
  subscribed = true
  useCartStore.subscribe((state, previous) => {
    if (!state.hydrated || !state.userId || state.carts === previous.carts) return
    persist(state.userId, state.carts).catch(() => {})
  })
}

async function persist(userId, carts) {
  await customerDb.transaction('rw', customerDb.carts, async () => {
    const keep = new Set(Object.keys(carts))
    const stored = await customerDb.carts.where('userId').equals(userId).primaryKeys()
    const stale = stored.filter(([, storeId]) => !keep.has(String(storeId)))
    if (stale.length) await customerDb.carts.bulkDelete(stale)
    await customerDb.carts.bulkPut(Object.values(carts).map((cart) => ({ ...cart, storeId: Number(cart.storeId), userId })))
  })
}
