import { http } from '../../../shared/api'

export const STORE_STATUS = Object.freeze({ ACTIVE: 'ACTIVE', SUSPENDED: 'SUSPENDED' })

/**
 * GET /api/stores -> PageResponse<AdminStoreResponse> (SUPERADMIN)
 * Filtros opcionales: status (ACTIVE | SUSPENDED) y search (nombre, dirección o dueño).
 */
export async function listStores({ page = 0, size = 10, search, status }, { signal } = {}) {
  const params = { page, size }
  if (search?.trim()) params.search = search.trim()
  if (status) params.status = status
  const { data } = await http.get('/stores', { params, signal })
  return data
}

/** GET /api/stores/{id} */
export async function getStore(id, { signal } = {}) {
  const { data } = await http.get(`/stores/${id}`, { signal })
  return data
}

/** PATCH /api/stores/{id}/status — el motivo es obligatorio al suspender. */
export async function updateStoreStatus(id, status, reason) {
  return http.patch(`/stores/${id}/status`, { status, reason: reason?.trim() || null })
}
