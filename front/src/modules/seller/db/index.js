import Dexie from 'dexie'

/**
 * Base local del vendedor: copia de sus productos para trabajar sin conexión
 * (listado, búsqueda por código) y datos de apoyo (tienda, categorías, cursor de sincronización).
 * Es personal: se borra al cerrar sesión o si entra otro usuario en el dispositivo.
 */
export const sellerDb = new Dexie('nubarrio-seller')

sellerDb.version(1).stores({
  products: 'id, barcode, categoryId, name, updatedAt',
  meta: 'key',
})

export const META = Object.freeze({
  OWNER: 'ownerId',
  STORE: 'store',
  CATEGORIES: 'categories',
  PRODUCTS_CURSOR: 'productsCursor',
  PRODUCTS_SYNCED_AT: 'productsSyncedAt',
})

export async function getSellerMeta(key, fallback = null) {
  const row = await sellerDb.meta.get(key)
  return row ? row.value : fallback
}

export function setSellerMeta(key, value) {
  return sellerDb.meta.put({ key, value, updatedAt: Date.now() })
}

/** Borra todos los datos locales del vendedor. */
export async function clearSellerData() {
  await sellerDb.transaction('rw', sellerDb.products, sellerDb.meta, async () => {
    await sellerDb.products.clear()
    await sellerDb.meta.clear()
  })
}

/** Si los datos guardados son de otro usuario, los borra y los asigna al actual. */
export async function ensureSellerOwner(userId) {
  const owner = await getSellerMeta(META.OWNER)
  if (owner === userId) return
  await clearSellerData()
  await setSellerMeta(META.OWNER, userId)
}
