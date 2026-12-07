import Dexie from 'dexie'

/**
 * Base local del cliente (IndexedDB), separada de la base común para no chocar con otros módulos.
 * - stores, products, categories: catálogo público consultado, para navegar sin conexión.
 * - carts: un carrito por usuario y tienda.
 * - orders: detalle y QR de pedidos del usuario, para mostrarlos en la tienda sin datos.
 * - meta: listas cacheadas (p. ej. "mis pedidos").
 */
export const customerDb = new Dexie('nubarrio-customer')

customerDb.version(1).stores({
  stores: '&id, cachedAt',
  products: '&id, storeId, cachedAt',
  categories: '&id',
  carts: '&[userId+storeId], userId',
  orders: '&[userId+id], userId',
  meta: '&key',
})

export async function getCustomerMeta(key, fallback = null) {
  const row = await customerDb.meta.get(key)
  return row ? row.value : fallback
}

export async function setCustomerMeta(key, value) {
  await customerDb.meta.put({ key, value, updatedAt: Date.now() })
}

/** Borra los datos personales (carritos y pedidos). El catálogo público se conserva. */
export async function clearCustomerData() {
  await customerDb.transaction('rw', customerDb.carts, customerDb.orders, customerDb.meta, async () => {
    await customerDb.carts.clear()
    await customerDb.orders.clear()
    await customerDb.meta.clear()
  })
}
