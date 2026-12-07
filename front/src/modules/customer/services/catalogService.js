import { http } from '../../../shared/api'
import { customerDb } from '../db'

/**
 * Catálogo público (tiendas, productos y categorías). Lo consultado se guarda en la base local:
 * sin conexión se responde desde ahí con `fromCache: true` y la fecha en que se guardó.
 */

const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

const matches = (text, search) => !search || normalize(text).includes(normalize(search))

function localPage(rows, page, size) {
  const totalElements = rows.length
  const totalPages = Math.max(Math.ceil(totalElements / size), 1)
  return {
    content: rows.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements,
    totalPages,
    first: page === 0,
    last: page >= totalPages - 1,
  }
}

const oldest = (rows) => rows.reduce((min, row) => Math.min(min, row.cachedAt ?? Date.now()), Date.now())
const strip = (row) => {
  const copy = { ...row }
  delete copy.cachedAt
  return copy
}

/** Devuelve la respuesta de la red, o la de la base local si el error es de conexión. */
async function withCache(request, fallback) {
  try {
    return await request()
  } catch (error) {
    if (!error?.offline) throw error
    const cached = await fallback()
    if (!cached) throw error
    return cached
  }
}

/** GET /api/public/stores (solo tiendas activas) */
export async function listStores({ page = 0, size = 50, search = '' }, { signal } = {}) {
  return withCache(
    async () => {
      const params = { page, size }
      if (search.trim()) params.search = search.trim()
      const { data } = await http.get('/public/stores', { params, signal })
      const cachedAt = Date.now()
      await customerDb.stores.bulkPut(data.content.map((store) => ({ ...store, cachedAt })))
      return { ...data, fromCache: false }
    },
    async () => {
      const rows = (await customerDb.stores.toArray())
        .filter((store) => matches(`${store.name} ${store.description ?? ''} ${store.address ?? ''}`, search))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      if (rows.length === 0 && !search) return null
      return { ...localPage(rows.map(strip), page, size), fromCache: true, cachedAt: oldest(rows) }
    },
  )
}

/** GET /api/public/stores/{id} */
export async function getStore({ storeId }, { signal } = {}) {
  return withCache(
    async () => {
      const { data } = await http.get(`/public/stores/${storeId}`, { signal })
      await customerDb.stores.put({ ...data, cachedAt: Date.now() })
      return { ...data, fromCache: false }
    },
    async () => {
      const row = await customerDb.stores.get(Number(storeId))
      return row ? { ...strip(row), fromCache: true, cachedAt: row.cachedAt } : null
    },
  )
}

/** GET /api/public/stores/{storeId}/products (activos; incluye stock y available) */
export async function listProducts({ storeId, page = 0, size = 24, search = '', categoryId = '' }, { signal } = {}) {
  return withCache(
    async () => {
      const params = { page, size }
      if (search.trim()) params.search = search.trim()
      if (categoryId) params.categoryId = categoryId
      const { data } = await http.get(`/public/stores/${storeId}/products`, { params, signal })
      const cachedAt = Date.now()
      await customerDb.products.bulkPut(data.content.map((product) => ({ ...product, cachedAt })))
      return { ...data, fromCache: false }
    },
    async () => {
      const rows = (await customerDb.products.where('storeId').equals(Number(storeId)).toArray())
        .filter((product) => !categoryId || String(product.categoryId) === String(categoryId))
        .filter((product) => matches(`${product.name} ${product.description ?? ''}`, search))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      if (rows.length === 0 && !search && !categoryId) return null
      return { ...localPage(rows.map(strip), page, size), fromCache: true, cachedAt: oldest(rows) }
    },
  )
}

/** GET /api/public/categories (lista simple de categorías activas) */
export async function listCategories(_params, { signal } = {}) {
  return withCache(
    async () => {
      const { data } = await http.get('/public/categories', { signal })
      await customerDb.transaction('rw', customerDb.categories, async () => {
        await customerDb.categories.clear()
        await customerDb.categories.bulkPut(data)
      })
      return data
    },
    async () => {
      const rows = await customerDb.categories.toArray()
      return rows.length ? rows.sort((a, b) => a.name.localeCompare(b.name, 'es')) : null
    },
  )
}
