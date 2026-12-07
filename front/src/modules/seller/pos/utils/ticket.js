import { fromServerDate } from '../../utils/dates'
import { localSaleState } from '../sync/sales'

/** Ticket a partir de una venta del servidor (SaleResponse). */
export function ticketFromSale(sale) {
  return {
    folio: sale.saleNumber,
    date: fromServerDate(sale.soldAt),
    items: (sale.items ?? []).map((item) => ({
      key: item.id,
      name: item.productName,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      subtotal: Number(item.subtotal),
    })),
    total: Number(sale.total),
    amountReceived: Number(sale.amountReceived),
    change: Number(sale.change),
  }
}

/** Ticket a partir de una venta local de la outbox (con lo que respondió el servidor, si ya se envió). */
export function ticketFromEntry(entry) {
  const sale = entry.result?.sale
  if (sale) return { ...ticketFromSale(sale), date: new Date(entry.meta.createdAt), state: localSaleState(entry) }
  return {
    folio: null,
    date: new Date(entry.meta.createdAt),
    items: entry.meta.items.map((item) => ({
      key: item.productId,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      subtotal: item.subtotal,
    })),
    total: entry.meta.total,
    amountReceived: entry.meta.amountReceived,
    change: entry.meta.change,
    state: localSaleState(entry),
  }
}
