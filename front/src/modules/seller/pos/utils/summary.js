import { formatNumber } from '../../../../shared/utils/format'

/** Desglose por canal del resumen: "2 en tienda · 1 pedido en línea" (vacío si no hay ventas). */
export function channelBreakdown({ posSalesCount = 0, deliveredOrdersCount = 0 } = {}) {
  const parts = []
  if (posSalesCount > 0) parts.push(`${formatNumber(posSalesCount)} en tienda`)
  if (deliveredOrdersCount > 0) {
    parts.push(`${formatNumber(deliveredOrdersCount)} ${deliveredOrdersCount === 1 ? 'pedido' : 'pedidos'} en línea`)
  }
  return parts.join(' · ')
}
