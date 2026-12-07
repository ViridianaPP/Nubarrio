import { META, getSellerMeta, sellerDb, setSellerMeta } from '../db'
import { listPublicCategories } from './categoryService'
import { fetchProductChanges } from './productService'

let inflight = null

/**
 * Trae del servidor los productos que cambiaron desde la última sincronización
 * (GET /api/products/sync?since=) y los aplica a la copia local: guarda los nuevos o
 * modificados y quita los eliminados. El `serverTime` de la respuesta es el siguiente cursor.
 * Con `full` vuelve a descargar todo. Llamadas simultáneas comparten la misma petición.
 * @returns {Promise<{ changed: number, removed: number }>}
 */
export function syncProducts({ full = false } = {}) {
  if (inflight) return inflight
  inflight = (async () => {
    const since = full ? null : await getSellerMeta(META.PRODUCTS_CURSOR)
    const { serverTime, products = [] } = await fetchProductChanges(since)
    const removed = products.filter((product) => product.deleted).map((product) => product.id)
    const alive = products.filter((product) => !product.deleted)
    await sellerDb.transaction('rw', sellerDb.products, sellerDb.meta, async () => {
      if (!since) await sellerDb.products.clear()
      if (removed.length) await sellerDb.products.bulkDelete(removed)
      if (alive.length) await sellerDb.products.bulkPut(alive)
      await setSellerMeta(META.PRODUCTS_CURSOR, serverTime)
      await setSellerMeta(META.PRODUCTS_SYNCED_AT, Date.now())
    })
    return { changed: alive.length, removed: removed.length }
  })().finally(() => {
    inflight = null
  })
  return inflight
}

/** Guarda en la copia local un producto que regresó el servidor. */
export function cacheProduct(product) {
  if (!product) return Promise.resolve()
  return product.deleted ? sellerDb.products.delete(product.id) : sellerDb.products.put(product)
}

export function uncacheProduct(id) {
  return sellerDb.products.delete(Number(id))
}

export function getCachedProduct(id) {
  return sellerDb.products.get(Number(id))
}

/** Busca por código de barras exacto en la copia local. */
export function findCachedByBarcode(code) {
  return sellerDb.products.where('barcode').equals(String(code).trim()).first()
}

/** Ajusta el stock local con el resultado de un movimiento aplicado en el servidor. */
export async function applyStockFromServer(productId, newStock) {
  await sellerDb.products.update(Number(productId), { stock: newStock })
  const product = await sellerDb.products.get(Number(productId))
  if (product) await sellerDb.products.update(product.id, { lowStock: newStock <= product.minStock })
}

const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/**
 * Filtra la copia local con los mismos criterios que el listado del servidor:
 * búsqueda por nombre o código, categoría, activo y stock bajo. Orden por nombre.
 */
export async function queryCachedProducts({ search, categoryId, active, lowStock } = {}) {
  const term = normalize(search)
  const rows = await sellerDb.products.toArray()
  return rows
    .filter((product) => {
      if (term && !normalize(product.name).includes(term) && !normalize(product.barcode).includes(term)) return false
      if (categoryId && String(product.categoryId) !== String(categoryId)) return false
      if (active === 'true' && !product.active) return false
      if (active === 'false' && product.active) return false
      if (lowStock && product.stock > product.minStock) return false
      return true
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es-MX'))
}

/** Categorías públicas: del servidor si hay conexión (y se guardan), si no, las guardadas. */
export async function loadCategories(params, options) {
  try {
    const categories = await listPublicCategories(params, options)
    await setSellerMeta(META.CATEGORIES, categories)
    return categories
  } catch (error) {
    const cached = await getSellerMeta(META.CATEGORIES)
    if (cached) return cached
    throw error
  }
}
