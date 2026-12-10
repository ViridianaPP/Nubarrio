import { http } from '../../../../shared/api'

/**
 * GET /api/sales -> PageResponse<SaleListResponse>, de la más reciente a la más antigua.
 * Filtros: from y to (LocalDateTime UTC "YYYY-MM-DDTHH:mm:ss") y status (COMPLETED | CANCELLED).
 */
export async function listSales({ page = 0, size = 10, from, to, status }, { signal } = {}) {
  const params = { page, size }
  if (from) params.from = from
  if (to) params.to = to
  if (status) params.status = status
  const { data } = await http.get('/sales', { params, signal })
  return data
}

/** GET /api/sales/{id} -> SaleResponse (con productos). */
export async function getSale(id, { signal } = {}) {
  const { data } = await http.get(`/sales/${id}`, { signal })
  return data
}

/** GET /api/sales/conflicts -> PageResponse<SaleListResponse> de ventas sin conexión con conflicto de existencias. */
export async function listConflicts({ page = 0, size = 5 } = {}, { signal } = {}) {
  const { data } = await http.get('/sales/conflicts', { params: { page, size }, signal })
  return data
}

/**
 * GET /api/sales/summary -> { salesCount, posSalesCount, deliveredOrdersCount, totalSold, averageTicket, topProducts[] }.
 * Suma ventas COMPLETED del punto de venta y pedidos en línea DELIVERED (por fecha de entrega).
 */
export async function getSalesSummary({ from, to } = {}, { signal } = {}) {
  const params = {}
  if (from) params.from = from
  if (to) params.to = to
  const { data } = await http.get('/sales/summary', { params, signal })
  return data
}

/** POST /api/sales/{id}/cancel { reason } -> SaleResponse. Devuelve al inventario lo descontado. */
export async function cancelSale(id, reason) {
  const { data } = await http.post(`/sales/${id}/cancel`, { reason })
  return data
}

/**
 * POST /api/sales/sync { sales } (máx. 100) -> [{ clientSaleId, result, message, sale }]
 * result: APPLIED | DUPLICATE | REJECTED. Cada venta se procesa por separado.
 */
export async function syncSales(sales) {
  const { data } = await http.post('/sales/sync', { sales })
  return data ?? []
}
