import { http } from '../../../shared/api'

const toPayload = ({ name, description }) => ({
  name: name.trim(),
  description: description?.trim() || null,
})

/**
 * GET /api/categories -> PageResponse<CategoryResponse> (SUPERADMIN)
 * Filtros opcionales: search (nombre) y active.
 */
export async function listCategories({ page = 0, size = 10, search, active }, { signal } = {}) {
  const params = { page, size }
  if (search?.trim()) params.search = search.trim()
  if (active !== undefined && active !== null && active !== '') params.active = active
  const { data } = await http.get('/categories', { params, signal })
  return data
}

/** POST /api/categories */
export async function createCategory(values) {
  return http.post('/categories', toPayload(values))
}

/** PUT /api/categories/{id} */
export async function updateCategory(id, values) {
  return http.put(`/categories/${id}`, toPayload(values))
}

/** PATCH /api/categories/{id}/status */
export async function updateCategoryStatus(id, active) {
  return http.patch(`/categories/${id}/status`, { active })
}

/** DELETE /api/categories/{id} — 409 si tiene productos asociados. */
export async function deleteCategory(id) {
  return http.delete(`/categories/${id}`)
}
