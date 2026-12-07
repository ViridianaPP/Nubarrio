import { http } from '../../../shared/api'

const trimOrNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)

const basePayload = (values) => ({
  categoryId: Number(values.categoryId),
  barcode: trimOrNull(values.barcode),
  name: values.name.trim(),
  description: trimOrNull(values.description),
  price: Number(values.price),
  minStock: Number(values.minStock),
  imageUrl: values.imageUrl || null,
})

/** GET /api/products/{id} */
export async function getProduct(id, { signal } = {}) {
  const { data } = await http.get(`/products/${id}`, { signal })
  return data
}

/** GET /api/products/barcode/{code} -> ProductResponse, o null si no existe (404). */
export async function findProductByBarcode(code, { signal } = {}) {
  try {
    const { data } = await http.get(`/products/barcode/${encodeURIComponent(code)}`, { signal })
    return data
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}

/** GET /api/products/low-stock -> ProductResponse[] */
export async function listLowStock(_params, { signal } = {}) {
  const { data } = await http.get('/products/low-stock', { signal })
  return data ?? []
}

/**
 * GET /api/products/sync?since= -> { serverTime, products }.
 * Sin `since` trae todos los no eliminados; con `since`, los cambios (incluye eliminados con `deleted`).
 */
export async function fetchProductChanges(since, { signal } = {}) {
  const { data } = await http.get('/products/sync', { params: since ? { since } : {}, signal })
  return data
}

/** POST /api/products (el stock inicial genera una entrada "Inventario inicial"). */
export function createProduct(values) {
  return http.post('/products', { ...basePayload(values), stock: Number(values.stock) })
}

/** PUT /api/products/{id} (no modifica el stock). */
export function updateProduct(id, values) {
  return http.put(`/products/${id}`, { ...basePayload(values), active: Boolean(values.active) })
}

/** DELETE /api/products/{id} (borrado lógico). */
export function deleteProduct(id) {
  return http.delete(`/products/${id}`)
}
