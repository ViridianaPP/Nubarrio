import { http } from '../../../shared/api'

/**
 * GET /api/orders -> PageResponse<OrderSummaryResponse> (SUPERADMIN, solo lectura)
 * Filtros opcionales: storeId y status (OrderStatus).
 */
export async function listOrders({ page = 0, size = 10, storeId, status }, { signal } = {}) {
  const params = { page, size }
  if (storeId) params.storeId = storeId
  if (status) params.status = status
  const { data } = await http.get('/orders', { params, signal })
  return data
}
