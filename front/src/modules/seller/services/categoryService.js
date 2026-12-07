import { http } from '../../../shared/api'

/** GET /api/public/categories -> [{ id, name, description }] (solo activas). */
export async function listPublicCategories(_params, { signal } = {}) {
  const { data } = await http.get('/public/categories', { signal, skipAuth: true })
  return data ?? []
}
