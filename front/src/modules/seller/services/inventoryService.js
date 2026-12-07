import { http } from '../../../shared/api'

/**
 * GET /api/inventory/movements -> PageResponse<InventoryMovementResponse>.
 * Filtros: productId, type, from y to (LocalDateTime UTC "YYYY-MM-DDTHH:mm:ss").
 */
export async function listMovements({ page = 0, size = 10, productId, type, from, to }, { signal } = {}) {
  const params = { page, size }
  if (productId) params.productId = productId
  if (type) params.type = type
  if (from) params.from = from
  if (to) params.to = to
  const { data } = await http.get('/inventory/movements', { params, signal })
  return data
}

/**
 * POST /api/inventory/movements/sync (máx. 100) -> [{ clientOperationId, result, message, movement }]
 * result: APPLIED | DUPLICATE | REJECTED.
 */
export async function syncMovements(operations) {
  const { data } = await http.post('/inventory/movements/sync', { operations })
  return data ?? []
}
